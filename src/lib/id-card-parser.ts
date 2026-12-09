export interface IdCardEvaluationInput {
  ocrRawText: string;
  barcodeRollNumber: string | null;
  barcodeFormat?: string | null;
  profileFirstName: string;
  profileLastName?: string | null;
  universityName: string;
  expectedRollLength?: number | null;
  universityKeywords?: string[] | null;
}

export interface IdCardEvaluationResult {
  barcodeRollNumber: string | null;
  barcodeFormat: string | null;
  extractedName: string | null;
  extractedCourse: string | null;
  extractedValidUpto: string | null; // YYYY-MM-DD
  extractedEnrollmentCode: string | null;
  checkNameMatched: boolean;
  checkBarcodeValid: boolean;
  checkNotExpired: boolean;
  checkUniversityMatched: boolean;
  shouldAutoVerify: boolean;
  failureReasons: string[];
  details: {
    expectedRollLength: number | null;
    detectedRollLength: number;
    profileFirstName: string;
    matchedKeyword: string | null;
    failureReasons: string[];
  };
}

function normalizeAlpha(value: string): string {
  return value.toLowerCase().replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function isFirstNameMatched(profileFirstName: string, extractedName: string | null, rawText: string): boolean {
  const target = normalizeAlpha(profileFirstName).split(" ")[0] || "";
  if (target.length < 2) return false;

  const checkAgainstWords = (text: string): boolean => {
    const words = normalizeAlpha(text).split(" ").filter(Boolean);
    for (const w of words) {
      if (w === target) return true;
      // Allow 1-character OCR typo tolerance for names >= 5 characters
      if (target.length >= 5 && Math.abs(w.length - target.length) <= 1 && levenshtein(w, target) <= 1) {
        return true;
      }
    }
    return false;
  };

  if (extractedName && checkAgainstWords(extractedName)) {
    return true;
  }

  // Fallback: inspect lines containing "name" (excluding father's / mother's name)
  const lines = rawText.split(/\r?\n/);
  for (const line of lines) {
    const lower = line.toLowerCase();
    if (lower.includes("father") || lower.includes("mother") || lower.includes("guardian")) {
      continue;
    }
    if (/\bname\b/i.test(line) && checkAgainstWords(line)) {
      return true;
    }
  }

  return false;
}

function extractNameFromOcr(rawText: string): string | null {
  const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    const lower = line.toLowerCase();
    if (lower.includes("father") || lower.includes("mother") || lower.includes("guardian")) {
      continue;
    }
    const match = line.match(/(?:^|\b)n?ame\s*[:;\-]\s*([A-Za-z][A-Za-z\s.'-]{1,50})/i);
    if (match && match[1]) {
      const cleaned = match[1].replace(/\s+/g, " ").trim();
      if (cleaned.length >= 2) return cleaned;
    }
  }
  return null;
}

function extractCourseFromOcr(rawText: string): string | null {
  const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    // Handles clipped first letter e.g. "ourse: B.Com (Global)"
    const match = line.match(/(?:^|\b)(?:c?ourse|program(?:me)?|branch)\s*[:;\-]\s*(.+)$/i);
    if (match && match[1]) {
      const cleaned = match[1].replace(/[|]+/g, "").replace(/\s+/g, " ").trim();
      if (cleaned.length >= 2) return cleaned;
    }
  }
  return null;
}

function extractEnrollmentCodeFromOcr(rawText: string): string | null {
  const match = rawText.match(/\b(GMU[0-9A-Z]{6,14})\b/i);
  return match ? match[1].toUpperCase() : null;
}

function parseIsoDateCandidate(year: number, month: number, day: number): string | null {
  if (year < 2018 || year > 2045) return null;
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > 31) return null;
  const d = new Date(Date.UTC(year, month - 1, day));
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function extractValidUptoFromOcr(rawText: string): string | null {
  const candidates: string[] = [];

  // 1. YYYY-MM-DD or YYYY/MM/DD (Gurugram University standard: 2030-06-30)
  const ymdRegex = /\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/g;
  let m: RegExpExecArray | null;
  while ((m = ymdRegex.exec(rawText)) !== null) {
    const iso = parseIsoDateCandidate(parseInt(m[1], 10), parseInt(m[2], 10), parseInt(m[3], 10));
    if (iso) candidates.push(iso);
  }

  // 2. DD-MM-YYYY or DD/MM/YYYY
  const dmyRegex = /\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2})\b/g;
  while ((m = dmyRegex.exec(rawText)) !== null) {
    const iso = parseIsoDateCandidate(parseInt(m[3], 10), parseInt(m[2], 10), parseInt(m[1], 10));
    if (iso) candidates.push(iso);
  }

  if (candidates.length === 0) return null;

  // Prefer the latest plausible date (avoids accidentally picking an issue date over an expiry date)
  candidates.sort();
  return candidates[candidates.length - 1];
}

