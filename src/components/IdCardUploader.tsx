"use client";

import { useState, useRef, type ChangeEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { scanIdCardImage, type ScannedIdCardResult } from "@/lib/id-card-scanner";
import { evaluateIdCardVerification, type IdCardEvaluationResult } from "@/lib/id-card-parser";
import styles from "./IdCardUploader.module.css";

export interface IdCardUniversity {
  id: string;
  name: string;
  id_roll_length?: number | null;
  id_card_keywords?: string[] | null;
}

export interface IdCardSubmissionResponse {
  success: boolean;
  autoVerified: boolean;
  status: string;
  verification: Record<string, unknown>;
  message?: string;
}

interface IdCardUploaderProps {
  userId: string;
  university: IdCardUniversity;
  profileFirstName: string;
  profileLastName?: string;
  onSubmitted: (result: IdCardSubmissionResponse) => void;
  onError?: (message: string) => void;
  disabled?: boolean;
}

function CardIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="2" y="5" width="20" height="14" rx="2.5" />
      <circle cx="8" cy="11.5" r="2" />
      <path d="M5.5 16c.6-1.2 1.6-1.8 2.5-1.8s1.9.6 2.5 1.8" />
      <line x1="13.5" y1="9.5" x2="19" y2="9.5" />
      <line x1="13.5" y1="13" x2="18" y2="13" />
      <line x1="13.5" y1="16" x2="16.5" y2="16" />
    </svg>
  );
}

