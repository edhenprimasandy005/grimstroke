import { findBankName } from './banks';
import {
  cleanText,
  formatDateTime,
  normalizeAccount,
  looksLikeMoney,
  normalizeRef,
  normalizeStatus,
  parseDateTime,
  parseRupiah,
} from './normalize';
import type { Field, OcrLine, ReceiptFields } from './types';
import { GAP } from './types';

const set = (fields: ReceiptFields, key: keyof ReceiptFields, value: string, confidence: number, source: Field['source']) => {
  fields[key] = { value, confidence: Math.max(0, Math.min(1, confidence)), source };
};

const money = (f?: Field) => (f ? Number(f.value) : null);

/**
 * Layout-independent fallbacks for fields the label pass missed, plus arithmetic
 * between amount / fee / total. Never overwrites a field that is already set.
 */
export function applyGenericFallbacks(fields: ReceiptFields, lines: OcrLine[]): void {
  const conf = (l: OcrLine) => l.confidence / 100;

  if (!fields.status) {
    for (const l of lines.slice(0, Math.ceil(lines.length / 2))) {
      const st = normalizeStatus(l.text);
      if (st) {
        set(fields, 'status', st, conf(l) * 0.8, 'generic');
        break;
      }
    }
  }

  if (!fields.datetime) {
    // Prefer a date with a year; m-BCA style "14/12 10:22:05" is the last resort.
    const found = lines
      .map((l) => ({ l, d: parseDateTime(l.text) }))
      .filter((x) => x.d)
      .sort((a, b) => Number(!!b.d!.year) - Number(!!a.d!.year) || Number(!!b.d!.time) - Number(!!a.d!.time));
    // A standalone line with a full date and time is a strong signal even without a label.
    const top = found[0];
    if (top) set(fields, 'datetime', formatDateTime(top.d!), conf(top.l) * (top.d!.year && top.d!.time ? 0.9 : 0.6), 'generic');
  }

  if (!fields.refNo) {
    for (const l of lines) {
      const m = l.text.match(/(?:ref(?:erensi|f)?|id\s+transaksi|no\.?\s*transaksi|trx\s*id)\W{0,3}([A-Z0-9][A-Z0-9\-]{5,})/i);
      const ref = m && normalizeRef(m[1]);
      if (ref) {
        set(fields, 'refNo', ref, conf(l) * 0.6, 'generic');
        break;
      }
    }
  }

  findHeaderParty(fields, lines);

  // amount / fee / total arithmetic
  const amount = money(fields.amount);
  const fee = money(fields.fee);
  const total = money(fields.total);
  if (amount === null && total !== null) {
    set(fields, 'amount', String(fee !== null ? total - fee : total), fields.total!.confidence * (fee !== null ? 0.9 : 0.7), 'derived');
  }
  if (!fields.amount) {
    // Biggest "Rp ..." on the receipt is almost always the transfer amount.
    let best: { n: number; l: OcrLine } | null = null;
    for (const l of lines) {
      if (!looksLikeMoney(l.text) || /saldo|balance|limit/i.test(l.text)) continue;
      const n = parseRupiah(l.text);
      if (n !== null && n > 0 && (!best || n > best.n)) best = { n, l };
    }
    if (best) {
      // Digital banks show one big unlabelled amount; when every amount on the
      // receipt is that same number it is clearly the transfer amount.
      const values = new Set(lines.filter((l) => looksLikeMoney(l.text)).map((l) => parseRupiah(l.text)));
      set(fields, 'amount', String(best.n), conf(best.l) * (values.size === 1 ? 0.9 : 0.5), 'generic');
    }
  }
  const a = money(fields.amount);
  if (a !== null && fee !== null && total === null) {
    set(fields, 'total', String(a + fee), Math.min(fields.amount!.confidence, fields.fee!.confidence) * 0.9, 'derived');
  }
  if (a !== null && total !== null && fee === null && total >= a) {
    set(fields, 'fee', String(total - a), Math.min(fields.amount!.confidence, fields.total!.confidence) * 0.9, 'derived');
  }
}

const NAME_LINE = /^[A-Za-z][A-Za-z .,'-]{2,}$/;

/**
 * Digital banks (Jago, SeaBank, blu…) print the recipient at the top without a
 * label: "SITI RAHAYU" ⏎ "BRI • 612345678901234". Find a "<bank> • <account>"
 * line that isn't the sender's account and take the line above it as the name.
 */
function findHeaderParty(fields: ReceiptFields, lines: OcrLine[]): void {
  if (fields.receiverAccount && fields.receiverName) return;
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].text.match(/^\s*(.{2,30}?)\s*[•·*+\-|»«~]\s*([\dOoIl][\dOoIl*\s]{5,})\s*$/);
    const bank = m && findBankName(m[1]);
    const account = m && normalizeAccount(m[2]);
    if (!bank || !account || account === fields.senderAccount?.value) continue;
    const conf = lines[i].confidence / 100;
    if (!fields.receiverAccount) set(fields, 'receiverAccount', account, conf * 0.8, 'generic');
    if (!fields.receiverBank) set(fields, 'receiverBank', bank.name, conf * 0.8, 'generic');
    // Name is the left column of the row above; avatars/initials on the right
    // ("SITI RAHAYU  =") are dropped.
    const prev = lines[i - 1];
    const name = prev ? cleanText(prev.text.split(GAP)[0]) : '';
    if (!fields.receiverName && NAME_LINE.test(name) && !findBankName(name)) {
      set(fields, 'receiverName', name, (prev.confidence / 100) * 0.85, 'generic');
    }
    return;
  }
}
