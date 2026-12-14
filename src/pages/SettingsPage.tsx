import { useEffect, useState } from 'react';
import type { FieldKey } from '../extract/types';
import { FIELD_KEYS, FIELD_LABELS } from '../extract/types';
import { hasApiKey, isTauri, listPrinters, setApiKey } from '../platform/native';
import { buildReceipt } from '../receipt/layout';
import { printReceipt } from '../receipt/print';
import { formatRupiah } from '../extract/normalize';
import { columnsFor, type Settings } from '../settings';

interface Props {
  settings: Settings;
  onChange(s: Settings): void;
}

const SAMPLE_FIELDS = {
  bank: { value: 'BCA', confidence: 1, source: 'manual' as const },
  status: { value: 'BERHASIL', confidence: 1, source: 'manual' as const },
  datetime: { value: '14 Des 2026 10:22 WIB', confidence: 1, source: 'manual' as const },
  refNo: { value: 'TES1234567890', confidence: 1, source: 'manual' as const },
  receiverName: { value: 'CONTOH PENERIMA', confidence: 1, source: 'manual' as const },
  amount: { value: '100000', confidence: 1, source: 'manual' as const },
};

/** Shrink an uploaded logo so it fits the widest (80 mm / 576 dot) paper. */
async function readLogo(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 576 / bitmap.width);
  const c = document.createElement('canvas');
  c.width = Math.round(bitmap.width * scale);
  c.height = Math.round(bitmap.height * scale);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bitmap, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}

