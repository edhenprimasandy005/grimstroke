import { describe, expect, it } from 'vitest';
import { groupWordsIntoRows } from '../src/ocr/rows';

const w = (text: string, x0: number, y0: number, x1 = x0 + text.length * 10, y1 = y0 + 20) => ({
  text,
  confidence: 90,
  bbox: { x0, y0, x1, y1 },
});

describe('groupWordsIntoRows', () => {
  it('joins a label column and a value column into rows with a gap', () => {
    // Tesseract returned the label column first, then the value column.
    const rows = groupWordsIntoRows([
      w('Nominal', 10, 100),
      w('Biaya', 10, 140),
      w('Rp', 300, 102),
      w('100.000', 330, 102),
      w('Rp', 300, 141),
      w('2.500', 330, 141),
    ]);
    expect(rows.map((r) => r.text)).toEqual(['Nominal  Rp 100.000', 'Biaya  Rp 2.500']);
  });
});

describe('small glyphs', () => {
  it('keeps "****" on the same row as the account number', () => {
    const rows = groupWordsIntoRows([
      w('BANK', 10, 100, 70, 122),
      w('0123', 80, 100, 130, 122),
      w('****', 140, 100, 190, 110),
      w('456', 200, 100, 240, 122),
      w('Tujuan', 10, 150, 80, 172),
    ]);
    expect(rows.map((r) => r.text)).toEqual(['BANK 0123 **** 456', 'Tujuan']);
  });
});
