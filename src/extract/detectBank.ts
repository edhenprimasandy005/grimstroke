import { BANKS, type BankInfo } from './banks';
import type { OcrLine } from './types';

export interface BankDetection {
  bank: BankInfo;
  score: number;
}

// Lines where a bank name refers to the *other* side of the transfer.
const COUNTERPARTY_CONTEXT = /\b(tujuan|penerima|ke|kepada|to)\b/i;
const MIN_SCORE = 2;

/**
 * Score every known bank by where and how its name appears. App-specific keywords
 * (BRImo, Livin', m-BCA...) are strong; plain names count more in the header and
 * much less on lines about the destination bank.
 */
export function detectBank(lines: OcrLine[]): BankDetection | null {
  const headerEnd = Math.max(3, Math.ceil(lines.length * 0.3));
  let best: BankDetection | null = null;

  for (const bank of BANKS) {
    let score = 0;
    lines.forEach((line, i) => {
      const header = i < headerEnd ? 2 : 1;
      const counterparty = COUNTERPARTY_CONTEXT.test(line.text) || COUNTERPARTY_CONTEXT.test(lines[i - 1]?.text ?? '');
      if (bank.appKeywords?.some((re) => re.test(line.text))) score += 5 * header;
      else if (bank.aliases.some((re) => re.test(line.text))) score += (counterparty ? 0.3 : 1) * header;
    });
    if (score >= MIN_SCORE && (!best || score > best.score)) best = { bank, score };
  }
  return best;
}
