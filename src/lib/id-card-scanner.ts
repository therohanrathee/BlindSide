"use client";

export interface ScannedIdCardResult {
  compressedBlob: Blob;
  previewDataUrl: string;
  barcodeRollNumber: string | null;
  barcodeFormat: string | null;
  ocrRawText: string;
  ocrConfidence: number;
}

interface BarcodeScanHit {
  text: string;
  format: string | null;
  rotation: number; // 0 | 90 | 180 | 270
  bounds?: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    sourceWidth: number;
    sourceHeight: number;
  };
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, quality = 0.88): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Failed to encode image canvas."));
      },
      "image/jpeg",
      quality
    );
  });
}

function createRotatedCanvas(source: HTMLCanvasElement, degrees: number): HTMLCanvasElement {
  const normalized = ((degrees % 360) + 360) % 360;
  if (normalized === 0) return source;

  const out = document.createElement("canvas");
  if (normalized === 90 || normalized === 270) {
    out.width = source.height;
    out.height = source.width;
  } else {
    out.width = source.width;
    out.height = source.height;
  }

  const ctx = out.getContext("2d");
  if (!ctx) return source;

  ctx.translate(out.width / 2, out.height / 2);
  ctx.rotate((normalized * Math.PI) / 180);
  ctx.drawImage(source, -source.width / 2, -source.height / 2);
  return out;
}

function buildEnhancedGrayscaleCanvas(
  source: HTMLCanvasElement,
  cropRect?: { x: number; y: number; w: number; h: number },
  contrastFactor = 1.45
): HTMLCanvasElement {
  const sx = cropRect ? Math.max(0, Math.floor(cropRect.x)) : 0;
  const sy = cropRect ? Math.max(0, Math.floor(cropRect.y)) : 0;
  const sw = cropRect ? Math.min(source.width - sx, Math.floor(cropRect.w)) : source.width;
  const sh = cropRect ? Math.min(source.height - sy, Math.floor(cropRect.h)) : source.height;

  const out = document.createElement("canvas");
  out.width = Math.max(1, sw);
  out.height = Math.max(1, sh);
  const ctx = out.getContext("2d");
  if (!ctx) return out;

  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, sw, sh);

  const imgData = ctx.getImageData(0, 0, out.width, out.height);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const c = Math.max(0, Math.min(255, (lum - 128) * contrastFactor + 128));
    d[i] = c;
    d[i + 1] = c;
    d[i + 2] = c;
  }
  ctx.putImageData(imgData, 0, 0);
  return out;
}

function extractHitFromZxingResults(
  results: Array<{
    isValid: boolean;
    text: string;
    format?: string;
    rotation?: number;
    position?: {
      topLeft: { x: number; y: number };
      topRight: { x: number; y: number };
      bottomRight: { x: number; y: number };
      bottomLeft: { x: number; y: number };
    };
  }>,
  sourceWidth: number,
  sourceHeight: number,
  offsetX = 0,
  offsetY = 0
): BarcodeScanHit | null {
  // Prefer valid numeric barcodes with >= 6 chars
  const cleaned = results
    .filter((b) => b.isValid && b.text && b.text.trim().replace(/^\*+|\*+$/g, "").length >= 6)
    .sort((a, b) => {
      const aDigits = /^\d+$/.test(a.text.trim().replace(/^\*+|\*+$/g, "")) ? 1 : 0;
      const bDigits = /^\d+$/.test(b.text.trim().replace(/^\*+|\*+$/g, "")) ? 1 : 0;
      return bDigits - aDigits || b.text.length - a.text.length;
    });

  const best = cleaned[0];
  if (!best) return null;

  const text = best.text.trim().replace(/^\*+|\*+$/g, "");
  let bounds: BarcodeScanHit["bounds"] | undefined;
  if (best.position) {
    const xs = [
      best.position.topLeft.x,
      best.position.topRight.x,
      best.position.bottomRight.x,
      best.position.bottomLeft.x,
    ];
    const ys = [
      best.position.topLeft.y,
      best.position.topRight.y,
      best.position.bottomRight.y,
      best.position.bottomLeft.y,
    ];
    bounds = {
      minX: Math.min(...xs) + offsetX,
      maxX: Math.max(...xs) + offsetX,
      minY: Math.min(...ys) + offsetY,
      maxY: Math.max(...ys) + offsetY,
      sourceWidth,
      sourceHeight,
    };
  }

  return {
    text,
    format: best.format || null,
    rotation: best.rotation ?? 0,
    bounds,
  };
}

