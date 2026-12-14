import { describe, expect, it } from 'vitest';
import {
  fixDigits,
  formatRupiah,
  maskAccount,
  normalizeAccount,
  normalizeDateTime,
  normalizeRef,
  normalizeStatus,
  parseRupiah,
  toPrintableAscii,
} from '../src/extract/normalize';

describe('parseRupiah', () => {
  it.each([
    ['Rp1.500.000,00', 1500000],
    ['Rp 1.500.000', 1500000],
    ['IDR 1,500,000.00', 1500000],
    ['Rp100.000', 100000],
    ['Rp 2.500,50', 2501],
    ['Rp 0', 0],
    ['Rp1O0.OOO', 100000],
    ['Rp 75.000,00', 75000],
    ['- Rp 10.000', -10000],
    ['Gratis', null],
  ])('%s → %s', (raw, expected) => {
    expect(parseRupiah(raw)).toBe(expected);
  });
});

describe('formatRupiah', () => {
  it('uses Indonesian thousands separators', () => {
    expect(formatRupiah(1502500)).toBe('Rp 1.502.500');
    expect(formatRupiah(0)).toBe('Rp 0');
  });
});

describe('normalizeDateTime', () => {
  it.each([
    ['14 Desember 2026, 10:22:05 WIB', '14 Des 2026 10:22:05 WIB'],
    ['14 Des 2026 • 21:30', '14 Des 2026 21:30'],
    ['2026-12-14 09:10:11', '14 Des 2026 09:10:11'],
    ['14/12/2026 10.22', '14 Des 2026 10:22'],
    ['14/12 10:22:05', '14 Des 10:22:05'],
    ['Dec 14, 2026 7:05 PM', '14 Des 2026 07:05'],
    ['14 Des 2026 , 1O:22 WIB', '14 Des 2026 10:22 WIB'],
    ['14 Agt 26', '14 Agu 2026'],
    ['Rp 100.000', null],
  ])('%s → %s', (raw, expected) => {
    expect(normalizeDateTime(raw)).toBe(expected);
  });
});

describe('accounts and refs', () => {
  it('normalizes masked accounts', () => {
    expect(normalizeAccount('0123 **** **** 456')).toBe('0123********456');
    expect(normalizeAccount('1234-5678-90')).toBe('1234567890');
    expect(normalizeAccount('0812••••7788')).toBe('0812****7788');
    expect(normalizeAccount('SITI')).toBeNull();
  });
  it('masks accounts', () => {
    expect(maskAccount('1234567890')).toBe('******7890');
    expect(maskAccount('0812****7788')).toBe('0812****7788');
  });
  it('fixes digit confusions in refs', () => {
    expect(normalizeRef('23O4567B9O12')).toBe('230456789012');
    expect(normalizeRef('JRN20261214190201')).toBe('JRN20261214190201');
    expect(normalizeRef('12')).toBeNull();
  });
  it('fixDigits leaves words alone', () => {
    expect(fixDigits('BUDI SANTOSO')).toBe('BUDI SANTOSO');
    expect(fixDigits('1OO.OOO')).toBe('100.000');
  });
});

describe('misc', () => {
  it('status', () => {
    expect(normalizeStatus('Transaksi Berhasil')).toBe('BERHASIL');
    expect(normalizeStatus('Transfer Gagal')).toBe('GAGAL');
    expect(normalizeStatus('Nominal')).toBeNull();
  });
  it('ascii', () => {
    expect(toPrintableAscii('Café – “ok” • x')).toBe('Cafe - "ok" * x');
  });
});
