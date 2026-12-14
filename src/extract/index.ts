import { hasApiKey } from '../platform/native';
import type { Settings } from '../settings';
import { AiExtractor } from './ai';
import { AutoExtractor } from './auto';
import { OfflineExtractor } from './offline';
import type { Extractor } from './types';

const offline = new OfflineExtractor();

/** Picks the extractor from settings; without an API key it is always offline. */
export async function getExtractor(settings: Settings): Promise<Extractor> {
  const { mode, aiModel } = settings.extraction;
  if (mode === 'offline' || !(await hasApiKey())) return offline;
  const ai = new AiExtractor(aiModel);
  return mode === 'ai' ? ai : new AutoExtractor(offline, ai);
}
