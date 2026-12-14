/**
 * Node version of the app's OCR pipeline (preprocess → Tesseract → rows), used by
 * the `pnpm ocr` CLI and the OCR integration tests. Uses sharp where the app
 * uses a canvas, and the same enhanceGray() so results match the app.
 */
import { join } from 'node:path';
import sharp from 'sharp';
import { createWorker, type Worker } from 'tesseract.js';
import { enhanceGray, ocrScale } from '../src/ocr/enhance';
import type { OcrWord } from '../src/ocr/engine';
import { groupWordsIntoRows } from '../src/ocr/rows';

export const LANG_PATH = join(import.meta.dirname, '..', 'public', 'ocr', 'lang');

export async function createOcrWorker(psm = '11'): Promise<Worker> {
  const worker = await createWorker(['ind', 'eng'], 1, { langPath: LANG_PATH, gzip: true, cacheMethod: 'none' });
  await worker.setParameters({ preserve_interword_spaces: '1', user_defined_dpi: '300', tessedit_pageseg_mode: psm as never });
  return worker;
}

export async function preprocessFile(file: string): Promise<Buffer> {
  const meta = await sharp(file).metadata();
  const width = Math.round(meta.width! * ocrScale(meta.width!));
  const { data, info } = await sharp(file)
    .flatten({ background: '#ffffff' })
    .resize({ width, kernel: 'lanczos3' })
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const out = enhanceGray(data);
  return sharp(Buffer.from(out), { raw: { width: info.width, height: info.height, channels: 1 } }).png().toBuffer();
}

export async function ocrFile(worker: Worker, file: string, raw = false) {
  const input = raw ? file : await preprocessFile(file);
  const { data } = await worker.recognize(input, {}, { blocks: true });
  const words: OcrWord[] = [];
  for (const b of data.blocks ?? [])
    for (const p of b.paragraphs) for (const l of p.lines) for (const w of l.words) words.push({ text: w.text, confidence: w.confidence, bbox: w.bbox });
  return { lines: groupWordsIntoRows(words), confidence: data.confidence };
}
