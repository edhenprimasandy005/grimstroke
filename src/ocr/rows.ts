import type { OcrLine } from '../extract/types';
import { GAP } from '../extract/types';
import type { OcrWord } from './engine';

/**
 * Rebuild visual rows from word boxes. Tesseract often reads a receipt's label
 * column and value column as separate blocks; grouping words by vertical position
 * puts "Nominal" and "Rp 100.000" back on one line, joined with GAP.
 */
export function groupWordsIntoRows(words: OcrWord[]): OcrLine[] {
  const ws = words.filter((w) => w.text.trim()).sort((a, b) => cy(a) - cy(b));
  const rows: OcrWord[][] = [];
  for (const w of ws) {
    const row = rows.find((r) => sameRow(r, w));
    if (row) row.push(w);
    else rows.push([w]);
  }
  return rows
    .map((r) => r.sort((a, b) => a.bbox.x0 - b.bbox.x0))
    .sort((a, b) => top(a) - top(b))
    .map(toLine);
}

const cy = (w: OcrWord) => (w.bbox.y0 + w.bbox.y1) / 2;
const top = (r: OcrWord[]) => Math.min(...r.map((w) => w.bbox.y0));

function sameRow(row: OcrWord[], w: OcrWord): boolean {
  const y0 = Math.min(...row.map((x) => x.bbox.y0));
  const y1 = Math.max(...row.map((x) => x.bbox.y1));
  // Vertical overlap of at least half the smaller box: small glyphs such as "****"
  // sit high in the line but still belong to it. A word must also not overlap a
  // word already in the row horizontally.
  const overlap = Math.min(y1, w.bbox.y1) - Math.max(y0, w.bbox.y0);
  const smaller = Math.min(y1 - y0, w.bbox.y1 - w.bbox.y0);
  return overlap >= smaller * 0.5 && !row.some((x) => w.bbox.x0 < x.bbox.x1 && w.bbox.x1 > x.bbox.x0);
}

function toLine(words: OcrWord[]): OcrLine {
  const height = median(words.map((w) => w.bbox.y1 - w.bbox.y0));
  let text = '';
  words.forEach((w, i) => {
    if (i > 0) {
      const gap = w.bbox.x0 - words[i - 1].bbox.x1;
      text += gap > height * 1.5 ? GAP : ' ';
    }
    text += w.text;
  });
  return {
    text,
    confidence: words.reduce((s, w) => s + w.confidence, 0) / words.length,
    bbox: {
      x0: Math.min(...words.map((w) => w.bbox.x0)),
      y0: Math.min(...words.map((w) => w.bbox.y0)),
      x1: Math.max(...words.map((w) => w.bbox.x1)),
      y1: Math.max(...words.map((w) => w.bbox.y1)),
    },
  };
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 0;
}
