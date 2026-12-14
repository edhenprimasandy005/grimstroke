import { L } from '../labels';
import type { BankProfile } from './types';

// Livin' by Mandiri: "Transfer Berhasil", "Penerima", "Sumber Dana",
// "Nominal Transfer"/"Jumlah", "Biaya Transfer", "Total Transaksi", "No. Referensi".
export const mandiri: BankProfile = {
  id: 'mandiri',
  labels: [
    L('penerima', '_receiver'),
    L('sumber\\s+dana|rekening\\s+sumber', '_sender'),
    L('nominal\\s+transfer|jumlah\\s+transfer|jumlah', 'amount'),
    L('biaya\\s+transfer', 'fee'),
    L('total\\s+transaksi', 'total'),
    L('no\\.?\\s*referensi|nomor\\s+referensi', 'refNo'),
    L('keterangan', 'note'),
    L('metode\\s+transfer|jenis\\s+transfer', 'transactionType'),
  ],
};