export function SettingsPage({ settings: s, onChange }: Props) {
  const [printers, setPrinters] = useState<string[]>([]);
  const [keySet, setKeySet] = useState(false);
  const [keyInput, setKeyInput] = useState('');
  const [message, setMessage] = useState('');
  const native = isTauri();

  useEffect(() => {
    listPrinters().then(setPrinters).catch((e) => setMessage(`Gagal membaca daftar printer: ${e}`));
    hasApiKey().then(setKeySet).catch(() => setKeySet(false));
  }, []);

  const shop = (patch: Partial<Settings['shop']>) => onChange({ ...s, shop: { ...s.shop, ...patch } });
  const receipt = (patch: Partial<Settings['receipt']>) => onChange({ ...s, receipt: { ...s.receipt, ...patch } });
  const printer = (patch: Partial<Settings['printer']>) => onChange({ ...s, printer: { ...s.printer, ...patch } });
  const extraction = (patch: Partial<Settings['extraction']>) => onChange({ ...s, extraction: { ...s.extraction, ...patch } });

  const toggleHidden = (k: FieldKey) =>
    receipt({ hiddenFields: s.receipt.hiddenFields.includes(k) ? s.receipt.hiddenFields.filter((x) => x !== k) : [...s.receipt.hiddenFields, k] });

  const testPrint = async () => {
    try {
      setMessage(await printReceipt(buildReceipt(SAMPLE_FIELDS, s), s));
    } catch (e) {
      setMessage(`Gagal mencetak: ${e}`);
    }
  };

  const saveKey = async (key: string | null) => {
    try {
      await setApiKey(key);
      setKeySet(!!key);
      setKeyInput('');
      setMessage(key ? 'API key disimpan di keychain.' : 'API key dihapus.');
    } catch (e) {
      setMessage(`Gagal menyimpan API key: ${e}`);
    }
  };

  return (
    <div className="settings">
      <section>
        <h2>Toko (header struk)</h2>
        <label>
          Nama toko
          <input value={s.shop.name} onChange={(e) => shop({ name: e.target.value })} />
        </label>
        <label>
          Alamat (satu baris per baris cetak)
          <textarea rows={3} value={s.shop.address} onChange={(e) => shop({ address: e.target.value })} />
        </label>
        <label>
          Telepon
          <input value={s.shop.phone} onChange={(e) => shop({ phone: e.target.value })} />
        </label>
        <label>
          Logo (opsional, hitam-putih paling bagus)
          <input type="file" accept="image/*" onChange={async (e) => e.target.files?.[0] && shop({ logo: await readLogo(e.target.files[0]) })} />
        </label>
        {s.shop.logo && (
          <div className="logo-row">
            <img src={s.shop.logo} alt="logo" />
            <button onClick={() => shop({ logo: null })}>Hapus logo</button>
          </div>
        )}
      </section>

      <section>
        <h2>Isi struk</h2>
        <label>
          Judul
          <input value={s.receipt.title} onChange={(e) => receipt({ title: e.target.value })} />
        </label>
        <label>
          Footer (satu baris per baris cetak)
          <textarea rows={4} value={s.receipt.footer} onChange={(e) => receipt({ footer: e.target.value })} />
        </label>
        <label>
          Biaya admin bawaan (Rp)
          <input
            className="num"
            inputMode="numeric"
            placeholder="0 = tidak dipakai"
            value={s.receipt.defaultFee ? formatRupiah(s.receipt.defaultFee).replace(/^Rp\s*/, '') : ''}
            onChange={(e) => receipt({ defaultFee: Number(e.target.value.replace(/\D/g, '')) || 0 })}
          />
          <small>Diisi otomatis jika bukti transfer tidak mencantumkan biaya admin. Total = nominal + biaya admin.</small>
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={s.receipt.defaultFeeReplaces}
            disabled={!s.receipt.defaultFee}
            onChange={(e) => receipt({ defaultFeeReplaces: e.target.checked })}
          />
          Ganti juga biaya admin yang tertulis di bukti
        </label>
        <label className="check">
          <input type="checkbox" checked={s.receipt.showPrintedAt} onChange={(e) => receipt({ showPrintedAt: e.target.checked })} />
          Tampilkan waktu cetak
        </label>
        <label className="check">
          <input type="checkbox" checked={s.receipt.maskAccounts} onChange={(e) => receipt({ maskAccounts: e.target.checked })} />
          Samarkan nomor rekening (******7890)
        </label>
        <fieldset>
          <legend>Kolom yang dicetak</legend>
          <div className="grid-checks">
            {FIELD_KEYS.map((k) => (
              <label key={k} className="check">
                <input type="checkbox" checked={!s.receipt.hiddenFields.includes(k)} onChange={() => toggleHidden(k)} />
                {FIELD_LABELS[k]}
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      <section>
        <h2>Printer</h2>
        <div className="radio-row">
          {([58, 80] as const).map((w) => (
            <label key={w} className="check">
              <input type="radio" checked={s.receipt.paperWidth === w} onChange={() => receipt({ paperWidth: w, columns: 0 })} />
              {w} mm
            </label>
          ))}
        </div>
        <label>
          Karakter per baris (0 = otomatis: {columnsFor({ ...s.receipt, columns: 0 })})
          <input type="number" min={0} max={64} value={s.receipt.columns} onChange={(e) => receipt({ columns: Number(e.target.value) || 0 })} />
        </label>
        <label>
          Baris kosong sebelum potong
          <input type="number" min={0} max={10} value={s.receipt.feedLines} onChange={(e) => receipt({ feedLines: Number(e.target.value) || 0 })} />
        </label>
        <label className="check">
          <input type="checkbox" checked={s.receipt.cut} onChange={(e) => receipt({ cut: e.target.checked })} />
          Potong kertas otomatis
        </label>
        <label>
          Koneksi
          <select value={s.printer.mode} onChange={(e) => printer({ mode: e.target.value as Settings['printer']['mode'] })}>
            <option value="system" disabled={!native}>
              Printer terpasang (USB/Bluetooth)
            </option>
            <option value="network" disabled={!native}>
              Printer jaringan (LAN/WiFi)
            </option>
            <option value="file">Simpan ke file .bin (uji coba)</option>
          </select>
        </label>
        {s.printer.mode === 'system' && (
          <label>
            Printer
            <select value={s.printer.name} onChange={(e) => printer({ name: e.target.value })}>
              <option value="">— pilih —</option>
              {printers.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
        )}
        {s.printer.mode === 'network' && (
          <div className="pair">
            <label>
              IP printer
              <input value={s.printer.host} onChange={(e) => printer({ host: e.target.value })} />
            </label>
            <label>
              Port
              <input type="number" value={s.printer.port} onChange={(e) => printer({ port: Number(e.target.value) || 9100 })} />
            </label>
          </div>
        )}
        <button onClick={testPrint}>Tes cetak</button>
      </section>

      <section>
        <h2>Pembacaan gambar</h2>
        <label>
          Mode
          <select value={s.extraction.mode} onChange={(e) => extraction({ mode: e.target.value as Settings['extraction']['mode'] })}>
            <option value="offline">Offline (OCR lokal, gratis)</option>
            <option value="auto" disabled={!keySet}>
              Otomatis (offline, AI jika ragu)
            </option>
            <option value="ai" disabled={!keySet}>
              Selalu AI
            </option>
          </select>
        </label>
        {native ? (
          <>
            <label>
              Model AI
              <input value={s.extraction.aiModel} onChange={(e) => extraction({ aiModel: e.target.value })} />
            </label>
            <label>
              Anthropic API key {keySet ? '(tersimpan)' : '(belum ada — mode AI tidak aktif)'}
              <input type="password" placeholder="sk-ant-..." value={keyInput} onChange={(e) => setKeyInput(e.target.value)} />
            </label>
            <div className="pair">
              <button disabled={!keyInput.trim()} onClick={() => saveKey(keyInput.trim())}>
                Simpan key
              </button>
              {keySet && <button onClick={() => saveKey(null)}>Hapus key</button>}
            </div>
          </>
        ) : (
          <p className="muted">Mode AI hanya tersedia di aplikasi desktop.</p>
        )}
      </section>
      {message && <div className="alert">{message}</div>}
    </div>
  );
}
