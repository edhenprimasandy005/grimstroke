import type { Settings } from '../settings';
import type { ReceiptFields } from './types';

/**
 * Fill the shop's default admin fee (Settings → Isi struk) into freshly extracted
 * fields: when the proof shows no fee, or always if `defaultFeeReplaces` is on.
 * The total is recomputed as amount + fee unless it was read from the proof and
 * the proof's own fee is being kept.
 */
export function applyDefaultFee(fields: ReceiptFields, r: Settings['receipt']): ReceiptFields {
  const fee = Math.round(r.defaultFee);
  if (!(fee > 0) || (fields.fee && !r.defaultFeeReplaces)) return fields;

  const next: ReceiptFields = { ...fields, fee: { value: String(fee), confidence: 1, source: 'default' } };
  const amount = Number(fields.amount?.value);
  if (fields.amount && Number.isFinite(amount)) {
    next.total = { value: String(amount + fee), confidence: fields.amount.confidence, source: 'derived' };
  }
  return next;
}
