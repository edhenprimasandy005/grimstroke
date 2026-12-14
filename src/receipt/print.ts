import { printRaw, printTcp, saveReceiptFile } from '../platform/native';
import type { Settings } from '../settings';
import { encodeEscPos } from './escpos';
import type { ReceiptDoc } from './layout';

/** Send a receipt to the configured printer. Returns a short status message. */
export async function printReceipt(doc: ReceiptDoc, settings: Settings): Promise<string> {
  const bytes = await encodeEscPos(doc);
  const p = settings.printer;
  switch (p.mode) {
    case 'system':
      if (!p.name) throw new Error('Pilih printer di Pengaturan.');
      await printRaw(p.name, bytes);
      return `Dicetak ke ${p.name}`;
    case 'network':
      await printTcp(p.host, p.port, bytes);
      return `Dicetak ke ${p.host}:${p.port}`;
    case 'file':
      return `Disimpan: ${await saveReceiptFile(bytes)}`;
  }
}