export default function IdCardUploader({
  userId,
  university,
  profileFirstName,
  profileLastName,
  onSubmitted,
  onError,
  disabled = false,
}: IdCardUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [scanning, setScanning] = useState(false);
  const [scanStage, setScanStage] = useState("");
  const [scanProgress, setScanProgress] = useState(0);
  const [scanned, setScanned] = useState<ScannedIdCardResult | null>(null);
  const [previewEval, setPreviewEval] = useState<IdCardEvaluationResult | null>(null);
  const [uploading, setUploading] = useState(false);
  const [localError, setLocalError] = useState("");

  const reportError = (msg: string) => {
    setLocalError(msg);
    onError?.(msg);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset input so selecting the same file again still triggers onChange
    e.target.value = "";

    if (!file.type.startsWith("image/")) {
      reportError("Please upload an image file (JPG, PNG, or WebP) of your student ID card.");
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      reportError("Image is too large (max 15 MB). Please choose a smaller photo.");
      return;
    }

    setLocalError("");
    onError?.("");
    setScanned(null);
    setPreviewEval(null);
    setScanning(true);
    setScanProgress(8);
    setScanStage("Preparing ID card image...");

    try {
      const scanResult = await scanIdCardImage(file, (stage, pct) => {
        setScanStage(stage);
        setScanProgress(pct);
      });

      const evaluated = evaluateIdCardVerification({
        ocrRawText: scanResult.ocrRawText,
        barcodeRollNumber: scanResult.barcodeRollNumber,
        barcodeFormat: scanResult.barcodeFormat,
        profileFirstName,
        profileLastName,
        universityName: university.name,
        expectedRollLength: university.id_roll_length ?? null,
        universityKeywords: university.id_card_keywords ?? null,
      });

      setScanned(scanResult);
      setPreviewEval(evaluated);
    } catch (err) {
      console.error("Error scanning ID card:", err);
      reportError("Could not process this image. Please try another clear photo of your ID card.");
    } finally {
      setScanning(false);
    }
  };

  const handleSubmitIdCard = async () => {
    if (!scanned || !userId || uploading) return;
    setLocalError("");
    onError?.("");
    setUploading(true);

    try {
      const supabase = createClient();
      const storagePath = `${userId}/${Date.now()}_idcard.jpg`;

      const { error: uploadErr } = await supabase.storage
        .from("student-ids")
        .upload(storagePath, scanned.compressedBlob, {
          contentType: "image/jpeg",
          upsert: false,
        });

      if (uploadErr) {
        console.error("Storage upload error for student-ids:", uploadErr);
        throw new Error(
          uploadErr.message || "Failed to upload ID card image. Please try again."
        );
      }

      const res = await fetch("/api/verification/id-card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          universityId: university.id,
          imagePath: storagePath,
          barcodeRollNumber: scanned.barcodeRollNumber,
          barcodeFormat: scanned.barcodeFormat,
          ocrRawText: scanned.ocrRawText,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Verification submission failed.");
      }

      onSubmitted(data);
    } catch (err: unknown) {
      const msg = (err as Error)?.message || "Failed to submit ID card.";
      reportError(msg);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className={styles.uploaderWrapper}>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className={styles.hiddenInput}
        onChange={handleFileChange}
        disabled={disabled || scanning || uploading}
      />

      {!scanning && !scanned && (
        <button
          type="button"
          className={styles.dropzone}
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled}
        >
          <div className={styles.dropzoneIcon}>
            <CardIcon />
          </div>
          <div className={styles.dropzoneTitle}>
            Upload your {university.name} ID Card
          </div>
          <p className={styles.dropzoneHint}>
            Lay your physical ID card flat in bright light with your name, barcode, and
            &ldquo;Valid Upto&rdquo; date clearly visible for instant verification.
          </p>
        </button>
      )}

      {scanning && (
        <div className={styles.scanningCard}>
          <div className={styles.scanningHeader}>
            <span>{scanStage || "Scanning ID card..."}</span>
            <span>{scanProgress}%</span>
          </div>
          <div className={styles.scanProgressTrack}>
            <div
              className={styles.scanProgressFill}
              style={{ width: `${Math.min(100, Math.max(8, scanProgress))}%` }}
            />
          </div>
        </div>
      )}

      {!scanning && scanned && previewEval && (
        <div className={styles.previewCard}>
          <div className={styles.previewTopRow}>
            <img
              src={scanned.previewDataUrl}
              alt="ID Card Preview"
              className={styles.previewThumb}
            />
            <div className={styles.previewMeta}>
              <div className={styles.previewTitle}>{university.name}</div>
              <div className={styles.previewSub}>
                {previewEval.extractedCourse
                  ? previewEval.extractedCourse
                  : "ID card ready to submit"}
              </div>
              <button
                type="button"
                className={styles.retakeBtn}
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
              >
                ↺ Retake / Change Photo
              </button>
            </div>
          </div>

          <div className={styles.checksGrid}>
            <div
              className={`${styles.checkPill} ${
                previewEval.checkUniversityMatched ? styles.checkPass : styles.checkWarn
              }`}
            >
              <span className={styles.checkDot}>
                {previewEval.checkUniversityMatched ? "✓" : "!"}
              </span>
              <div className={styles.checkTextWrap}>
                <span className={styles.checkLabel}>University</span>
                <span className={styles.checkValue}>
                  {previewEval.checkUniversityMatched ? "Matched" : "Needs review"}
                </span>
              </div>
            </div>

            <div
              className={`${styles.checkPill} ${
                previewEval.checkNameMatched ? styles.checkPass : styles.checkWarn
              }`}
            >
              <span className={styles.checkDot}>
                {previewEval.checkNameMatched ? "✓" : "!"}
              </span>
              <div className={styles.checkTextWrap}>
                <span className={styles.checkLabel}>First Name</span>
                <span className={styles.checkValue}>
                  {previewEval.extractedName || "Not clearly read"}
                </span>
              </div>
            </div>

            <div
              className={`${styles.checkPill} ${
                previewEval.checkBarcodeValid ? styles.checkPass : styles.checkWarn
              }`}
            >
              <span className={styles.checkDot}>
                {previewEval.checkBarcodeValid ? "✓" : "!"}
              </span>
              <div className={styles.checkTextWrap}>
                <span className={styles.checkLabel}>Barcode Roll #</span>
                <span className={styles.checkValue}>
                  {previewEval.barcodeRollNumber
                    ? previewEval.barcodeRollNumber
                    : "Not scanned"}
                </span>
              </div>
            </div>

            <div
              className={`${styles.checkPill} ${
                previewEval.checkNotExpired ? styles.checkPass : styles.checkWarn
              }`}
            >
              <span className={styles.checkDot}>
                {previewEval.checkNotExpired ? "✓" : "!"}
              </span>
              <div className={styles.checkTextWrap}>
                <span className={styles.checkLabel}>Valid Upto</span>
                <span className={styles.checkValue}>
                  {previewEval.extractedValidUpto || "Not read"}
                </span>
              </div>
            </div>
          </div>

          {previewEval.shouldAutoVerify ? (
            <div className={styles.bannerAuto}>
              ✓ All automated checks passed! Submit to verify your campus instantly.
            </div>
          ) : (
            <div className={styles.bannerManual}>
              Automatic scan couldn&apos;t confirm every detail (glare or angle can cause
              this). You can retake a clearer photo for instant verification, or submit now
              for quick manual review by our team.
            </div>
          )}

          <div className={styles.submitRow}>
            <button
              type="button"
              className={`btn btn-primary btn-pill ${styles.submitBtn}`}
              onClick={handleSubmitIdCard}
              disabled={uploading || disabled}
            >
              {uploading
                ? "Submitting ID Card..."
                : previewEval.shouldAutoVerify
                ? "Verify Instantly ✓"
                : "Submit for Admin Verification →"}
            </button>
          </div>
        </div>
      )}

      {localError && (
        <div
          style={{
            fontSize: "var(--text-xs)",
            color: "var(--error)",
            textAlign: "center",
          }}
        >
          {localError}
        </div>
      )}

      <p className={styles.privacyNote}>
        Your ID card is encrypted in private storage, never shown to matches, and used solely
        to confirm active student status.
      </p>
    </div>
  );
}
