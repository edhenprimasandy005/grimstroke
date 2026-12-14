import { findBankName } from './banks';
import { detectBank } from './detectBank';
import { applyGenericFallbacks } from './generic';
import { compileRules, UNIVERSAL_LABELS } from './labels';
import { extractLabelValues, type Candidate } from './labelValue';
import {
  cleanText,
  findTime,
  normalizeAccount,
  normalizeDateTime,
  normalizeRef,
  normalizeStatus,
  parseRupiah,
} from './normalize';
import { PROFILES } from './profiles';
import type { ExtractResult, FieldKey, OcrLine, ReceiptFields } from './types';
import { FIELD_LABELS, LOW_CONFIDENCE, MONEY_FIELDS, REQUIRED_FIELDS } from './types';

/** Normalize a raw candidate value for its field, or null if it isn't valid for it. */
export function normalizeValue(field: FieldKey, raw: string): string | null {
  if (MONEY_FIELDS.includes(field)) {
    const n = parseRupiah(raw);
    return n === null ? null : String(n);
  }
  switch (field) {
    case 'datetime':
      return normalizeDateTime(raw);
    case 'refNo':
      return normalizeRef(raw);
    case 'senderAccount':
    case 'receiverAccount':
      return normalizeAccount(raw);
    case 'status':
      return normalizeStatus(raw) ?? cleanText(raw).toUpperCase();
    case 'senderBank':
    case 'receiverBank':
      return findBankName(raw)?.name ?? cleanText(raw);
    default:
      return cleanText(raw) || null;
  }
}

/** Best candidate first: bank profile over universal labels, then confidence, then position. */
function rank(a: Candidate, b: Candidate): number {
  return b.priority - a.priority || (Math.abs(b.score - a.score) > 0.1 ? b.score - a.score : 0) || a.line - b.line;
}

/** Turn OCR lines from any bank receipt into normalized fields. Pure: no OCR, no I/O. */
/**
 * Drop OCR noise from watermarks and logos ("JE XL EE {RS © | SN"): low-confidence
 * lines that are mostly symbols or short fragments. Low-confidence lines that hold a
 * long alphanumeric token (IDs printed over a watermark) are kept.
 */
export function isMeaningfulLine(l: OcrLine): boolean {
  const t = l.text.trim();
  if (!t) return false;
  // Masking stars in account numbers ("0123 **** 456") count as content.
  const alnum = (t.match(/[A-Za-z0-9*•]/g) ?? []).length;
  if (alnum / t.replace(/\s/g, '').length < 0.6) return false;
  if (l.confidence >= 45) return true;
  return /[A-Za-z0-9]{8,}/.test(t) || /\d{3,}/.test(t);
}

export function parseReceiptLines(allLines: OcrLine[]): ExtractResult {
  const lines = allLines.filter(isMeaningfulLine);
  const detection = detectBank(lines);
  const profile = detection ? PROFILES[detection.bank.id] : undefined;
  const rules = [...compileRules(profile?.labels ?? [], 2), ...compileRules(UNIVERSAL_LABELS, 1)];
  const candidates = extractLabelValues(lines, rules).sort(rank);

  const fields: ReceiptFields = {};
  let time: { time: string; tz?: string } | null = null;
  for (const c of candidates) {
    if (c.target === '_time') {
      time ??= findTime(c.value);
      continue;
    }
    if (fields[c.target]) continue;
    const value = normalizeValue(c.target, c.value);
    if (value) fields[c.target] = { value, confidence: c.score, source: c.priority > 1 ? 'profile' : 'generic' };
  }

  // "Tanggal: 14 Des 2026" + "Waktu: 10:22 WIB" on separate lines
  if (fields.datetime && time && !/\d{2}:\d{2}/.test(fields.datetime.value)) {
    fields.datetime.value = [fields.datetime.value, time.time, time.tz].filter(Boolean).join(' ');
  }

  applyGenericFallbacks(fields, lines);

  if (detection) {
    fields.bank = { value: detection.bank.name, confidence: Math.min(1, detection.score / 6), source: 'profile' };
  } else if (fields.senderBank) {
    // Header logo unreadable, but the sender's own bank is printed in the body.
    fields.bank = { value: fields.senderBank.value, confidence: fields.senderBank.confidence * 0.7, source: 'generic' };
  }
  profile?.postProcess?.(fields, lines);

  const warnings: string[] = [];
  if (!fields.bank) warnings.push('Bank tidak dikenali — periksa kolom Bank.');
  for (const key of REQUIRED_FIELDS) {
    if (!fields[key]) warnings.push(`${FIELD_LABELS[key]} tidak ditemukan.`);
    else if (fields[key]!.confidence < LOW_CONFIDENCE) warnings.push(`${FIELD_LABELS[key]} perlu dicek.`);
  }

  return {
    bankId: detection?.bank.id ?? null,
    bankName: detection?.bank.name ?? null,
    fields,
    rawText: lines.map((l) => l.text).join('\n'),
    engine: 'offline',
    warnings,
  };
}
