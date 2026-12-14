/**
 * Directory of Indonesian banks and e-wallets. `aliases` match the bank name as it
 * appears on receipts (also as a destination bank); `appKeywords` are strings that
 * only appear in that bank's own app or receipt header and are strong signals.
 */
export interface BankInfo {
  id: string;
  name: string;
  aliases: RegExp[];
  appKeywords?: RegExp[];
}

export const BANKS: BankInfo[] = [
  { id: 'bca', name: 'BCA', aliases: [/\bBCA\b/i, /bank central asia/i], appKeywords: [/m-?BCA\b/i, /\bmyBCA\b/i, /klik ?BCA/i, /m-?transfer/i] },
  { id: 'bri', name: 'BRI', aliases: [/\bBRI\b/i, /bank rakyat indonesia/i], appKeywords: [/\bBRImo\b/i, /\bBRILink\b/i] },
  { id: 'mandiri', name: 'Mandiri', aliases: [/\bmandiri\b(?!\s*syariah)/i], appKeywords: [/\blivin'?\b/i, /livin.{0,3}by.{0,3}mandiri/i] },
  { id: 'bni', name: 'BNI', aliases: [/\bBNI\b/i, /bank negara indonesia/i], appKeywords: [/\bwondr\b/i, /BNI ?mobile/i] },
  { id: 'bsi', name: 'BSI', aliases: [/\bBSI\b/i, /bank syariah indonesia/i], appKeywords: [/BSI ?mobile/i, /\bBYOND\b/i] },
  { id: 'cimb', name: 'CIMB Niaga', aliases: [/\bCIMB\b/i, /\bniaga\b/i], appKeywords: [/\bOCTO\b/i] },
  { id: 'btn', name: 'BTN', aliases: [/\bBTN\b/i, /bank tabungan negara/i], appKeywords: [/\bbale\b/i, /BTN ?mobile/i] },
  { id: 'permata', name: 'Permata', aliases: [/\bpermata\s*bank\b/i, /\bbank\s*permata\b/i], appKeywords: [/permata ?mobile/i, /\bPermataME\b/i] },
  { id: 'danamon', name: 'Danamon', aliases: [/\bdanamon\b/i], appKeywords: [/D-?Bank ?Pro/i] },
  { id: 'maybank', name: 'Maybank', aliases: [/\bmaybank\b/i], appKeywords: [/\bM2U\b/i] },
  { id: 'ocbc', name: 'OCBC', aliases: [/\bOCBC\b/i], appKeywords: [/\bOCBC mobile\b/i] },
  { id: 'panin', name: 'Panin', aliases: [/\bpanin\b/i] },
  { id: 'btpn', name: 'Jenius/BTPN', aliases: [/\bBTPN\b/i, /\bSMBC Indonesia\b/i], appKeywords: [/\bjenius\b/i] },
  { id: 'mega', name: 'Bank Mega', aliases: [/\bbank mega\b/i] },
  { id: 'sinarmas', name: 'Sinarmas', aliases: [/\bsinarmas\b/i] },
  { id: 'muamalat', name: 'Muamalat', aliases: [/\bmuamalat\b/i] },
  { id: 'bjb', name: 'BJB', aliases: [/\bBJB\b/i] },
  { id: 'jatim', name: 'Bank Jatim', aliases: [/bank jatim/i] },
  { id: 'jateng', name: 'Bank Jateng', aliases: [/bank jateng/i] },
  { id: 'dki', name: 'Bank DKI', aliases: [/bank dki/i] },
  { id: 'seabank', name: 'SeaBank', aliases: [/\bsea ?bank\b/i] },
  { id: 'jago', name: 'Bank Jago', aliases: [/\bbank jago\b/i, /\bjago\b/i] },
  { id: 'blu', name: 'blu (BCA Digital)', aliases: [/\bblu\b/, /\bBCA Digital\b/i], appKeywords: [/\bblu ?by ?BCA/i] },
  { id: 'allo', name: 'Allo Bank', aliases: [/\ballo ?bank\b/i] },
  { id: 'neo', name: 'Bank Neo Commerce', aliases: [/\bneo ?commerce\b/i, /\bneobank\b/i] },
  { id: 'superbank', name: 'Superbank', aliases: [/\bsuperbank\b/i] },
  { id: 'linebank', name: 'LINE Bank', aliases: [/\bline ?bank\b/i, /\bKEB Hana\b/i] },
  { id: 'dana', name: 'DANA', aliases: [/\bDANA\b/] },
  { id: 'ovo', name: 'OVO', aliases: [/\bOVO\b/] },
  { id: 'gopay', name: 'GoPay', aliases: [/\bgo-?pay\b/i], appKeywords: [/\bgojek\b/i] },
  { id: 'shopeepay', name: 'ShopeePay', aliases: [/\bshopee ?pay\b/i], appKeywords: [/\bshopee\b/i] },
  { id: 'linkaja', name: 'LinkAja', aliases: [/\blink ?aja\b/i] },
];

export const BANK_BY_ID: Record<string, BankInfo> = Object.fromEntries(BANKS.map((b) => [b.id, b]));

/** Find the bank mentioned in a piece of text (e.g. "BCA - 1234567890" → BCA). */
export function findBankName(text: string): BankInfo | null {
  for (const bank of BANKS) {
    if (bank.aliases.some((re) => re.test(text)) || bank.appKeywords?.some((re) => re.test(text))) return bank;
  }
  return null;
}
