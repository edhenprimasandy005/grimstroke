/**
 * Debug a receipt image from the command line:
 *   pnpm ocr path/to/receipt.png [more.png] [--json] [--raw]
 * Runs the same preprocessing + OCR + parser as the app and prints the OCR rows
 * (with confidence) and the parsed fields: the quickest way to tune a bank profile
 * against a real screenshot. --raw skips preprocessing; PSM=6 changes segmentation.
 */
import { parseReceiptLines } from '../src/extract/parse';
import { createOcrWorker, ocrFile } from './node-ocr';

const files = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const asJson = process.argv.includes('--json');
const raw = process.argv.includes('--raw');
if (!files.length) {
  console.error('usage: pnpm ocr <image> [more images] [--json] [--raw]');
  process.exit(1);
}

const worker = await createOcrWorker(process.env.PSM ?? '11');
for (const file of files) {
  const started = Date.now();
  const { lines, confidence } = await ocrFile(worker, file, raw);
  const result = parseReceiptLines(lines);
  if (asJson) {
    console.log(JSON.stringify({ file, ...result }, null, 2));
    continue;
  }
  console.log(`\n=== ${file}  (${Date.now() - started} ms, OCR confidence ${confidence.toFixed(0)})`);
  console.log('--- rows');
  for (const l of lines) console.log(`${l.confidence.toFixed(0).padStart(3)} | ${l.text}`);
  console.log(`--- bank: ${result.bankName ?? '(unknown)'}`);
  for (const [k, f] of Object.entries(result.fields)) console.log(`${k.padEnd(16)} ${f!.value}   [${f!.source} ${f!.confidence.toFixed(2)}]`);
  if (result.warnings.length) console.log('--- warnings\n' + result.warnings.join('\n'));
}
await worker.terminate();
