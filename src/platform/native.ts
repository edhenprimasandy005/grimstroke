import { invoke } from '@tauri-apps/api/core';

/**
 * Thin wrapper over the Rust commands in src-tauri. When the UI runs in a plain
 * browser (pnpm dev) there is no backend, so printing falls back to a file
 * download and the AI provider is unavailable.
 */
export const isTauri = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export async function listPrinters(): Promise<string[]> {
  if (!isTauri()) return [];
  return invoke<string[]>('list_printers');
}

export async function printRaw(printer: string, data: Uint8Array): Promise<void> {
  await invoke('print_raw', { printer, data: Array.from(data) });
}

export async function printTcp(host: string, port: number, data: Uint8Array): Promise<void> {
  await invoke('print_tcp', { host, port, data: Array.from(data) });
}

/** Saves raw ESC/POS bytes for debugging. Returns where the file went. */
export async function saveReceiptFile(data: Uint8Array): Promise<string> {
  const name = `struk-${new Date().toISOString().replace(/[:.]/g, '-')}.bin`;
  if (isTauri()) return invoke<string>('save_receipt_file', { name, data: Array.from(data) });
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type: 'application/octet-stream' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return name;
}

export async function hasApiKey(): Promise<boolean> {
  if (!isTauri()) return false;
  return invoke<boolean>('has_api_key');
}

export async function setApiKey(key: string | null): Promise<void> {
  await invoke('set_api_key', { key });
}

/** JSON string with the fields Claude read from the image (see src-tauri/src/ai.rs). */
export async function extractWithClaude(imageBase64: string, mediaType: string, model: string): Promise<string> {
  return invoke<string>('extract_with_claude', { imageBase64, mediaType, model });
}
