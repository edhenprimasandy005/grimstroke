import type { FieldKey } from './types';

/**
 * Where a label's value goes:
 * - a FieldKey: the value is that field
 * - '_time': a time that is merged into `datetime`
 * - '_sender' / '_receiver': a party block (name, bank and account, possibly
 *   spread over the following lines)
 * - '_ignore': a known label whose value must not be picked up by other rules
 */
export type Target = FieldKey | '_time' | '_sender' | '_receiver' | '_ignore';

export interface LabelRule {
  /** Regex source matched at the start of a line (case-insensitive). */
  label: string;
  target: Target;
}

/** Shorthand used by profiles. */
export const L = (label: string, target: Target): LabelRule => ({ label, target });

/**
 * Labels shared by most Indonesian bank and e-wallet receipts. Bank profiles add
 * their own labels on top of these and win when both match.
 */
export const UNIVERSAL_LABELS: LabelRule[] = [
  // amounts
  L('nominal(\\s+transfer|\\s+transaksi)?', 'amount'),
  L('jumlah(\\s+(transfer|transaksi|dana|uang|kirim|pembayaran))?', 'amount'),
  L('nilai(\\s+transaksi|\\s+transfer)?', 'amount'),
  L('amount|transfer amount', 'amount'),
  L('biaya(\\s+(admin(istrasi)?|transaksi|transfer|layanan))?', 'fee'),
  L('admin(\\s+fee)?', 'fee'),
  L('fee|transaction fee|admin fee', 'fee'),
  L('total(\\s+(transaksi|transfer|bayar|pembayaran|debet|debit|tagihan))?', 'total'),
  L('total amount|grand total', 'total'),

  // reference
  L('no\\.?\\s*ref(erensi|f)?\\.?', 'refNo'),
  L('nomor\\s+ref(erensi|f)?', 'refNo'),
  L('kode\\s+ref(erensi)?', 'refNo'),
  L('ref(erence)?\\.?\\s*(no\\.?|number|id)?', 'refNo'),
  L('id\\s+transaksi|transaction\\s+id|id\\s+transaction', 'refNo'),
  L('no\\.?\\s*transaksi|nomor\\s+transaksi', 'refNo'),
  L('no\\.?\\s*jurnal|nomor\\s+jurnal', 'refNo'),
  L('order\\s+id|id\\s+pesanan', 'refNo'),

  // date / time
  L('tanggal(\\s+transaksi)?(\\s*(&|dan)\\s*waktu)?', 'datetime'),
  L('tgl\\.?(\\s+transaksi)?', 'datetime'),
  L('waktu(\\s+transaksi)?', '_time'),
  L('jam', '_time'),
  L('(transaction\\s+)?date(\\s*(&|and)\\s*time)?', 'datetime'),
  L('tanggal\\s*(&|dan)\\s*(waktu|jam)', 'datetime'),
  L('time', '_time'),

  // parties
  L('nama\\s+pengirim', 'senderName'),
  L('nama\\s+penerima|penerima\\s+dana', 'receiverName'),
  // "Rekening Sumber" may hold a name, an account or both, so parse it as a party.
  L('rekening\\s+(sumber|asal|debet|debit|pengirim)', '_sender'),
  L('rekening\\s+(tujuan|penerima)', '_receiver'),
  L('no\\.?\\s*rek(ening)?\\.?\\s+(sumber|asal|pengirim)', 'senderAccount'),
  L('no\\.?\\s*rek(ening)?\\.?\\s+(tujuan|penerima)|nomor\\s+rekening\\s+tujuan', 'receiverAccount'),
  L('no\\.?\\s*rek(ening)?\\.?|nomor\\s+rekening', 'receiverAccount'),
  L('bank\\s+(tujuan|penerima)', 'receiverBank'),
  L('bank\\s+(asal|pengirim|sumber)', 'senderBank'),
  L('sumber\\s+dana|dari\\s+rekening|pengirim|dari|from', '_sender'),
  L('(account|fund)\\s+source|source\\s+(account|of\\s+funds?)|from\\s+account|sender', '_sender'),
  L('tujuan(\\s+transfer)?|ke\\s+rekening|penerima|kepada|ke|to', '_receiver'),
  L('(destination|recipient|beneficiary)(\\s+account)?|to\\s+account|recipient', '_receiver'),

  // misc
  L('berita(\\s+transfer)?|keterangan|catatan|deskripsi|pesan|note|notes|description|remark', 'note'),
  L('status(\\s+transaksi)?', 'status'),
  L('jenis(\\s+(transaksi|transfer|layanan))?|metode(\\s+transfer)?|layanan|tipe\\s+transaksi|transaction\\s+type', 'transactionType'),
  L('saldo(\\s+akhir)?|sisa\\s+saldo|balance', '_ignore'),
];

export interface CompiledRule {
  re: RegExp;
  target: Target;
  /** profile rules are preferred over universal ones */
  priority: number;
}

export function compileRules(rules: LabelRule[], priority: number): CompiledRule[] {
  // A label must be followed by end of line or a separator, so "ke" does not match "keterangan".
  return rules.map((r) => ({
    re: new RegExp(`^\\s*(?:${r.label})(?=$|[\\s:.\\-=|])[\\s:.\\-=|]*`, 'i'),
    target: r.target,
    priority,
  }));
}
