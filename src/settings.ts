import type { FieldKey } from './extract/types';

export type PaperWidth = 58 | 80;
export type ExtractionMode = 'offline' | 'ai' | 'auto';
export type PrinterMode = 'system' | 'network' | 'file';

export interface Settings {
  shop: {
    name: string;
    /** one line per address line */
    address: string;
    phone: string;
    /** data: URL of a logo printed above the shop name */
    logo: string | null;
  };
  receipt: {
    title: string;
    /** free text, one line per printed line */
    footer: string;
    showPrintedAt: boolean;
    maskAccounts: boolean;
    hiddenFields: FieldKey[];
    paperWidth: PaperWidth;
    /** characters per line; 0 = default for the paper width (32 / 48) */
    columns: number;
    feedLines: number;
    cut: boolean;
    /** Admin fee (Rp) filled in when the proof shows none; 0 = off. */
    defaultFee: number;
    /** Also replace an admin fee read from the proof with defaultFee. */
    defaultFeeReplaces: boolean;
  };
  printer: {
    mode: PrinterMode;
    /** OS printer queue name (system mode) */
    name: string;
    host: string;
    port: number;
  };
  extraction: {
    mode: ExtractionMode;
    aiModel: string;
  };
}

export const DEFAULT_SETTINGS: Settings = {
  shop: { name: 'NAMA TOKO', address: 'Alamat toko', phone: '', logo: null },
  receipt: {
    title: 'BUKTI TRANSFER',
    footer: 'Terima kasih',
    showPrintedAt: true,
    maskAccounts: false,
    hiddenFields: [],
    paperWidth: 58,
    columns: 0,
    feedLines: 3,
    cut: true,
    defaultFee: 0,
    defaultFeeReplaces: false,
  },
  printer: { mode: 'file', name: '', host: '192.168.1.100', port: 9100 },
  extraction: { mode: 'offline', aiModel: 'claude-haiku-5-5' },
};

export const columnsFor = (r: Settings['receipt']) => r.columns || (r.paperWidth === 80 ? 48 : 32);

const KEY = 'struk.settings.v1';

/** Settings live in the webview's localStorage, which Tauri persists per app. */
export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const s = JSON.parse(raw) as Partial<Settings>;
    return {
      shop: { ...DEFAULT_SETTINGS.shop, ...s.shop },
      receipt: { ...DEFAULT_SETTINGS.receipt, ...s.receipt },
      printer: { ...DEFAULT_SETTINGS.printer, ...s.printer },
      extraction: { ...DEFAULT_SETTINGS.extraction, ...s.extraction },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(s: Settings): void {
  localStorage.setItem(KEY, JSON.stringify(s));
}
