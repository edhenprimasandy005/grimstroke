import { L } from '../labels';
import type { BankProfile } from './types';

// m-BCA ("m-Transfer : BERHASIL", "Ke 1234567890", most values without labels)
// and myBCA ("Transfer Berhasil", "Rekening Sumber", "Nominal", "No. Referensi").
export const bca: BankProfile = {
  id: 'bca',
  labels: [
    L('m-?transfer', 'status'),
    L('ke\\s+rekening\\s+(bca|lain)', '_receiver'),
    L('ke', '_receiver'),
    L('nama\\s+penerima', 'receiverName'),
    L('rekening\\s+sumber', '_sender'),
    L('nominal', 'amount'),
    L('no\\.?\\s*referensi', 'refNo'),
    L('berita', 'note'),
  ],
};
