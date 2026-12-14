import { describe, expect, it } from 'vitest';
import { parseReceiptLines } from '../src/extract/parse';
import type { ExtractResult } from '../src/extract/types';
import { fixtureLines } from './helpers';

const values = (r: ExtractResult) =>
  Object.fromEntries(Object.entries(r.fields).map(([k, f]) => [k, f!.value]));

describe('bank receipt fixtures', () => {
  it('BRImo', () => {
    const r = parseReceiptLines(fixtureLines('bri-brimo.txt'));
    expect(r.bankId).toBe('bri');
    expect(values(r)).toMatchObject({
      bank: 'BRI',
      status: 'BERHASIL',
      datetime: '14 Des 2026 10:22:05 WIB',
      refNo: '230456789012',
      senderName: 'BUDI SANTOSO',
      senderBank: 'BRI',
      senderAccount: '0123********456',
      receiverName: 'SITI AMINAH',
      receiverBank: 'BCA',
      receiverAccount: '1234567890',
      transactionType: 'Transfer Antar Bank',
      note: 'bayar pesanan',
      amount: '100000',
      fee: '2500',
      total: '102500',
    });
    expect(r.warnings).toEqual([]);
  });

  it('m-BCA (no labels for most values)', () => {
    const r = parseReceiptLines(fixtureLines('bca-mbca.txt'));
    expect(r.bankId).toBe('bca');
    expect(values(r)).toMatchObject({
      status: 'BERHASIL',
      datetime: '14 Des 10:22:05',
      receiverAccount: '1234567890',
      receiverName: 'SITI AMINAH',
      amount: '1500000',
      note: 'DP RUMAH',
      refNo: '123ABC456789',
    });
  });

  it('myBCA (date and time on separate labels)', () => {
    const r = parseReceiptLines(fixtureLines('bca-mybca.txt'));
    expect(r.bankId).toBe('bca');
    expect(values(r)).toMatchObject({
      status: 'BERHASIL',
      datetime: '14 Des 2026 08:15:30 WIB',
      refNo: 'B2612140815301234',
      senderName: 'BUDI SANTOSO',
      receiverAccount: '7890123456',
      receiverName: 'ANDI WIJAYA',
      receiverBank: 'BCA',
      amount: '250000',
      note: 'bayar kos',
    });
  });

  it("Livin' by Mandiri (grid date/time row, destination bank is BNI)", () => {
    const r = parseReceiptLines(fixtureLines('mandiri-livin.txt'));
    expect(r.bankId).toBe('mandiri');
    expect(values(r)).toMatchObject({
      receiverName: 'RINA KUSUMA',
      receiverBank: 'BNI',
      receiverAccount: '0987654321',
      senderName: 'BUDI SANTOSO',
      senderAccount: '1370012345678',
      amount: '75000',
      fee: '2500',
      total: '77500',
      refNo: '2612140001234567',
      datetime: '14 Des 2026 13:45:10 WIB',
      transactionType: 'BI-FAST',
    });
  });

  it('wondr by BNI', () => {
    const r = parseReceiptLines(fixtureLines('bni-wondr.txt'));
    expect(r.bankId).toBe('bni');
    expect(values(r)).toMatchObject({
      status: 'BERHASIL',
      datetime: '14 Des 2026 19:02 WIB',
      senderName: 'BUDI SANTOSO',
      senderAccount: '0123456789',
      receiverBank: 'BCA',
      receiverAccount: '5550001112',
      receiverName: 'DEWI LESTARI',
      amount: '2000000',
      fee: '0',
      total: '2000000',
      refNo: 'JRN20261214190201',
      note: 'cicilan',
    });
  });

  it('DANA e-wallet', () => {
    const r = parseReceiptLines(fixtureLines('dana.txt'));
    expect(r.bankId).toBe('dana');
    expect(values(r)).toMatchObject({
      status: 'BERHASIL',
      receiverName: 'AHMAD FAUZI',
      receiverAccount: '0812****7788',
      amount: '50000',
      total: '50000',
      refNo: '20261214101112131415',
      datetime: '14 Des 2026 21:30',
    });
  });

  it('Bank Jago (unlabelled recipient header, English labels, watermark noise)', () => {
    // OCR rows captured from tests/fixtures/images/sample-bank-jago.jpeg with `pnpm ocr`.
    const r = parseReceiptLines(fixtureLines('jago.txt'));
    expect(r.bankId).toBe('jago');
    expect(values(r)).toEqual({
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
    // The ID was read through the watermark at low OCR confidence: flagged for checking.
    expect(r.warnings).toEqual(['No. Ref perlu dicek.']);
  });

  it('Bank Jago as read in the app (avatar initials beside the name)', () => {
    // Rows from the in-app OCR (canvas preprocessing) of the same screenshot.
    const r = parseReceiptLines(fixtureLines('jago-app.txt'));
    expect(values(r)).toMatchObject({
      receiverName: 'SITI RAHAYU',
      receiverBank: 'BRI',
      receiverAccount: '612345678901234',
      refNo: '261214JAGBIDJA00012345',
      amount: '1497000',
    });
  });

  it('unknown bank falls back to universal labels', () => {
    const r = parseReceiptLines(fixtureLines('unknown-bank.txt'));
    expect(r.bankId).toBeNull();
    expect(r.warnings).toContain('Bank tidak dikenali — periksa kolom Bank.');
    expect(values(r)).toMatchObject({
      status: 'BERHASIL',
      datetime: '14 Des 2026 09:10:11',
      senderName: 'JOKO',
      senderAccount: '112233445566',
      receiverName: 'MAYA',
      receiverAccount: '998877665544',
      amount: '3250000',
      refNo: '99887766',
    });
  });

  it('fixes OCR digit confusions and derives total', () => {
    const r = parseReceiptLines(fixtureLines('ocr-noisy.txt'));
    expect(values(r)).toMatchObject({
      refNo: '230456789012',
      amount: '100000',
      fee: '2500',
      total: '102500',
      datetime: '14 Des 2026 10:22 WIB',
    });
    expect(r.fields.total!.source).toBe('derived');
  });

  it('flags low-confidence OCR', () => {
    const r = parseReceiptLines(fixtureLines('bri-brimo.txt', 40));
    expect(r.warnings.some((w) => w.includes('perlu dicek'))).toBe(true);
  });
});
