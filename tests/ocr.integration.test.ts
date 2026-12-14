import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Worker } from 'tesseract.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parseReceiptLines } from '../src/extract/parse';
import { createOcrWorker, LANG_PATH, ocrFile } from '../scripts/node-ocr';

// Real OCR over receipt images in tests/fixtures/images, with the same
// preprocessing and language data as the app (public/ocr, created by `pnpm install`).
const img = (name: string) => join(__dirname, 'fixtures', 'images', name);

describe.skipIf(!existsSync(LANG_PATH))('OCR integration', () => {
  let worker: Worker;
  beforeAll(async () => {
    worker = await createOcrWorker();
  }, 120_000);
  afterAll(() => worker?.terminate());

  const read = async (file: string) => {
    const r = parseReceiptLines((await ocrFile(worker, img(file))).lines);
    return { ...r, v: Object.fromEntries(Object.entries(r.fields).map(([k, f]) => [k, f!.value])) };
  };

  const brimo = {
    bank: 'BRI',
    status: 'BERHASIL',
    datetime: '14 Des 2026 10:22:05 WIB',
    refNo: '230456789012',
    senderName: 'BUDI SANTOSO',
    senderAccount: '0123********456',
    receiverName: 'SITI AMINAH',
    receiverBank: 'BCA',
    receiverAccount: '1234567890',
    amount: '100000',
    fee: '2500',
    total: '102500',
  };

  it('BRImo screenshot (synthetic)', async () => {
    expect((await read('bri-brimo.png')).v).toMatchObject(brimo);
  });

  it('BRImo dark mode (synthetic)', async () => {
    expect((await read('bri-brimo-dark.png')).v).toMatchObject(brimo);
  });

  it('Bank Jago screenshot (real)', async () => {
    const r = await read('sample-bank-jago.jpeg');
    expect(r.bankId).toBe('jago');
    expect(r.v).toEqual({
      bank: 'Bank Jago',
      datetime: '14 Des 2026 12:04 WIB',
      refNo: '261214JAGBIDJA00012345',
      senderName: 'ANDI PRATAMA',
      senderBank: 'Bank Jago',
      senderAccount: '100012345678',
      receiverName: 'SITI RAHAYU',
      receiverBank: 'BRI',
      receiverAccount: '612345678901234',
      amount: '1497000',
    });
  });
});
