import type { LabelRule } from '../labels';
import type { OcrLine, ReceiptFields } from '../types';

/**
 * Bank-specific knowledge layered on top of the universal label dictionary.
 * Most banks only need `labels`; `postProcess` is for quirks that labels can't express.
 */
export interface BankProfile {
  /** must match an id in banks.ts */
  id: string;
  labels: LabelRule[];
  postProcess?(fields: ReceiptFields, lines: OcrLine[]): void;
}
