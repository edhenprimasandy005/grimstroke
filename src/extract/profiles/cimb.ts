import { L } from '../labels';
import type { BankProfile } from './types';

// OCTO Mobile: "Rekening Sumber", "Rekening Tujuan", "Jumlah", "Biaya",
// "Nomor Referensi", "Tanggal Transaksi".
export const cimb: BankProfile = {
  id: 'cimb',
  labels: [
    L('rekening\\s+sumber|dari\\s+rekening', '_sender'),
    L('rekening\\s+tujuan|ke\\s+rekening', '_receiver'),
    L('jumlah', 'amount'),
    L('biaya', 'fee'),
    L('nomor\\s+referensi|no\\.?\\s*referensi', 'refNo'),
  ],
};
