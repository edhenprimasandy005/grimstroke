import ReceiptPrinterEncoder from '@point-of-sale/receipt-printer-encoder';
import type { ReceiptDoc } from './layout';

/** Printable dots per line: 58 mm heads are 384 dots wide, 80 mm heads 576. */
const dotsFor = (columns: number) => (columns > 32 ? 576 : 384);

async function loadLogo(dataUrl: string, maxWidth: number): Promise<HTMLCanvasElement> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  // ESC/POS raster images need dimensions in multiples of 8.
  const w = Math.max(8, Math.floor(Math.min(img.naturalWidth, maxWidth) / 8) * 8);
  const h = Math.max(8, Math.round((img.naturalHeight * w) / img.naturalWidth / 8) * 8);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff'; // transparent PNGs would otherwise print black
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return canvas;
}

/** Encode a receipt as ESC/POS bytes. Text is pre-padded, so alignment stays left. */
export async function encodeEscPos(doc: ReceiptDoc): Promise<Uint8Array> {
  const enc = new ReceiptPrinterEncoder({ language: 'esc-pos', columns: doc.columns });
  enc.initialize();
  for (const line of doc.lines) {
    if (line.kind === 'image') {
      if (typeof document === 'undefined') continue; // tests run without a DOM
      const logo = await loadLogo(line.dataUrl, Math.floor(dotsFor(doc.columns) * 0.6));
      enc.align('center').image(logo, logo.width, logo.height, 'atkinson').align('left');
      continue;
    }
    enc.bold(!!line.bold);
    enc.size(line.double ? 2 : 1, line.double ? 2 : 1);
    enc.line(line.text);
  }
  enc.bold(false).size(1, 1).newline(doc.feed);
  if (doc.cut) enc.cut('partial');
  return enc.encode();
}
