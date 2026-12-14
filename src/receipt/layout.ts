import { formatRupiah, maskAccount, toPrintableAscii } from '../extract/normalize';
import type { FieldKey, ReceiptFields } from '../extract/types';
import { FIELD_LABELS, MONEY_FIELDS } from '../extract/types';
import { columnsFor, type Settings } from '../settings';

/**
 * Printer-independent receipt model. Every text line is already wrapped and padded
 * to the paper width, so the HTML preview and the ESC/POS output are identical.
 */
export type DocLine =
  | { kind: 'text'; text: string; bold?: boolean; double?: boolean }
  | { kind: 'image'; dataUrl: string };

export interface ReceiptDoc {
  columns: number;
  lines: DocLine[];
  feed: number;
  cut: boolean;
}

const SECTIONS: FieldKey[][] = [
  ['bank', 'status', 'transactionType', 'datetime', 'refNo'],
  ['senderName', 'senderBank', 'senderAccount', 'receiverName', 'receiverBank', 'receiverAccount', 'note'],
  ['amount', 'fee', 'total'],
];

/** Word-wrap to `width`, hard-breaking words longer than a line. */
export function wrap(text: string, width: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (let word of para.split(/\s+/).filter(Boolean)) {
      while (word.length > width) {
        if (line) {
          out.push(line);
          line = '';
        }
        out.push(word.slice(0, width));
        word = word.slice(width);
      }
      if (!line) line = word;
      else if (line.length + 1 + word.length <= width) line += ' ' + word;
      else {
        out.push(line);
        line = word;
      }
    }
    out.push(line);
  }
  return out;
}

export const center = (s: string, width: number) => {
  const left = Math.floor((width - s.length) / 2);
  return (' '.repeat(Math.max(0, left)) + s).padEnd(width);
};

/** "Label      : value", with the value wrapped under itself. */
export function pair(label: string, value: string, width: number, labelWidth: number): string[] {
  const valueWidth = width - labelWidth - 2;
  return wrap(value, valueWidth).map(
    (v, i) => (i === 0 ? `${label.padEnd(labelWidth)}: ` : ' '.repeat(labelWidth + 2)) + v.padEnd(valueWidth),
  );
}

function displayValue(key: FieldKey, value: string, settings: Settings): string {
  if (MONEY_FIELDS.includes(key)) {
    const n = Number(value);
    return Number.isFinite(n) ? formatRupiah(n) : value;
  }
  if ((key === 'senderAccount' || key === 'receiverAccount') && settings.receipt.maskAccounts) return maskAccount(value);
  return value;
}

const formatPrintedAt = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

export function buildReceipt(fields: ReceiptFields, settings: Settings, printedAt = new Date()): ReceiptDoc {
  const cols = columnsFor(settings.receipt);
  const lines: DocLine[] = [];
  const text = (t: string, opts: { bold?: boolean; double?: boolean } = {}) =>
    lines.push({ kind: 'text', text: t, ...opts });
  const rule = (ch: string) => text(ch.repeat(cols));
  const centered = (t: string, opts: { bold?: boolean; double?: boolean } = {}) => {
    const w = opts.double ? Math.floor(cols / 2) : cols;
    for (const l of wrap(toPrintableAscii(t), w)) text(center(l, w), opts);
  };

  // Header
  const { shop } = settings;
  if (shop.logo) lines.push({ kind: 'image', dataUrl: shop.logo });
  const name = toPrintableAscii(shop.name.trim());
  if (name) centered(name, { bold: true, double: name.length <= cols / 2 });
  for (const a of shop.address.split('\n').filter((l) => l.trim())) centered(a);
  if (shop.phone.trim()) centered(`Telp: ${shop.phone.trim()}`);
  rule('=');
  if (settings.receipt.title.trim()) centered(settings.receipt.title, { bold: true });

  // Body
  const hidden = new Set(settings.receipt.hiddenFields);
  const visible = (k: FieldKey) => !hidden.has(k) && !!fields[k]?.value.trim();
  const labelWidth = Math.min(
    cols >= 42 ? 13 : 11,
    Math.max(...SECTIONS.flat().filter(visible).map((k) => FIELD_LABELS[k].length), 0),
  );
  for (const section of SECTIONS) {
    const keys = section.filter(visible);
    if (!keys.length) continue;
    rule('-');
    for (const key of keys) {
      const value = toPrintableAscii(displayValue(key, fields[key]!.value, settings));
      const bold = key === 'total' || (key === 'amount' && !visible('total'));
      for (const l of pair(FIELD_LABELS[key], value, cols, labelWidth)) text(l, { bold });
    }
  }
  rule('-');

  // Footer
  for (const f of settings.receipt.footer.split('\n').filter((l) => l.trim())) centered(f);
  if (settings.receipt.showPrintedAt) centered(`Dicetak: ${formatPrintedAt(printedAt)}`);

  return { columns: cols, lines, feed: settings.receipt.feedLines, cut: settings.receipt.cut };
}

/** Plain-text rendering, used by tests and the "copy as text" button. */
export function receiptToText(doc: ReceiptDoc): string {
  return doc.lines
    .map((l) => (l.kind === 'image' ? center('[LOGO]', doc.columns) : l.text))
    .map((l) => l.trimEnd())
    .join('\n');
}
