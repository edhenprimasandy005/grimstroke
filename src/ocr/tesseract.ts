import { createWorker, OEM, PSM, type Worker } from 'tesseract.js';
import type { OcrResult } from '../extract/types';
import type { OcrEngine, OcrWord } from './engine';
import { groupWordsIntoRows } from './rows';

// Served from public/ocr (copied by scripts/copy-ocr-assets.mjs), so OCR never
// touches the network.
const asset = (p: string) => new URL(`ocr/${p}`, document.baseURI).href;

/** Tesseract.js (WASM) with Indonesian + English models, run in a web worker. */
export class TesseractEngine implements OcrEngine {
  private worker: Promise<Worker> | null = null;
  private onProgress?: (p: number) => void;

  private getWorker(): Promise<Worker> {
    this.worker ??= createWorker(['ind', 'eng'], OEM.LSTM_ONLY, {
      workerPath: asset('worker.min.js'),
      corePath: asset('core'),
      langPath: asset('lang'),
      gzip: true,
      logger: (m) => {
        if (m.status === 'recognizing text') this.onProgress?.(m.progress);
      },
    }).then(async (w) => {
      // Sparse-text mode finds headlines, banners and right-aligned values that the
      // default single-block mode drops on app screenshots.
      await w.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT, preserve_interword_spaces: '1', user_defined_dpi: '300' });
      return w;
    });
    return this.worker;
  }

  async recognize(image: HTMLCanvasElement | Blob, onProgress?: (p: number) => void): Promise<OcrResult> {
    const worker = await this.getWorker();
    this.onProgress = onProgress;
    try {
      const { data } = await worker.recognize(image, {}, { text: true, blocks: true });
      const words: OcrWord[] = [];
      for (const block of data.blocks ?? [])
        for (const para of block.paragraphs)
          for (const line of para.lines)
            for (const w of line.words) words.push({ text: w.text, confidence: w.confidence, bbox: w.bbox });
      const lines = groupWordsIntoRows(words);
      const width = image instanceof HTMLCanvasElement ? image.width : 0;
      const height = image instanceof HTMLCanvasElement ? image.height : 0;
      return { lines, text: data.text, confidence: data.confidence, width, height };
    } finally {
      this.onProgress = undefined;
    }
  }

  async terminate(): Promise<void> {
    const w = await this.worker;
    this.worker = null;
    await w?.terminate();
  }
}

let shared: TesseractEngine | null = null;
export const getOcrEngine = () => (shared ??= new TesseractEngine());
