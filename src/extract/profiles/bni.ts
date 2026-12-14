import { L } from '../labels';
import type { BankProfile } from './types';

// BNI Mobile Banking / wondr: "Rekening Debet", "Rekening Tujuan", "Nama Penerima",
// "Nominal", "Biaya Admin", "Total", "No. Referensi"/"Ref", "Berita".
export const bni: BankProfile = {
  id: 'bni',
  labels: [
    L('rekening\\s+debe?t|dari\\s+rekening', '_sender'),
    L('rekening\\s+tujuan|ke\\s+rekening', '_receiver'),
    L('nama\\s+penerima', 'receiverName'),
    L('nominal', 'amount'),
    L('biaya\\s+admin', 'fee'),
    L('total', 'total'),
    L('no\\.?\\s*ref(erensi)?|ref', 'refNo'),
    L('berita|keterangan', 'note'),
  ],
};
