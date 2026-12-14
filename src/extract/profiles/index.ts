import { bca } from './bca';
import { bni } from './bni';
import { bri } from './bri';
import { bsi } from './bsi';
import { cimb } from './cimb';
import { blu, dana, gopay, jago, linkaja, ovo, seabank, shopeepay } from './ewallet';
import { mandiri } from './mandiri';
import type { BankProfile } from './types';

export type { BankProfile } from './types';

/**
 * Banks without a profile here still work: they get the universal labels and
 * generic regex fallbacks. Add a profile when a bank uses unusual labels.
 */
export const PROFILES: Record<string, BankProfile> = Object.fromEntries(
  [bca, bri, mandiri, bni, bsi, cimb, seabank, jago, blu, dana, ovo, gopay, shopeepay, linkaja].map((p) => [p.id, p]),
);
