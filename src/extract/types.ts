/** Normalized fields every bank receipt is mapped into, regardless of layout. */
export const FIELD_KEYS = [
  'bank',
  'status',
  'transactionType',
  'datetime',
  'refNo',
  'senderName',
  'senderBank',
  'senderAccount',
  'receiverName',
  'receiverBank',
  'receiverAccount',
  'amount',
  'fee',
  'total',
  'note',
] as const;

export type FieldKey = (typeof FIELD_KEYS)[number];

/** Money fields hold a plain integer rupiah string (e.g. "1500000"). */
export const MONEY_FIELDS: readonly FieldKey[] = ['amount', 'fee', 'total'];

/** Fields that must be present for a receipt to be considered complete. */
export const REQUIRED_FIELDS: readonly FieldKey[] = ['amount', 'datetime', 'refNo'];

/** Below this confidence a field is highlighted for the user to check. */
export const LOW_CONFIDENCE = 0.6;

/** 'default' = filled from Settings (e.g. the shop's default admin fee). */
export type FieldSource = 'profile' | 'generic' | 'derived' | 'ai' | 'manual' | 'default';

export interface Field {
  value: string;
  /** 0..1 */
  confidence: number;
  source: FieldSource;
  /** Set when the user changed the value in the review form. */
  edited?: boolean;
  /** The value as originally extracted, kept when the user edits it. */
  original?: string;
}

export type ReceiptFields = Partial<Record<FieldKey, Field>>;

export interface OcrLine {
  /** Words in reading order; large horizontal gaps are joined with GAP. */
  text: string;
  /** 0..100 as reported by Tesseract */
  confidence: number;
  bbox: { x0: number; y0: number; x1: number; y1: number };
}

export interface OcrResult {
  lines: OcrLine[];
  text: string;
  confidence: number;
  width: number;
  height: number;
}

export interface ExtractResult {
  bankId: string | null;
  bankName: string | null;
  fields: ReceiptFields;
  rawText: string;
  engine: 'offline' | 'ai' | 'manual';
  warnings: string[];
}

export type ProgressFn = (stage: string, progress: number) => void;

export interface Extractor {
  readonly id: 'offline' | 'ai' | 'auto';
  extract(image: Blob, onProgress?: ProgressFn): Promise<ExtractResult>;
}

/** Separator inserted between words separated by a wide horizontal gap. */
export const GAP = '  ';

export const FIELD_LABELS: Record<FieldKey, string> = {
  bank: 'Bank',
  status: 'Status',
  transactionType: 'Jenis',
  datetime: 'Tanggal',
  refNo: 'No. Ref',
  senderName: 'Pengirim',
  senderBank: 'Bank Asal',
  senderAccount: 'Rek. Asal',
  receiverName: 'Penerima',
  receiverBank: 'Bank Tujuan',
  receiverAccount: 'Rek. Tujuan',
  amount: 'Nominal',
  fee: 'Biaya Admin',
  total: 'Total',
  note: 'Berita',
};