function getTodayIsoInIST(): string {
  // IST is UTC+5:30
  const istNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  return istNow.toISOString().slice(0, 10);
}

export function evaluateIdCardVerification(input: IdCardEvaluationInput): IdCardEvaluationResult {
  const rawText = (input.ocrRawText || "").slice(0, 4000);
  const cleanedBarcode = input.barcodeRollNumber
    ? input.barcodeRollNumber.trim().replace(/\s+/g, "")
    : null;

  const extractedName = extractNameFromOcr(rawText);
  const extractedCourse = extractCourseFromOcr(rawText);
  const extractedValidUpto = extractValidUptoFromOcr(rawText);
  const extractedEnrollmentCode = extractEnrollmentCodeFromOcr(rawText);

  const expectedLen = input.expectedRollLength ?? null;
  const detectedLen = cleanedBarcode ? cleanedBarcode.length : 0;

  // Check 1: Barcode decoded & roll number matches expected length (numeric)
  const isDigitsOnly = cleanedBarcode ? /^\d+$/.test(cleanedBarcode) : false;
  const checkBarcodeValid = Boolean(
    cleanedBarcode &&
      isDigitsOnly &&
      (expectedLen ? detectedLen === expectedLen : detectedLen >= 6 && detectedLen <= 20)
  );

  // Check 2: First name matches
  const checkNameMatched = isFirstNameMatched(input.profileFirstName || "", extractedName, rawText);

  // Check 3: Valid Upto date exists and is not expired
  const todayIso = getTodayIsoInIST();
  const checkNotExpired = Boolean(extractedValidUpto && extractedValidUpto >= todayIso);

  // Check 4: University keyword appears on card
  const normalizedOcr = rawText.toLowerCase().replace(/\s+/g, " ");
  const keywords = (input.universityKeywords && input.universityKeywords.length > 0
    ? input.universityKeywords
    : [input.universityName]
  )
    .map((k) => k.toLowerCase().trim())
    .filter(Boolean);

  let matchedKeyword: string | null = null;
  for (const kw of keywords) {
    if (normalizedOcr.includes(kw)) {
      matchedKeyword = kw;
      break;
    }
  }
  const checkUniversityMatched = Boolean(matchedKeyword);

  const failureReasons: string[] = [];
  if (!checkUniversityMatched) {
    failureReasons.push(`Could not clearly detect "${input.universityName}" on the ID card`);
  }
  if (!checkNameMatched) {
    failureReasons.push(
      extractedName
        ? `Card name ("${extractedName}") did not match profile first name ("${input.profileFirstName}")`
        : `Could not match your first name ("${input.profileFirstName}") on the ID card`
    );
  }
  if (!checkBarcodeValid) {
    if (!cleanedBarcode) {
      failureReasons.push("Could not scan the 1D barcode on the ID card");
    } else if (!isDigitsOnly) {
      failureReasons.push(`Scanned barcode ("${cleanedBarcode}") is not a valid numeric roll number`);
    } else if (expectedLen && detectedLen !== expectedLen) {
      failureReasons.push(
        `Scanned roll number length (${detectedLen}) does not match expected length (${expectedLen} digits)`
      );
    }
  }
  if (!checkNotExpired) {
    if (!extractedValidUpto) {
      failureReasons.push("Could not read the card's 'Valid Upto' expiry date");
    } else {
      failureReasons.push(`ID card appears expired (Valid Upto: ${extractedValidUpto})`);
    }
  }

  const shouldAutoVerify =
    checkNameMatched && checkBarcodeValid && checkNotExpired && checkUniversityMatched;

  return {
    barcodeRollNumber: cleanedBarcode,
    barcodeFormat: input.barcodeFormat || null,
    extractedName,
    extractedCourse,
    extractedValidUpto,
    extractedEnrollmentCode,
    checkNameMatched,
    checkBarcodeValid,
    checkNotExpired,
    checkUniversityMatched,
    shouldAutoVerify,
    failureReasons,
    details: {
      expectedRollLength: expectedLen,
      detectedRollLength: detectedLen,
      profileFirstName: input.profileFirstName || "",
      matchedKeyword,
      failureReasons,
    },
  };
}
