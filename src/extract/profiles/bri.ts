import { L } from '../labels';
import type { BankProfile } from './types';

// BRImo: "Transaksi Berhasil", "Sumber Dana", "Tujuan", "Jenis Transaksi",
// "Nominal", "Biaya Admin", "Total Transaksi", "No. Ref", "Catatan".
export const bri: BankProfile = {
  id: 'bri',
  labels: [
    L('sumber\\s+dana', '_sender'),
    L('tujuan', '_receiver'),
    L('nominal', 'amount'),
    L('biaya\\s+admin', 'fee'),
    L('total\\s+transaksi', 'total'),
    L('no\\.?\\s*ref(erensi)?', 'refNo'),
    L('catatan', 'note'),
    L('jenis\\s+transaksi', 'transactionType'),
  ],
};
