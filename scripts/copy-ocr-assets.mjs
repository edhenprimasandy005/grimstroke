// Copies Tesseract worker, WASM core and Indonesian/English language data into
// public/ocr so the app can run OCR fully offline (no CDN requests).
import { cpSync, mkdirSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'public', 'ocr');

// Resolve packages the way Node does, so this works with pnpm's non-hoisted
// node_modules: tesseract.js-core is only reachable from tesseract.js itself.
const require = createRequire(join(root, 'package.json'));
const pkgDir = (name, from = require) => dirname(from.resolve(`${name}/package.json`));
const tesseract = pkgDir('tesseract.js');
const core = pkgDir('tesseract.js-core', createRequire(join(tesseract, 'package.json')));

const copies = [
  [join(tesseract, 'dist/worker.min.js'), 'worker.min.js'],
  [join(core, 'tesseract-core-lstm.wasm.js'), 'core/tesseract-core-lstm.wasm.js'],
  [join(core, 'tesseract-core-simd-lstm.wasm.js'), 'core/tesseract-core-simd-lstm.wasm.js'],
  [join(core, 'tesseract-core-relaxedsimd-lstm.wasm.js'), 'core/tesseract-core-relaxedsimd-lstm.wasm.js'],
  [join(pkgDir('@tesseract.js-data/ind'), '4.0.0_best_int/ind.traineddata.gz'), 'lang/ind.traineddata.gz'],
  [join(pkgDir('@tesseract.js-data/eng'), '4.0.0_best_int/eng.traineddata.gz'), 'lang/eng.traineddata.gz'],
];

for (const [src, to] of copies) {
  if (!existsSync(src)) {
    console.error(`[copy-ocr-assets] missing ${src} — run pnpm install`);
    process.exit(1);
  }
  const dest = join(out, to);
  mkdirSync(dirname(dest), { recursive: true });
  cpSync(src, dest);
}
console.log(`[copy-ocr-assets] OCR assets copied to ${out}`);
