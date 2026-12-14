/**
 * Normalizers for values OCR'd from Indonesian bank receipts.
 * All functions are pure so they can be unit-tested without OCR.
 */

const OCR_DIGIT_MAP: Record<string, string> = {
  O: '0', o: '0', D: '0', Q: '0',
  I: '1', l: '1', '|': '1', i: '1', '!': '1',
  S: '5', s: '5',
  B: '8',
  Z: '2', z: '2',
  G: '6',
  g: '9',
};
const CONFUSABLE = '[OoDQIl|i!SsBZzGg]';
// A confusable letter that has a digit (optionally through a separator) on either side.
const CONFUSABLE_NEAR_DIGIT = new RegExp(
  `(?<=\\d[.,]?)${CONFUSABLE}|${CONFUSABLE}(?=[.,]?\\d)`,
  'g',
);

// A confusable letter with digits on both sides ("23O45" but not the "B" in "B2612").
const CONFUSABLE_BETWEEN_DIGITS = new RegExp(`(?<=\\d)${CONFUSABLE}(?=${CONFUSABLE}*\\d)`, 'g');

/**
 * Fix common OCR letter/digit confusions inside numeric tokens ("1O.OOO" → "10.000").
 * `interior` only fixes letters enclosed by digits, for IDs that may start with letters.
 */
export function fixDigits(s: string, interior = false): string {
  const re = interior ? CONFUSABLE_BETWEEN_DIGITS : CONFUSABLE_NEAR_DIGIT;
  let prev = '';
  let out = s;
  // Repeat so runs like "1OO" are fully fixed (each pass fixes letters next to a digit).
  while (prev !== out) {
    prev = out;
    out = out.replace(re, (c) => OCR_DIGIT_MAP[c] ?? c);
  }
  return out;
}

const MONEY_TOKEN = /\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?/;

/**
 * Parse an amount in Indonesian ("Rp1.500.000,00") or English ("IDR 1,500,000.00")
 * notation into whole rupiah. Returns null when no number is present.
 */
export function parseRupiah(raw: string): number | null {
  if (!raw) return null;
  const negative = /(^|\s)-\s*(rp|idr)?\s*\d/i.test(raw);
  const s = fixDigits(raw.replace(/\b(rp|idr)\.?/gi, ' ')).replace(/(\d)\s+(?=[.,]\d)/g, '$1');
  const m = s.match(MONEY_TOKEN);
  if (!m) return null;
  const token = m[0];
  const lastSep = Math.max(token.lastIndexOf('.'), token.lastIndexOf(','));
  let intPart = token;
  let decPart = '';
  if (lastSep >= 0 && token.length - lastSep - 1 <= 2) {
    intPart = token.slice(0, lastSep);
    decPart = token.slice(lastSep + 1);
  }
  const int = Number(intPart.replace(/[.,]/g, ''));
  if (!Number.isFinite(int)) return null;
  const dec = decPart ? Number(decPart.padEnd(2, '0')) / 100 : 0;
  const value = Math.round(int + dec);
  return negative ? -value : value;
}

