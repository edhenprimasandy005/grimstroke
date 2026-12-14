import type { OcrResult } from '../extract/types';

export interface OcrWord {
  text: string;
  /** 0..100 */
  confidence: number;
  bbox: { x0: number; y0: number; x1: number; y1: number };
}

export interface OcrEngine {
  recognize(image: HTMLCanvasElement | Blob, onProgress?: (p: number) => void): Promise<OcrResult>;
  terminate(): Promise<void>;
}
