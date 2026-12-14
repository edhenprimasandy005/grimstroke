/**
 * Pixel-level OCR enhancement shared by the app (canvas) and the Node CLI/tests
 * (sharp), so both feed Tesseract exactly the same image.
 */

const GAMMA = 2.2;

/** Scale factor applied before OCR: small screenshots up, huge photos down. */
export const ocrScale = (width: number) => (width < 1000 ? 2 : width > 2500 ? 2500 / width : 1);

/**
 * Takes grayscale pixels and returns enhanced grayscale pixels:
 * dark-mode screenshots are inverted to dark-on-light, contrast is stretched
 * between the 2nd and 98th percentile, and a gamma curve darkens mid-grays
 * (grey labels, green "Berhasil" banners) so Tesseract's global threshold keeps
 * them as ink instead of background.
 */
export function enhanceGray(gray: Uint8Array | Uint8ClampedArray): Uint8ClampedArray {
  let sum = 0;
  const hist = new Uint32Array(256);
  for (const g of gray) {
    sum += g;
    hist[g]++;
  }
  const invert = sum / gray.length < 110;
  const lo = percentile(hist, gray.length * 0.02);
  const hi = Math.max(lo + 1, percentile(hist, gray.length * 0.98));

  const lut = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) {
    let x = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
    if (invert) x = 1 - x;
    lut[v] = 255 * Math.pow(x, GAMMA);
  }
  const out = new Uint8ClampedArray(gray.length);
  for (let i = 0; i < gray.length; i++) out[i] = lut[gray[i]];
  return out;
}

function percentile(hist: Uint32Array, count: number): number {
  let acc = 0;
  for (let v = 0; v < 256; v++) {
    acc += hist[v];
    if (acc >= count) return v;
  }
  return 255;
}
