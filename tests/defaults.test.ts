import { describe, expect, it } from 'vitest';
import { applyDefaultFee } from '../src/extract/defaults';
import type { ReceiptFields } from '../src/extract/types';
import { DEFAULT_SETTINGS } from '../src/settings';

const f = (value: string, source: 'profile' | 'generic' = 'profile') => ({ value, confidence: 0.9, source });
const receipt = (defaultFee: number, defaultFeeReplaces = false) => ({ ...DEFAULT_SETTINGS.receipt, defaultFee, defaultFeeReplaces });
const values = (r: ReceiptFields) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v!.value]));

describe('default admin fee', () => {
  it('is off when 0', () => {
    const fields = { amount: f('1497000') };
    expect(applyDefaultFee(fields, receipt(0))).toBe(fields);
  });

  it('fills fee and total when the proof has no fee (Jago)', () => {
    const r = applyDefaultFee({ amount: f('1497000') }, receipt(5000));
    expect(values(r)).toEqual({ amount: '1497000', fee: '5000', total: '1502000' });
    expect(r.fee!.source).toBe('default');
  });

  it('keeps the fee read from the proof', () => {
    const fields = { amount: f('100000'), fee: f('2500'), total: f('102500') };
    expect(applyDefaultFee(fields, receipt(5000))).toBe(fields);
  });

  it('replaces the proof fee and recomputes total when set to always', () => {
    const r = applyDefaultFee({ amount: f('100000'), fee: f('2500'), total: f('102500') }, receipt(5000, true));
    expect(values(r)).toEqual({ amount: '100000', fee: '5000', total: '105000' });
  });

  it('sets only the fee when the amount was not read', () => {
    expect(values(applyDefaultFee({}, receipt(3000)))).toEqual({ fee: '3000' });
  });
});
