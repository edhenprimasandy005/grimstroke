import { getOcrEngine } from '../ocr/tesseract';
import { preprocess } from '../ocr/preprocess';
import { parseReceiptLines } from './parse';
import type { ExtractResult, Extractor, ProgressFn } from './types';

/** Tesseract OCR + bank profiles. Works with no internet connection. */
export class OfflineExtractor implements Extractor {
  readonly id = 'offline' as const;

  async extract(image: Blob, onProgress?: ProgressFn): Promise<ExtractResult> {
    onProgress?.('Menyiapkan gambar', 0);
    const canvas = await preprocess(image);
    onProgress?.('Membaca teks (OCR)', 0);
    const ocr = await getOcrEngine().recognize(canvas, (p) => onProgress?.('Membaca teks (OCR)', p));
    onProgress?.('Mengenali data', 1);
    const result = parseReceiptLines(ocr.lines);
    if (ocr.confidence < 60) result.warnings.unshift('Kualitas gambar rendah — periksa semua kolom.');
    return result;
  }
}
