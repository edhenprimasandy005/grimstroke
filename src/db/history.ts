import type { ExtractResult, ReceiptFields } from '../extract/types';

/**
 * Every processed receipt is kept with its original image, so a printed receipt
 * can always be traced back to the proof it came from. Stored in IndexedDB,
 * which Tauri persists in the app's data directory.
 */
export interface HistoryEntry {
  id: string;
  createdAt: number;
  printedAt: number | null;
  printCount: number;
  bankName: string | null;
  engine: ExtractResult['engine'];
  fields: ReceiptFields;
  rawText: string;
  image: Blob;
}

const DB = 'struk';
const STORE = 'history';

let dbp: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  dbp ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      const s = req.result.createObjectStore(STORE, { keyPath: 'id' });
      s.createIndex('createdAt', 'createdAt');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return db().then(
    (d) =>
      new Promise<T>((resolve, reject) => {
        const req = fn(d.transaction(STORE, mode).objectStore(STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      }),
  );
}

export const putEntry = (e: HistoryEntry) => run('readwrite', (s) => s.put(e)).then(() => e);
export const getEntry = (id: string) => run<HistoryEntry | undefined>('readonly', (s) => s.get(id));
export const deleteEntry = (id: string) => run('readwrite', (s) => s.delete(id)).then(() => undefined);

/** Newest first, optionally filtered by ref no, name, bank or amount. */
export async function listEntries(query = ''): Promise<HistoryEntry[]> {
  const all = await run<HistoryEntry[]>('readonly', (s) => s.getAll());
  const q = query.trim().toLowerCase();
  return all
    .filter((e) => !q || Object.values(e.fields).some((f) => f?.value.toLowerCase().includes(q)) || e.bankName?.toLowerCase().includes(q))
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function newEntry(result: ExtractResult, image: Blob): HistoryEntry {
  return {
    id: crypto.randomUUID(),
    createdAt: Date.now(),
    printedAt: null,
    printCount: 0,
    bankName: result.bankName,
    engine: result.engine,
    fields: result.fields,
    rawText: result.rawText,
    image,
  };
}
