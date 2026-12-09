"use client";

export interface ScannedIdCardResult {
  compressedBlob: Blob;
  previewDataUrl: string;
  barcodeRollNumber: string | null;
  barcodeFormat: string | null;
  ocrRawText: string;
  ocrConfidence: number;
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

function buildContrastBarcodeCrop(sourceCanvas: HTMLCanvasElement): HTMLCanvasElement {
  // Bottom 58% of the card where the 1D barcode typically sits
  const cropY = Math.floor(sourceCanvas.height * 0.42);
  const cropH = sourceCanvas.height - cropY;
  const cropW = sourceCanvas.width;

  const crop = document.createElement("canvas");
  crop.width = cropW;
  crop.height = cropH;
  const ctx = crop.getContext("2d");
  if (!ctx) return crop;

  ctx.drawImage(sourceCanvas, 0, cropY, cropW, cropH, 0, 0, cropW, cropH);

  // Grayscale + moderate contrast stretch to help with lamination glare
  const imgData = ctx.getImageData(0, 0, cropW, cropH);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const contrasted = Math.max(0, Math.min(255, (lum - 128) * 1.45 + 128));
    d[i] = contrasted;
    d[i + 1] = contrasted;
    d[i + 2] = contrasted;
  }
  ctx.putImageData(imgData, 0, 0);
  return crop;
}

async function decodeBarcodeFromCanvas(
  fullCanvas: HTMLCanvasElement,
  fullBlob: Blob
): Promise<{ text: string | null; format: string | null }> {
  const formats: Array<"Code39" | "Code128" | "Code93" | "ITF" | "Codabar" | "EAN-13"> = [
    "Code39",
    "Code128",
    "Code93",
    "ITF",
    "Codabar",
    "EAN-13",
  ];

  try {
    const zxing = await import("zxing-wasm/reader");
    zxing.prepareZXingModule({
      overrides: {
        locateFile: (path: string) => (path.endsWith(".wasm") ? `/wasm/${path}` : path),
      },
    });

    const readerOpts = {
      formats,
      tryHarder: true,
      tryRotate: true,
      tryInvert: true,
      tryDownscale: true,
      minLineCount: 1,
    };

    // Pass 1: Full image
    const pass1 = await zxing.readBarcodes(fullBlob, readerOpts);
    const valid1 = pass1.find((b) => b.isValid && b.text && b.text.trim().length >= 6);
    if (valid1) {
      return { text: valid1.text.trim(), format: valid1.format || null };
    }

    // Pass 2: Contrast-enhanced lower half crop (helps with plastic glare & cluttered backgrounds)
    const cropCanvas = buildContrastBarcodeCrop(fullCanvas);
    const cropBlob = await canvasToBlob(cropCanvas, 0.92);
    const pass2 = await zxing.readBarcodes(cropBlob, {
      ...readerOpts,
      tryDenoise: true,
    });
    const valid2 = pass2.find((b) => b.isValid && b.text && b.text.trim().length >= 6);
    if (valid2) {
      return { text: valid2.text.trim(), format: valid2.format || null };
    }
  } catch (err) {
    console.warn("zxing-wasm barcode scan error:", err);
  }

  // Pass 3: Native browser BarcodeDetector fallback (Chrome / Android / Edge)
  try {
    const BarcodeDetectorCtor = (window as unknown as { BarcodeDetector?: new (opts?: { formats?: string[] }) => { detect: (src: CanvasImageSource) => Promise<Array<{ rawValue?: string; format?: string }>> } }).BarcodeDetector;
    if (BarcodeDetectorCtor) {
      const detector = new BarcodeDetectorCtor({
        formats: ["code_39", "code_128", "code_93", "itf", "codabar", "ean_13"],
      });
      const detected = await detector.detect(fullCanvas);
      const hit = detected.find((d) => d.rawValue && d.rawValue.trim().length >= 6);
      if (hit && hit.rawValue) {
        return { text: hit.rawValue.trim(), format: hit.format || "native" };
      }
    }
  } catch (err) {
    console.warn("Native BarcodeDetector fallback error:", err);
  }

  return { text: null, format: null };
}

export async function scanIdCardImage(
  file: File,
  onProgress?: (stage: string, pct: number) => void
): Promise<ScannedIdCardResult> {
  onProgress?.("Preparing image...", 10);

  const img = await loadImageFromFile(file);

  // Resize preserving aspect ratio (max 1600px wide for crisp barcode + OCR)
  const MAX_DIM = 1600;
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  if (width > MAX_DIM || height > MAX_DIM) {
    const scale = Math.min(MAX_DIM / width, MAX_DIM / height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable.");
  ctx.drawImage(img, 0, 0, width, height);

  const scanBlob = await canvasToBlob(canvas, 0.88);
  const previewDataUrl = canvas.toDataURL("image/jpeg", 0.78);

  // Step 1: 1D Barcode Scan (uses high-res canvas for best bar accuracy)
  onProgress?.("Scanning...", 30);
  const barcodeResult = await decodeBarcodeFromCanvas(canvas, scanBlob);

  // Step 2: OCR with Tesseract.js
  onProgress?.("Scanning...", 45);
  let ocrRawText = "";
  let ocrConfidence = 0;

  try {
    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker("eng", 1, {
      logger: (m) => {
        if (m.status === "recognizing text" && typeof m.progress === "number") {
          const pct = Math.round(45 + m.progress * 43);
          const label = pct < 60 ? "Scanning..." : pct < 82 ? "Verifying..." : "Almost there...";
          onProgress?.(label, pct);
        }
      },
    });
    try {
      const { data } = await worker.recognize(scanBlob);
      ocrRawText = data.text || "";
      ocrConfidence = typeof data.confidence === "number" ? data.confidence : 0;
    } finally {
      await worker.terminate();
    }
  } catch (ocrErr) {
    console.warn("Tesseract OCR error:", ocrErr);
  }

  // Step 3: Produce a smaller storage-optimized JPEG (max 1200px, quality 0.72 -> ~80-150 KB)
  onProgress?.("Almost there...", 92);
  const UPLOAD_MAX_DIM = 1200;
  let uploadW = width;
  let uploadH = height;
  if (uploadW > UPLOAD_MAX_DIM || uploadH > UPLOAD_MAX_DIM) {
    const uploadScale = Math.min(UPLOAD_MAX_DIM / uploadW, UPLOAD_MAX_DIM / uploadH);
    uploadW = Math.round(uploadW * uploadScale);
    uploadH = Math.round(uploadH * uploadScale);
  }
  const uploadCanvas = document.createElement("canvas");
  uploadCanvas.width = uploadW;
  uploadCanvas.height = uploadH;
  const uploadCtx = uploadCanvas.getContext("2d");
  let compressedBlob = scanBlob;
  if (uploadCtx) {
    uploadCtx.drawImage(canvas, 0, 0, uploadW, uploadH);
    compressedBlob = await canvasToBlob(uploadCanvas, 0.72);
  }

  onProgress?.("Almost there...", 99);

  return {
    compressedBlob,
    previewDataUrl,
    barcodeRollNumber: barcodeResult.text,
    barcodeFormat: barcodeResult.format,
    ocrRawText,
    ocrConfidence,
  };
}
