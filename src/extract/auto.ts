import type { ExtractResult, Extractor, ProgressFn } from './types';
import { LOW_CONFIDENCE, REQUIRED_FIELDS } from './types';

/** Is the offline result good enough to skip the (paid) AI call? */
export function isConfident(r: ExtractResult): boolean {
  return !!r.bankId && REQUIRED_FIELDS.every((k) => (r.fields[k]?.confidence ?? 0) >= LOW_CONFIDENCE);
}

/** Offline first; ask the AI only when the offline result is incomplete or uncertain. */
export class AutoExtractor implements Extractor {
  readonly id = 'auto' as const;
  constructor(private offline: Extractor, private ai: Extractor) {}

  async extract(image: Blob, onProgress?: ProgressFn): Promise<ExtractResult> {
    const local = await this.offline.extract(image, onProgress);
    if (isConfident(local)) return local;
    try {
      const remote = await this.ai.extract(image, onProgress);
      return { ...remote, rawText: local.rawText, warnings: ['Dibaca ulang dengan AI.', ...remote.warnings] };
    } catch (e) {
      return { ...local, warnings: [`AI gagal (${String(e)}) — memakai hasil offline.`, ...local.warnings] };
    }
  }
}