async function decodeBarcodeMultiPass(
  originalFile: File,
  fullCanvas: HTMLCanvasElement,
  naturalWidth: number,
  naturalHeight: number
): Promise<BarcodeScanHit | null> {
  try {
    const zxing = await import("zxing-wasm/reader");
    zxing.prepareZXingModule({
      overrides: {
        locateFile: (path: string) => (path.endsWith(".wasm") ? `/wasm/${path}` : path),
      },
    });

    const baseOpts = {
      formats: ["AllLinear"] as ["AllLinear"],
      tryHarder: true,
      tryRotate: true,
      tryInvert: true,
      tryDownscale: true,
      minLineCount: 1,
    };

    // Pass 1: Original untouched full-resolution file (zero scaling or JPEG re-compression loss!)
    try {
      const p1 = await zxing.readBarcodes(originalFile, baseOpts);
      const hit1 = extractHitFromZxingResults(p1, naturalWidth, naturalHeight);
      if (hit1) return hit1;
    } catch (e) {
      console.warn("Barcode pass 1 (raw file) error:", e);
    }

    // Pass 2: Lossless canvas ImageData (handles EXIF orientation normalized by browser <img>)
    const ctx = fullCanvas.getContext("2d");
    if (ctx) {
      const fullImgData = ctx.getImageData(0, 0, fullCanvas.width, fullCanvas.height);

      const p2a = await zxing.readBarcodesFromImageData(fullImgData, {
        ...baseOpts,
        binarizer: "LocalAverage",
      });
      const hit2a = extractHitFromZxingResults(p2a, fullCanvas.width, fullCanvas.height);
      if (hit2a) return hit2a;

      const p2b = await zxing.readBarcodesFromImageData(fullImgData, {
        ...baseOpts,
        binarizer: "GlobalHistogram",
        tryDenoise: true,
      });
      const hit2b = extractHitFromZxingResults(p2b, fullCanvas.width, fullCanvas.height);
      if (hit2b) return hit2b;

      // Pass 3: Contrast-boosted grayscale full image + center/lower bands (helps lamination glare)
      const enhancedFull = buildEnhancedGrayscaleCanvas(fullCanvas, undefined, 1.5);
      const enhCtx = enhancedFull.getContext("2d");
      if (enhCtx) {
        const enhData = enhCtx.getImageData(0, 0, enhancedFull.width, enhancedFull.height);
        const p3 = await zxing.readBarcodesFromImageData(enhData, {
          ...baseOpts,
          tryDenoise: true,
        });
        const hit3 = extractHitFromZxingResults(p3, fullCanvas.width, fullCanvas.height);
        if (hit3) return hit3;
      }

      // Pass 4: Lower & middle horizontal slices (if card is framed with busy surroundings)
      const slices = [
        { x: 0, y: Math.floor(fullCanvas.height * 0.4), w: fullCanvas.width, h: Math.floor(fullCanvas.height * 0.6) },
        { x: 0, y: Math.floor(fullCanvas.height * 0.2), w: fullCanvas.width, h: Math.floor(fullCanvas.height * 0.6) },
      ];
      for (const slice of slices) {
        const sliceCanvas = buildEnhancedGrayscaleCanvas(fullCanvas, slice, 1.55);
        const sCtx = sliceCanvas.getContext("2d");
        if (!sCtx) continue;
        const sData = sCtx.getImageData(0, 0, sliceCanvas.width, sliceCanvas.height);
        const p4 = await zxing.readBarcodesFromImageData(sData, {
          ...baseOpts,
          tryDenoise: true,
        });
        const hit4 = extractHitFromZxingResults(p4, fullCanvas.width, fullCanvas.height, slice.x, slice.y);
        if (hit4) return hit4;
      }
    }
  } catch (err) {
    console.warn("zxing-wasm barcode scan error:", err);
  }

  // Pass 5: Native browser BarcodeDetector fallback (Chrome / Android / Edge)
  try {
    const BarcodeDetectorCtor = (
      window as unknown as {
        BarcodeDetector?: new (opts?: { formats?: string[] }) => {
          detect: (src: CanvasImageSource) => Promise<Array<{ rawValue?: string; format?: string }>>;
        };
      }
    ).BarcodeDetector;
    if (BarcodeDetectorCtor) {
      const detector = new BarcodeDetectorCtor({
        formats: ["code_39", "code_128", "code_93", "itf", "codabar", "ean_13"],
      });
      const detected = await detector.detect(fullCanvas);
      const hit = detected.find((d) => d.rawValue && d.rawValue.trim().length >= 6);
      if (hit && hit.rawValue) {
        return {
          text: hit.rawValue.trim().replace(/^\*+|\*+$/g, ""),
          format: hit.format || "native",
          rotation: 0,
        };
      }
    }
  } catch (err) {
    console.warn("Native BarcodeDetector fallback error:", err);
  }

  return null;
}