/** 1500000 → "Rp 1.500.000" */
export function formatRupiah(n: number): string {
  const sign = n < 0 ? '-' : '';
  const digits = Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}Rp ${digits}`;
}

/** Does this text contain something that looks like a money amount? */
export function looksLikeMoney(s: string): boolean {
  return /\b(rp|idr)\.?\s*[\dOoIl]/i.test(s);
}

const MONTHS: Record<string, number> = {
  jan: 1, januari: 1, january: 1,
  feb: 2, febr: 2, februari: 2, february: 2, peb: 2, pebruari: 2,
  mar: 3, maret: 3, march: 3,
  apr: 4, april: 4,
  mei: 5, may: 5,
  jun: 6, juni: 6, june: 6,
  jul: 7, juli: 7, july: 7,
  agu: 8, agt: 8, ags: 8, agus: 8, agust: 8, agustus: 8, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  okt: 10, oktober: 10, oct: 10, october: 10,
  nov: 11, nop: 11, november: 11, nopember: 11,
  des: 12, desember: 12, dec: 12, december: 12,
};
const MONTH_SHORT_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export interface ParsedDateTime {
  day: number;
  month: number;
  year?: number;
  time?: string;
  tz?: string;
}

function fullYear(y: string): number {
  const n = Number(y);
  return y.length === 2 ? 2000 + n : n;
}

function validDate(d: number, m: number, y?: number): boolean {
  return d >= 1 && d <= 31 && m >= 1 && m <= 12 && (y === undefined || (y >= 2000 && y <= 2100));
}

/** Find a date in free text. Returns the parsed date and the matched span. */
function findDate(s: string): { date: ParsedDateTime; index: number; length: number } | null {
  // 14 Des 2026 / 14-Des-2026 / 14 Desember 2026 / 14 Des 26
  let m = s.match(/\b(\d{1,2})[\s\-/.]*([A-Za-z]{3,9})[\s\-/.,]+(\d{4}|\d{2})\b/);
  if (m && MONTHS[m[2].toLowerCase()]) {
    const date = { day: Number(m[1]), month: MONTHS[m[2].toLowerCase()], year: fullYear(m[3]) };
    if (validDate(date.day, date.month, date.year)) return { date, index: m.index!, length: m[0].length };
  }
  // Dec 14, 2026 (English apps)
  m = s.match(/\b([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})\b/);
  if (m && MONTHS[m[1].toLowerCase()]) {
    const date = { day: Number(m[2]), month: MONTHS[m[1].toLowerCase()], year: Number(m[3]) };
    if (validDate(date.day, date.month, date.year)) return { date, index: m.index!, length: m[0].length };
  }
  // 2026-12-14
  m = s.match(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (m) {
    const date = { day: Number(m[3]), month: Number(m[2]), year: Number(m[1]) };
    if (validDate(date.day, date.month, date.year)) return { date, index: m.index!, length: m[0].length };
  }
  // 14/12/2026, 14-12-26
  m = s.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/);
  if (m) {
    const date = { day: Number(m[1]), month: Number(m[2]), year: fullYear(m[3]) };
    if (validDate(date.day, date.month, date.year)) return { date, index: m.index!, length: m[0].length };
  }
  // 14 Des (no year)
  m = s.match(/\b(\d{1,2})\s+([A-Za-z]{3,9})\b/);
  if (m && MONTHS[m[2].toLowerCase()]) {
    const date = { day: Number(m[1]), month: MONTHS[m[2].toLowerCase()] };
    if (validDate(date.day, date.month)) return { date, index: m.index!, length: m[0].length };
  }
  // 14/12 (m-BCA style, no year) — only with slash to avoid matching times/amounts
  m = s.match(/(?<![\d/])(\d{1,2})\/(\d{1,2})(?![\d/])/);
  if (m) {
    const date = { day: Number(m[1]), month: Number(m[2]) };
    if (validDate(date.day, date.month)) return { date, index: m.index!, length: m[0].length };
  }
  return null;
}

/** Find a time ("10:22", "10.22.05", "10:22:05 WIB") in free text. */
export function findTime(s: string): { time: string; tz?: string } | null {
  const m = s.match(/(?<![\d.,])([01]?\d|2[0-3])[:.]([0-5]\d)(?:[:.]([0-5]\d))?(?!\d)/);
  if (!m) return null;
  const time = `${m[1].padStart(2, '0')}:${m[2]}${m[3] ? `:${m[3]}` : ''}`;
  const tz = s.match(/\b(WIB|WITA|WIT)\b/i)?.[1].toUpperCase();
  return { time, tz };
}

/** Parse a date and/or time from OCR text. Returns null if no date is found. */
export function parseDateTime(raw: string): ParsedDateTime | null {
  if (!raw) return null;
  const s = fixDigits(raw);
  const found = findDate(s);
  if (!found) return null;
  const rest = s.slice(0, found.index) + ' ' + s.slice(found.index + found.length);
  const t = findTime(rest);
  return { ...found.date, time: t?.time, tz: t?.tz };
}

export function formatDateTime(d: ParsedDateTime): string {
  const parts = [String(d.day).padStart(2, '0'), MONTH_SHORT_ID[d.month - 1]];
  if (d.year) parts.push(String(d.year));
  if (d.time) parts.push(d.time);
  if (d.tz) parts.push(d.tz);
  return parts.join(' ');
}

/** "14/12/26, 10.22" → "14 Des 2026 10:22"; returns null if unparseable. */
export function normalizeDateTime(raw: string): string | null {
  const d = parseDateTime(raw);
  return d ? formatDateTime(d) : null;
}

const ACCOUNT_TOKEN = /(?:[\dOoIlSB*xX•·]\s?-?\s?){6,}/;

/** Does this look like an account / card / phone number (possibly masked)? */
export function looksLikeAccount(s: string): boolean {
  const t = s.trim();
  const m = t.match(ACCOUNT_TOKEN);
  if (!m) return false;
  const digits = (m[0].match(/\d/g) ?? []).length;
  return digits >= 3 && !looksLikeMoney(t);
}

/** "1234 **** 5678" → "1234****5678", fixes OCR letter/digit mix-ups. */
export function normalizeAccount(raw: string): string | null {
  const s = fixDigits(raw).replace(/[•·xX]/g, '*');
  const m = s.match(/[\d*][\d*\s-]{4,}[\d*]/);
  if (!m) return null;
  const acct = m[0].replace(/[\s-]/g, '');
  return (acct.match(/\d/g) ?? []).length >= 3 ? acct : null;
}

/** "1234567890" → "******7890". Already-masked values are returned unchanged. */
export function maskAccount(acct: string, visible = 4): string {
  if (acct.includes('*') || acct.length <= visible) return acct;
  return '*'.repeat(acct.length - visible) + acct.slice(-visible);
}

/** Reference / transaction IDs: fix digit confusions in mostly-numeric IDs, drop spaces. */
export function normalizeRef(raw: string): string | null {
  const token = raw
    .trim()
    .split(/\s{2,}/)[0]
    .replace(/^[#:.\-\s]+/, '');
  const compact = token.replace(/\s+/g, '');
  const digitRatio = (compact.match(/\d/g) ?? []).length / Math.max(compact.length, 1);
  // Mostly-numeric IDs: fix letters enclosed by digits, and the letter O next to a
  // digit ("JAO0012345" → "JA00012345"); banks avoid O in IDs because of exactly
  // this confusion. Other letters touching digits are left alone ("B2612…", "JRN2026…").
  let fixed = digitRatio >= 0.6 ? fixDigits(compact, true) : compact;
  if (digitRatio >= 0.4) fixed = fixed.replace(/[OoQ](?=\d)|(?<=\d)[OoQ]/g, '0');
  const cleaned = fixed.replace(/[^A-Za-z0-9\-/_.]/g, '');
  return cleaned.length >= 4 ? cleaned : null;
}

export function normalizeStatus(raw: string): string | null {
  const s = raw.toLowerCase();
  if (/berhasil|sukses|success|succeed|completed|selesai/.test(s)) return 'BERHASIL';
  if (/gagal|failed|ditolak|rejected/.test(s)) return 'GAGAL';
  if (/pending|diproses|dalam proses|processing|menunggu/.test(s)) return 'DIPROSES';
  return null;
}

/** Collapse spaces and strip separators OCR leaves around names. */
export function cleanText(raw: string): string {
  return raw
    .replace(/\s+/g, ' ')
    .replace(/^[\s:;.,\-=|>]+/, '')
    .replace(/[\s:;,\-=|<]+$/, '')
    .trim();
}

/** Replace accented / non-ASCII characters so thermal printers don't print garbage. */
export function toPrintableAscii(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/[•·]/g, '*')
    .replace(/[^\x20-\x7E]/g, '');
}
