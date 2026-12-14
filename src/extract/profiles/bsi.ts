import { L } from '../labels';
import type { BankProfile } from './types';

// BSI Mobile / BYOND: "Dari", "Ke", "Nominal", "Biaya", "Total", "No. Referensi".
export const bsi: BankProfile = {
  id: 'bsi',
  labels: [
    L('dari', '_sender'),
    L('ke|tujuan', '_receiver'),
    L('nominal', 'amount'),
    L('biaya', 'fee'),
    L('total', 'total'),
    L('no\\.?\\s*referensi|referensi', 'refNo'),
    L('keterangan|berita', 'note'),
  ],
};
