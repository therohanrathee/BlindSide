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

function PhotoGuideInfographic() {
  return (
    <div className={styles.guideContainer} aria-label="How to photograph your student ID card">
      <div className={styles.guideHeader}>How to take a clear ID photo</div>
      <div className={styles.guideGrid}>
        {/* Good Example */}
        <div className={`${styles.guidePanel} ${styles.guidePanelGood}`}>
          <div className={styles.guideSvgWrap}>
            <svg viewBox="0 0 160 100" className={styles.guideSvg} aria-hidden="true">
              {/* Viewfinder corners */}
              <path d="M14 24 V14 H24 M136 14 H146 V24 M146 76 V86 H136 M24 86 H14 V76" fill="none" stroke="var(--success)" strokeWidth="2.2" strokeLinecap="round" />
              {/* Flat, straight ID Card */}
              <rect x="24" y="21" width="112" height="58" rx="6" fill="var(--bg-surface)" stroke="var(--border-hover)" strokeWidth="1.4" />
              {/* Card top banner */}
              <rect x="24" y="21" width="112" height="13" rx="5" fill="hsla(340, 82%, 55%, 0.22)" />
              <line x1="46" y1="27.5" x2="118" y2="27.5" stroke="var(--text-primary)" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
              {/* Avatar box */}
              <rect x="31" y="40" width="22" height="26" rx="3" fill="var(--bg-surface-hover)" stroke="var(--border)" strokeWidth="1" />
              <circle cx="42" cy="49" r="4" fill="var(--text-muted)" />
              <path d="M35.5 62 C36.5 57.5 47.5 57.5 48.5 62" fill="var(--text-muted)" />
              {/* Clear text lines */}
              <line x1="60" y1="43" x2="122" y2="43" stroke="var(--text-primary)" strokeWidth="2.2" strokeLinecap="round" opacity="0.75" />
              <line x1="60" y1="50" x2="108" y2="50" stroke="var(--text-secondary)" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
              <line x1="60" y1="57" x2="98" y2="57" stroke="var(--text-secondary)" strokeWidth="1.8" strokeLinecap="round" opacity="0.6" />
              {/* Crisp barcode bars */}
              <g stroke="var(--text-primary)" strokeWidth="1.5" opacity="0.8">
                <line x1="62" y1="64" x2="62" y2="73" />
                <line x1="66" y1="64" x2="66" y2="73" />
                <line x1="69" y1="64" x2="69" y2="73" strokeWidth="2.2" />
                <line x1="74" y1="64" x2="74" y2="73" />
                <line x1="78" y1="64" x2="78" y2="73" strokeWidth="2" />
                <line x1="83" y1="64" x2="83" y2="73" />
                <line x1="87" y1="64" x2="87" y2="73" />
                <line x1="91" y1="64" x2="91" y2="73" strokeWidth="2.2" />
                <line x1="96" y1="64" x2="96" y2="73" />
                <line x1="100" y1="64" x2="100" y2="73" />
                <line x1="104" y1="64" x2="104" y2="73" strokeWidth="2" />
                <line x1="109" y1="64" x2="109" y2="73" />
              </g>
              {/* Check badge */}
              <circle cx="139" cy="21" r="9" fill="var(--success)" />
              <path d="M135 21 L138 24 L143.5 18" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div className={styles.guideCaptionGood}>✓ Flat &amp; straight-on</div>
          <div className={styles.guideSub}>Full card inside frame, bright even light</div>
        </div>

        {/* Bad Example */}
        <div className={`${styles.guidePanel} ${styles.guidePanelBad}`}>
          <div className={styles.guideSvgWrap}>
            <svg viewBox="0 0 160 100" className={styles.guideSvg} aria-hidden="true">
              {/* Tilted / Skewed Card */}
              <g transform="rotate(-11 80 54)">
                <rect x="26" y="24" width="110" height="56" rx="6" fill="var(--bg-surface)" stroke="var(--border-hover)" strokeWidth="1.4" opacity="0.85" />
                <rect x="26" y="24" width="110" height="12" rx="5" fill="hsla(38, 92%, 55%, 0.2)" />
                <rect x="33" y="42" width="20" height="24" rx="3" fill="var(--bg-surface-hover)" />
                <line x1="60" y1="45" x2="118" y2="45" stroke="var(--text-muted)" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
                <line x1="60" y1="53" x2="102" y2="53" stroke="var(--text-muted)" strokeWidth="1.8" strokeLinecap="round" opacity="0.45" />
                <line x1="60" y1="65" x2="112" y2="65" stroke="var(--text-muted)" strokeWidth="4" strokeDasharray="3 4" opacity="0.35" />
                {/* Glare flash streak across card */}
                <polygon points="68,24 94,24 72,80 46,80" fill="rgba(255,255,255,0.28)" />
                <circle cx="80" cy="46" r="10" fill="rgba(255,255,255,0.35)" />
              </g>
              {/* X badge */}
              <circle cx="139" cy="21" r="9" fill="var(--error)" />
              <path d="M135.5 17.5 L142.5 24.5 M142.5 17.5 L135.5 24.5" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
          <div className={styles.guideCaptionBad}>✕ Tilted or glaring</div>
          <div className={styles.guideSub}>Avoid flash reflections, angle tilt &amp; shadows</div>
        </div>
      </div>
    </div>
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
    setScanStage("Preparing image...");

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
        <>
          <PhotoGuideInfographic />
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
              Take a straight-on photo of your physical ID card in bright, even lighting.
            </p>
          </button>
        </>
      )}

      {scanning && (
        <div className={styles.scanningCard}>
          <div className={styles.scanningHeader}>
            <span>{scanStage || "Scanning..."}</span>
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
              <div className={styles.previewSub}>Student ID Card</div>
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

          {previewEval.shouldAutoVerify ? (
            <div className={styles.bannerAuto}>
              ✓ Automated scan verified your ID card. Click below to confirm.
            </div>
          ) : (
            <>
              <div className={styles.bannerManual}>
                Automated scan couldn&apos;t verify this ID card. You can retake a clearer
                photo or submit it for review by our team.
              </div>
              <div className={styles.tipsBox}>
                <div className={styles.tipsHeading}>Tips for a clearer scan</div>
                <ul className={styles.tipsList}>
                  <li>Hold your phone directly above the card at a perpendicular (90°) angle</li>
                  <li>Avoid flash or overhead light glare on the plastic lamination</li>
                  <li>Keep all four edges of the ID card flat, sharp, and fully in frame</li>
                  <li>Photograph on a plain background in bright, even lighting</li>
                </ul>
              </div>
            </>
          )}

          <div className={styles.submitRow}>
            <button
              type="button"
              className={`btn btn-primary btn-pill ${styles.submitBtn}`}
              onClick={handleSubmitIdCard}
              disabled={uploading || disabled}
            >
              {uploading
                ? "Submitting..."
                : previewEval.shouldAutoVerify
                ? "Verify & Continue ✓"
                : "Submit for Review →"}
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