function buildBarcodeGuidedCardCrop(
  canvas: HTMLCanvasElement,
  hit: BarcodeScanHit
): HTMLCanvasElement | null {
  if (!hit.bounds || hit.rotation !== 0) return null;

  // Map bounds from hit's source dimensions to current canvas dimensions
  const scaleX = canvas.width / hit.bounds.sourceWidth;
  const scaleY = canvas.height / hit.bounds.sourceHeight;

  const bMinX = hit.bounds.minX * scaleX;
  const bMaxX = hit.bounds.maxX * scaleX;
  const bMinY = hit.bounds.minY * scaleY;
  const bMaxY = hit.bounds.maxY * scaleY;
  const bWidth = Math.max(1, bMaxX - bMinX);

  // Only crop if the barcode occupies a relatively small share of the frame (uncropped photo)
  if (bWidth > canvas.width * 0.52) return null;

  // On Gurugram University ID cards, barcode spans ~55% of card width, centered horizontally,
  // and sits ~75% down the card height. Expand generously around it to capture header, name, & Valid Upto.
  const padLeft = bWidth * 0.6;
  const padRight = bWidth * 0.45;
  const padTop = bWidth * 1.15;
  const padBottom = bWidth * 0.45;

  const x = Math.max(0, Math.floor(bMinX - padLeft));
  const y = Math.max(0, Math.floor(bMinY - padTop));
  const x2 = Math.min(canvas.width, Math.ceil(bMaxX + padRight));
  const y2 = Math.min(canvas.height, Math.ceil(bMaxY + padBottom));
  const w = x2 - x;
  const h = y2 - y;

  if (w < 200 || h < 120) return null;

  const cropped = document.createElement("canvas");
  // Upscale small card crops slightly so Tesseract has crisp character heights
  const upscale = w < 1000 ? Math.min(2, 1200 / w) : 1;
  cropped.width = Math.round(w * upscale);
  cropped.height = Math.round(h * upscale);
  const ctx = cropped.getContext("2d");
  if (!ctx) return null;

  ctx.drawImage(canvas, x, y, w, h, 0, 0, cropped.width, cropped.height);
  return cropped;
}

function hasRichCardSignals(ocrText: string): boolean {
  const lower = ocrText.toLowerCase();
  const hasDate = /\b20\d{2}\s*[-/.,]\s*\d{1,2}\s*[-/.,]\s*\d{1,2}\b|\b\d{1,2}\s*[-/.,]\s*\d{1,2}\s*[-/.,]\s*20\d{2}\b/.test(ocrText);
  const hasUni = lower.includes("gurugram") || lower.includes("university") || lower.includes("haryana") || lower.includes("library");
  const hasName = /\b(?:name|neme)\b/i.test(ocrText);
  return hasDate && hasUni && hasName;
}

