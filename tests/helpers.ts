import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { OcrLine } from '../src/extract/types';

/**
 * Load a text fixture as OCR lines, one row per line. Rows may carry their OCR
 * confidence as printed by `pnpm ocr` (" 92 | text"); otherwise `confidence` is used.
 */
export function fixtureLines(name: string, confidence = 90): OcrLine[] {
  const text = readFileSync(join(__dirname, 'fixtures', name), 'utf8');
  return text
    .split('\n')
    .filter((l) => l.trim())
    .map((row, i) => {
      const m = row.match(/^\s*(\d{1,3}) \| (.*)$/);
      return {
        text: m ? m[2] : row,
        confidence: m ? Number(m[1]) : confidence,
        bbox: { x0: 0, y0: i * 20, x1: 300, y1: i * 20 + 16 },
      };
    });
}
