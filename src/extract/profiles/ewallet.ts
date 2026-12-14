import { L } from '../labels';
import type { BankProfile } from './types';

// Digital banks and e-wallets mostly share the "Jumlah / Biaya / ID Transaksi" vocabulary.
const digital = (id: string): BankProfile => ({
  id,
  labels: [
    L('jumlah(\\s+transfer)?|nominal', 'amount'),
    L('biaya(\\s+(transfer|transaksi|layanan|admin))?', 'fee'),
    L('total(\\s+bayar|\\s+pembayaran)?', 'total'),
    L('id\\s+transaksi|no\\.?\\s*transaksi|order\\s+id|ref(erensi)?\\s*(no|id)?', 'refNo'),
    L('dari|sumber\\s+dana|metode\\s+pembayaran', '_sender'),
    L('ke|penerima|tujuan', '_receiver'),
  ],
});

export const seabank = digital('seabank');
export const jago = digital('jago');
export const blu = digital('blu');
export const dana = digital('dana');
export const ovo = digital('ovo');
export const gopay = digital('gopay');
export const shopeepay = digital('shopeepay');
export const linkaja = digital('linkaja');