export async function scanIdCardImage(
  file: File,
  onProgress?: (stage: string, pct: number) => void
): Promise<ScannedIdCardResult> {
  onProgress?.("Preparing image...", 10);

  const img = await loadImageFromFile(file);
  const naturalWidth = img.naturalWidth || img.width;
  const naturalHeight = img.naturalHeight || img.height;

  // High-res working canvas (up to 2200px) so uncropped phone photos keep sharp text & bars
  const MAX_SCAN_DIM = 2200;
  let width = naturalWidth;
  let height = naturalHeight;
  if (width > MAX_SCAN_DIM || height > MAX_SCAN_DIM) {
    const scale = Math.min(MAX_SCAN_DIM / width, MAX_SCAN_DIM / height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable.");
  ctx.drawImage(img, 0, 0, width, height);

  // Step 1: Multi-pass 1D Barcode Scan (starts on raw untouched File!)
  onProgress?.("Scanning...", 25);
  const barcodeHit = await decodeBarcodeMultiPass(file, canvas, naturalWidth, naturalHeight);

  // If barcode revealed the card is rotated 90/180/270 deg, rotate upright for OCR & preview!
  const uprightCanvas =
    barcodeHit && barcodeHit.rotation && barcodeHit.rotation !== 0
      ? createRotatedCanvas(canvas, (360 - barcodeHit.rotation) % 360)
      : canvas;

  const previewDataUrl = uprightCanvas.toDataURL("image/jpeg", 0.78);

  // Step 2: OCR with Tesseract.js (with barcode-guided tight crop & grayscale fallback)
  onProgress?.("Scanning...", 42);
  let ocrRawText = "";
  let ocrConfidence = 0;

  try {
    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker("eng", 1, {
      logger: (m) => {
        if (m.status === "recognizing text" && typeof m.progress === "number") {
          const pct = Math.round(42 + m.progress * 38);
          const label = pct < 58 ? "Scanning..." : pct < 78 ? "Verifying..." : "Almost there...";
          onProgress?.(label, pct);
        }
      },
    });

    try {
      // Pass 1: If we can tightly crop the ID card using barcode bounds, scan the crisp crop first!
      const guidedCrop = barcodeHit ? buildBarcodeGuidedCardCrop(uprightCanvas, barcodeHit) : null;
      const primaryCanvas = guidedCrop || uprightCanvas;
      const primaryBlob = await canvasToBlob(primaryCanvas, 0.92);
      const res1 = await worker.recognize(primaryBlob);
      ocrRawText = res1.data.text || "";
      ocrConfidence = typeof res1.data.confidence === "number" ? res1.data.confidence : 0;

      // Pass 2: If key card signals weren't all read cleanly, run a contrast-enhanced grayscale retry
      // (and if guided crop was used, also check full upright image and combine text)
      if (!hasRichCardSignals(ocrRawText)) {
        onProgress?.("Verifying...", 82);
        const retryCanvas = buildEnhancedGrayscaleCanvas(
          guidedCrop ? uprightCanvas : primaryCanvas,
          undefined,
          1.35
        );
        const retryBlob = await canvasToBlob(retryCanvas, 0.92);
        const res2 = await worker.recognize(retryBlob);
        if (res2.data.text) {
          ocrRawText = `${ocrRawText}\n${res2.data.text}`.trim();
          ocrConfidence = Math.max(ocrConfidence, res2.data.confidence || 0);
        }
      }

      // Pass 3: If still missing key signals AND no barcode orientation was found AND photo is portrait,
      // try 90° clockwise rotation (handles landscape ID cards held sideways in portrait phone shots)
      if (!hasRichCardSignals(ocrRawText) && !barcodeHit && uprightCanvas.height > uprightCanvas.width) {
        onProgress?.("Verifying...", 88);
        const rot90 = createRotatedCanvas(uprightCanvas, 90);
        const rotBlob = await canvasToBlob(rot90, 0.9);
        const res3 = await worker.recognize(rotBlob);
        if (res3.data.text) {
          ocrRawText = `${ocrRawText}\n${res3.data.text}`.trim();
          ocrConfidence = Math.max(ocrConfidence, res3.data.confidence || 0);
        }
      }
    } finally {
      await worker.terminate();
    }
  } catch (ocrErr) {
    console.warn("Tesseract OCR error:", ocrErr);
  }

  // Step 3: Produce a smaller storage-optimized JPEG (max 1200px, quality 0.72 -> ~80-150 KB)
  onProgress?.("Almost there...", 94);
  const UPLOAD_MAX_DIM = 1200;
  let uploadW = uprightCanvas.width;
  let uploadH = uprightCanvas.height;
  if (uploadW > UPLOAD_MAX_DIM || uploadH > UPLOAD_MAX_DIM) {
    const uploadScale = Math.min(UPLOAD_MAX_DIM / uploadW, UPLOAD_MAX_DIM / uploadH);
    uploadW = Math.round(uploadW * uploadScale);
    uploadH = Math.round(uploadH * uploadScale);
  }
  const uploadCanvas = document.createElement("canvas");
  uploadCanvas.width = uploadW;
  uploadCanvas.height = uploadH;
  const uploadCtx = uploadCanvas.getContext("2d");
  let compressedBlob: Blob;
  if (uploadCtx) {
    uploadCtx.drawImage(uprightCanvas, 0, 0, uploadW, uploadH);
    compressedBlob = await canvasToBlob(uploadCanvas, 0.72);
  } else {
    compressedBlob = await canvasToBlob(uprightCanvas, 0.72);
  }

  onProgress?.("Almost there...", 99);

  return {
    compressedBlob,
    previewDataUrl,
    barcodeRollNumber: barcodeHit ? barcodeHit.text : null,
    barcodeFormat: barcodeHit ? barcodeHit.format : null,
    ocrRawText,
    ocrConfidence,
  };
}
