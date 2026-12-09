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

function matchesTargetWord(text: string, target: string): boolean {
  const words = normalizeAlpha(text).split(" ").filter(Boolean);
  for (const w of words) {
    if (w === target) return true;
    // Allow 1-character OCR typo tolerance for names >= 5 characters
    if (target.length >= 5 && Math.abs(w.length - target.length) <= 1 && levenshtein(w, target) <= 1) {
      return true;
    }
  }
  return false;
}

function isFirstNameMatched(profileFirstName: string, extractedName: string | null, rawText: string): boolean {
  const target = normalizeAlpha(profileFirstName).split(" ")[0] || "";
  if (target.length < 2) return false;

  if (extractedName && matchesTargetWord(extractedName, target)) {
    return true;
  }

  const lines = rawText.split(/\r?\n/);

  // Pass 2: lines containing "name" (or OCR-glitched "neme"/"lame") excluding father/mother/guardian
  for (const line of lines) {
    const lower = line.toLowerCase();
    if (lower.includes("father") || lower.includes("mother") || lower.includes("guardian") || lower.includes("ather")) {
      continue;
    }
    if (/\b(?:n?ame|neme|lame)\b/i.test(line) && matchesTargetWord(line, target)) {
      return true;
    }
  }

  // Pass 3: Fallback across any non-parent, non-header line for names >= 3 chars
  // (Handles cases where the "Name:" label itself was obscured by glare/photo border)
  if (target.length >= 3) {
    for (const line of lines) {
      const lower = line.toLowerCase();
      if (
        lower.includes("father") ||
        lower.includes("ather") ||
        lower.includes("mother") ||
        lower.includes("guardian") ||
        lower.includes("university") ||
        lower.includes("haryana") ||
        lower.includes("registrar")
      ) {
        continue;
      }
      if (matchesTargetWord(line, target)) {
        return true;
      }
    }
  }

  return false;
}

function extractNameFromOcr(rawText: string): string | null {
  const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lower = line.toLowerCase();
    if (lower.includes("father") || lower.includes("ather") || lower.includes("mother") || lower.includes("guardian")) {
      continue;
    }
    const match = line.match(/(?:^|[\s|])(?:n?ame|neme)\s*[:;.\-]+\s*([A-Za-z][A-Za-z\s.'-]{1,50})/i)
      || line.match(/(?:^|[\s|])name\s+([A-Za-z][A-Za-z\s.'-]{1,50})/i);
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
    const match = line.match(/(?:^|[\s|])(?:c?ourse|program(?:me)?|branch)\s*[:;.\-]+\s*(.+)$/i);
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

const MONTH_MAP: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

function extractValidUptoFromOcr(rawText: string): string | null {
  const candidates: string[] = [];

  // 1. YYYY-MM-DD or YYYY/MM/DD (tolerating optional spaces around separators)
  const ymdRegex = /\b(20\d{2})\s*[-/.,]\s*(\d{1,2})\s*[-/.,]\s*(\d{1,2})\b/g;
  let m: RegExpExecArray | null;
  while ((m = ymdRegex.exec(rawText)) !== null) {
    const iso = parseIsoDateCandidate(parseInt(m[1], 10), parseInt(m[2], 10), parseInt(m[3], 10));
    if (iso) candidates.push(iso);
  }

  // 2. DD-MM-YYYY or DD/MM/YYYY
  const dmyRegex = /\b(\d{1,2})\s*[-/.,]\s*(\d{1,2})\s*[-/.,]\s*(20\d{2})\b/g;
  while ((m = dmyRegex.exec(rawText)) !== null) {
    const iso = parseIsoDateCandidate(parseInt(m[3], 10), parseInt(m[2], 10), parseInt(m[1], 10));
    if (iso) candidates.push(iso);
  }

  // 3. DD Mon YYYY (e.g. 30 Jun 2030)
  const dMonYRegex = /\b(\d{1,2})\s+([A-Za-z]{3,9})[.,]?\s+(20\d{2})\b/g;
  while ((m = dMonYRegex.exec(rawText)) !== null) {
    const mon = MONTH_MAP[m[2].toLowerCase()];
    if (mon) {
      const iso = parseIsoDateCandidate(parseInt(m[3], 10), mon, parseInt(m[1], 10));
      if (iso) candidates.push(iso);
    }
  }

  // 4. Mon YYYY (e.g. June 2030 -> last day of month)
  const monYRegex = /\b([A-Za-z]{3,9})[.,]?\s+(20\d{2})\b/g;
  while ((m = monYRegex.exec(rawText)) !== null) {
    const mon = MONTH_MAP[m[1].toLowerCase()];
    if (mon) {
      const yr = parseInt(m[2], 10);
      const lastDay = new Date(Date.UTC(yr, mon, 0)).getUTCDate();
      const iso = parseIsoDateCandidate(yr, mon, lastDay);
      if (iso) candidates.push(iso);
    }
  }

  if (candidates.length === 0) return null;

  candidates.sort();
  return candidates[candidates.length - 1];
}

function getTodayIsoInIST(): string {
  const istNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  return istNow.toISOString().slice(0, 10);
}

function matchUniversityInOcr(
  rawText: string,
  universityName: string,
  universityKeywords?: string[] | null,
  enrollmentCode?: string | null
): string | null {
  const normalizedOcr = rawText.toLowerCase().replace(/\s+/g, " ");
  const keywords = (universityKeywords && universityKeywords.length > 0
    ? universityKeywords
    : [universityName]
  )
    .map((k) => k.toLowerCase().trim())
    .filter(Boolean);

  // Exact substring match first
  for (const kw of keywords) {
    if (normalizedOcr.includes(kw)) {
      return kw;
    }
  }

  // Fuzzy token match for distinctive university words (e.g. "gurugram" tolerant to 1 OCR glitch like "gurucram")
  const ocrWords = normalizeAlpha(rawText).split(" ").filter((w) => w.length >= 4);
  const stopWords = new Set(["university", "college", "institute", "technology", "state", "govt", "library", "card"]);
  const distinctiveTokens = normalizeAlpha(universityName)
    .split(" ")
    .filter((w) => w.length >= 5 && !stopWords.has(w));

  for (const token of distinctiveTokens) {
    for (const w of ocrWords) {
      if (Math.abs(w.length - token.length) <= 1 && levenshtein(w, token) <= 1) {
        return token;
      }
    }
  }

  // For Gurugram University, GMU enrollment code printed on the card photo is also a strong marker
  if (
    universityName.toLowerCase().includes("gurugram") &&
    enrollmentCode &&
    enrollmentCode.startsWith("GMU")
  ) {
    return enrollmentCode;
  }

  return null;
}

export function evaluateIdCardVerification(input: IdCardEvaluationInput): IdCardEvaluationResult {
  const rawText = (input.ocrRawText || "").slice(0, 4000);

  // Strip optional Code 39 start/stop '*' delimiters and whitespace
  const cleanedBarcode = input.barcodeRollNumber
    ? input.barcodeRollNumber.trim().replace(/^\*+|\*+$/g, "").replace(/\s+/g, "")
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
  const matchedKeyword = matchUniversityInOcr(
    rawText,
    input.universityName,
    input.universityKeywords,
    extractedEnrollmentCode
  );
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
