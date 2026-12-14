import { describe, expect, it } from 'vitest';
import { parseReceiptLines } from '../src/extract/parse';
import { buildReceipt, pair, receiptToText, wrap } from '../src/receipt/layout';
import { encodeEscPos } from '../src/receipt/escpos';
import { DEFAULT_SETTINGS, type Settings } from '../src/settings';
import { fixtureLines } from './helpers';

const settings = (paperWidth: 58 | 80, extra: Partial<Settings['receipt']> = {}): Settings => ({
  ...DEFAULT_SETTINGS,
  shop: { name: 'TOKO MAJU JAYA', address: 'Jl. Merdeka No. 10\nBandung', phone: '0812-3456-7890', logo: null },
  receipt: { ...DEFAULT_SETTINGS.receipt, paperWidth, footer: 'Terima kasih atas kunjungan Anda\nSimpan struk ini sebagai bukti', ...extra },
});
const printedAt = new Date(2026, 11, 14, 14, 30);

describe('wrap / pair', () => {
  it('wraps and hard-breaks long words', () => {
    expect(wrap('aaa bbb ccc', 7)).toEqual(['aaa bbb', 'ccc']);
    expect(wrap('abcdefghij', 4)).toEqual(['abcd', 'efgh', 'ij']);
  });
  it('indents continuation lines', () => {
    expect(pair('Berita', 'satu dua tiga empat', 20, 6)).toEqual(['Berita: satu dua    ', '        tiga empat  ']);
  });
});

describe.each([58, 80] as const)('%smm receipt', (width) => {
  const fields = parseReceiptLines(fixtureLines('bri-brimo.txt')).fields;
  const doc = buildReceipt(fields, settings(width), printedAt);
  const text = receiptToText(doc);

  it('never exceeds the paper width', () => {
    for (const l of doc.lines) {
      if (l.kind !== 'text') continue;
      expect(l.text.length).toBeLessThanOrEqual(l.double ? doc.columns / 2 : doc.columns);
    }
  });

  it('matches snapshot', () => {
    expect(text).toMatchSnapshot();
  });

  it('encodes to ESC/POS starting with ESC @ and ending with a cut', async () => {
    const bytes = await encodeEscPos(doc);
    expect(Array.from(bytes.slice(0, 2))).toEqual([0x1b, 0x40]);
    const tail = Array.from(bytes.slice(-8)).join(',');
    expect(tail).toContain([0x1d, 0x56].join(',')); // GS V = cut
    expect(new TextDecoder().decode(bytes)).toContain('Rp 102.500');
  });
});

describe('options', () => {
  const fields = parseReceiptLines(fixtureLines('bri-brimo.txt')).fields;
  it('masks accounts and hides fields', () => {
    const text = receiptToText(
      buildReceipt(fields, settings(58, { maskAccounts: true, hiddenFields: ['note', 'senderAccount'] }), printedAt),
    );
    expect(text).toContain('******7890');
    expect(text).not.toContain('bayar pesanan');
    expect(text).not.toContain('0123');
  });
});
