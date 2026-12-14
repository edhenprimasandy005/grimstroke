import { useCallback, useEffect, useMemo, useState } from 'react';
import { putEntry, newEntry, type HistoryEntry } from '../db/history';
import { getExtractor } from '../extract';
import { applyDefaultFee } from '../extract/defaults';
import { formatRupiah } from '../extract/normalize';
import { normalizeValue } from '../extract/parse';
import type { FieldKey, ReceiptFields } from '../extract/types';
import { FIELD_KEYS, FIELD_LABELS, LOW_CONFIDENCE, MONEY_FIELDS } from '../extract/types';
import { buildReceipt } from '../receipt/layout';
import { Preview } from '../receipt/Preview';
import { printReceipt } from '../receipt/print';
import type { Settings } from '../settings';

interface Props {
  settings: Settings;
  /** opened from History for reprinting */
  entry: HistoryEntry | null;
  onEntryChange(e: HistoryEntry | null): void;
}

type Status = { kind: 'idle' } | { kind: 'busy'; stage: string; progress: number } | { kind: 'error'; message: string };

export function Scan({ settings, entry, onEntryChange }: Props) {
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [warnings, setWarnings] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const [showRaw, setShowRaw] = useState(false);
  // Create and revoke the object URL in the same effect so it survives remounts.
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!entry) return setImageUrl(null);
    const url = URL.createObjectURL(entry.image);
    setImageUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [entry?.image]);

  const process = useCallback(
    async (file: Blob) => {
      if (!file.type.startsWith('image/')) {
        setStatus({ kind: 'error', message: 'File harus berupa gambar (PNG/JPG).' });
        return;
      }
      setMessage('');
      setWarnings([]);
      setStatus({ kind: 'busy', stage: 'Memulai', progress: 0 });
      try {
        const extractor = await getExtractor(settings);
        const result = await extractor.extract(file, (stage, progress) => setStatus({ kind: 'busy', stage, progress }));
        const fields = applyDefaultFee(result.fields, settings.receipt);
        const e = await putEntry(newEntry({ ...result, fields }, file));
        setWarnings(result.warnings);
        onEntryChange(e);
        setStatus({ kind: 'idle' });
      } catch (err) {
        setStatus({ kind: 'error', message: `Gagal membaca gambar: ${String(err)}` });
      }
    },
    [settings, onEntryChange],
  );

  // Ctrl/Cmd+V a screenshot straight from WhatsApp / the clipboard.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = Array.from(e.clipboardData?.files ?? []).find((f) => f.type.startsWith('image/'));
      if (file) process(file);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [process]);

  const fields = entry?.fields ?? {};
  const doc = useMemo(() => buildReceipt(fields, settings), [fields, settings]);

  const setField = (key: FieldKey, value: string) => {
    if (!entry) return;
    const prev = entry.fields[key];
    const next: ReceiptFields = { ...entry.fields };
    if (!value.trim()) delete next[key];
    else
      next[key] = {
        value,
        confidence: 1,
        source: 'manual',
        edited: true,
        original: prev?.edited ? prev.original : prev?.value,
      };
    const e = { ...entry, fields: next };
    onEntryChange(e);
    void putEntry(e);
  };

  const normalizeField = (key: FieldKey) => {
    const f = entry?.fields[key];
    if (!f) return;
    const v = normalizeValue(key, f.value);
    if (v && v !== f.value) setField(key, v);
  };

  const print = async () => {
    if (!entry) return;
    setMessage('');
    try {
      const msg = await printReceipt(buildReceipt(entry.fields, settings), settings);
      const e = { ...entry, printedAt: Date.now(), printCount: entry.printCount + 1 };
      onEntryChange(e);
      await putEntry(e);
      setMessage(msg);
    } catch (err) {
      setMessage(`Gagal mencetak: ${String(err)}`);
    }
  };

  const busy = status.kind === 'busy';
  const amount = fields.amount && Number.isFinite(Number(fields.amount.value)) ? formatRupiah(Number(fields.amount.value)) : null;
  const route = [fields.bank?.value, fields.receiverBank?.value].filter(Boolean).join(' → ');
  const meta = [route, fields.receiverName?.value, fields.datetime?.value].filter(Boolean).join(' · ');

  return (
    <div className="desk">
      <section className="col proof" aria-label="Bukti transfer">
        <DropZone disabled={busy} compact={!!entry || busy} onFile={process} />
        {status.kind === 'busy' && (
          <div className="progress" role="status">
            <span>{status.stage}…</span>
            <progress value={status.progress} max={1} />
          </div>
        )}
        {status.kind === 'error' && <p className="note error">{status.message}</p>}
        {imageUrl && <img className="proof-image" src={imageUrl} alt="Bukti transfer yang diunggah" />}
      </section>

      <section className="col review" aria-label="Periksa data">
        {!entry ? (
          <div className="empty">
            <h2>Belum ada bukti transfer</h2>
            <p>
              Tempel screenshot dari WhatsApp dengan Ctrl+V, seret file ke kolom kiri, atau pilih gambar. Data dibaca
              otomatis, lalu Anda periksa sebelum mencetak.
            </p>
          </div>
        ) : (
          <>
            <header className="figure">
              <span className="figure-label">Nominal</span>
              <strong className={`figure-amount${amount ? '' : ' missing'}`}>{amount ?? 'belum terbaca'}</strong>
              {meta && <span className="figure-meta">{meta}</span>}
            </header>
            {warnings.length > 0 && (
              <ul className="note warn">
                {warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            )}
            <div className="ledger">
              {FIELD_KEYS.map((key) => {
                const f = fields[key];
                const low = f && f.confidence < LOW_CONFIDENCE && !f.edited;
                const money = MONEY_FIELDS.includes(key);
                return (
                  <label key={key} className={`row${low ? ' low' : ''}${f?.edited ? ' edited' : ''}`} htmlFor={`f-${key}`}>
                    <span className="row-label">{FIELD_LABELS[key]}</span>
                    <input
                      id={`f-${key}`}
                      className={money ? 'num' : undefined}
                      value={f?.value ?? ''}
                      placeholder="—"
                      inputMode={money ? 'numeric' : undefined}
                      onChange={(e) => setField(key, e.target.value)}
                      onBlur={() => normalizeField(key)}
                    />
                    <span className="row-flag">
                      {low ? 'cek' : f?.edited ? <span title={`Asli: ${f.original ?? '(kosong)'}`}>diubah</span> : f?.source === 'default' ? <span title="Biaya admin bawaan dari Pengaturan">bawaan</span> : money && f && Number.isFinite(Number(f.value)) ? formatRupiah(Number(f.value)) : ''}
                    </span>
                  </label>
                );
              })}
            </div>
            {entry.rawText && (
              <details open={showRaw} onToggle={(e) => setShowRaw((e.target as HTMLDetailsElement).open)}>
                <summary>Teks hasil OCR</summary>
                <pre className="raw">{entry.rawText}</pre>
              </details>
            )}
          </>
        )}
      </section>

      <section className="col counter" aria-label="Pratinjau struk">
        <Preview doc={doc} />
        <div className="actions">
          <button className="print" disabled={!entry || busy} onClick={print}>
            Cetak struk
          </button>
          {entry && (
            <button className="ghost" onClick={() => onEntryChange(null)} disabled={busy}>
              Bukti baru
            </button>
          )}
        </div>
        {message && <p className="counter-note">{message}</p>}
        {entry?.printCount ? <p className="counter-note muted">Sudah dicetak {entry.printCount}×</p> : null}
      </section>
    </div>
  );
}

function DropZone({ onFile, disabled, compact }: { onFile(f: File): void; disabled: boolean; compact: boolean }) {
  const [over, setOver] = useState(false);
  return (
    <label
      className={`drop${compact ? ' compact' : ''}${over ? ' over' : ''}${disabled ? ' disabled' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = e.dataTransfer.files[0];
        if (f && !disabled) onFile(f);
      }}
    >
      <input
        id="proof-file"
        type="file"
        accept="image/*"
        hidden
        disabled={disabled}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = '';
        }}
      />
      <strong>{compact ? 'Ganti gambar' : 'Tempel bukti transfer'}</strong>
      {!compact && <span>Ctrl+V, seret ke sini, atau klik untuk memilih file</span>}
    </label>
  );
}
