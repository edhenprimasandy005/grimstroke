import { extractWithClaude } from '../platform/native';
import { findBankName } from './banks';
import { normalizeValue } from './parse';
import type { ExtractResult, Extractor, FieldKey, ProgressFn, ReceiptFields } from './types';
import { FIELD_KEYS, FIELD_LABELS, REQUIRED_FIELDS } from './types';

const blobToBase64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1]);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

/**
 * Claude vision reads the image directly and returns the same field set as the
 * offline parser. The API key stays in the Rust backend (OS keychain).
 */
export class AiExtractor implements Extractor {
  readonly id = 'ai' as const;
  constructor(private model: string) {}

  async extract(image: Blob, onProgress?: ProgressFn): Promise<ExtractResult> {
    onProgress?.('Mengirim ke AI', 0);
    const mediaType = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(image.type) ? image.type : 'image/png';
    const json = await extractWithClaude(await blobToBase64(image), mediaType, this.model);
    onProgress?.('Mengenali data', 1);
    const data = JSON.parse(json) as Partial<Record<FieldKey, string | number | null>>;

    const fields: ReceiptFields = {};
    for (const key of FIELD_KEYS) {
      const raw = data[key];
      if (raw === null || raw === undefined || raw === '') continue;
      const value = normalizeValue(key, String(raw));
      if (value) fields[key] = { value, confidence: 0.9, source: 'ai' };
    }
    const bank = fields.bank ? findBankName(fields.bank.value) : null;
    if (bank) fields.bank!.value = bank.name;

    const warnings = REQUIRED_FIELDS.filter((k) => !fields[k]).map((k) => `${FIELD_LABELS[k]} tidak ditemukan.`);
    return {
      bankId: bank?.id ?? null,
      bankName: bank?.name ?? fields.bank?.value ?? null,
      fields,
      rawText: '',
      engine: 'ai',
      warnings,
    };
  }
}
