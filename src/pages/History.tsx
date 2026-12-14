import { useEffect, useState } from 'react';
import { deleteEntry, listEntries, type HistoryEntry } from '../db/history';
import { formatRupiah } from '../extract/normalize';

interface Props {
  onOpen(e: HistoryEntry): void;
}

const fmt = (t: number) => new Date(t).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });

export function History({ onOpen }: Props) {
  const [query, setQuery] = useState('');
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const reload = () => listEntries(query).then(setEntries);
  useEffect(() => {
    void reload();
  }, [query]);

  const remove = async (e: HistoryEntry) => {
    if (!window.confirm('Hapus riwayat ini?')) return;
    await deleteEntry(e.id);
    await reload();
  };

  return (
    <div className="history">
      <input id="history-search" className="search" placeholder="Cari no. ref, nama, bank, nominal…" value={query} onChange={(e) => setQuery(e.target.value)} />
      {entries.length === 0 ? (
        <div className="empty">
          <h2>{query ? 'Tidak ada yang cocok' : 'Belum ada riwayat'}</h2>
          <p>{query ? 'Coba nomor referensi, nama, bank, atau nominal lain.' : 'Setiap bukti transfer yang diproses tersimpan di sini bersama gambarnya, siap dicetak ulang.'}</p>
        </div>
      ) : (
      <table>
        <thead>
          <tr>
            <th>Diproses</th>
            <th>Bank</th>
            <th>Penerima</th>
            <th>Nominal</th>
            <th>No. Ref</th>
            <th>Dicetak</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => (
            <tr key={e.id}>
              <td>{fmt(e.createdAt)}</td>
              <td>{e.fields.bank?.value ?? e.bankName ?? '-'}</td>
              <td>{e.fields.receiverName?.value ?? '-'}</td>
              <td>{e.fields.amount ? formatRupiah(Number(e.fields.amount.value)) : '-'}</td>
              <td>{e.fields.refNo?.value ?? '-'}</td>
              <td>{e.printedAt ? `${e.printCount}× · ${fmt(e.printedAt)}` : 'belum'}</td>
              <td className="row-actions">
                <button onClick={() => onOpen(e)}>Buka</button>
                <button onClick={() => remove(e)}>Hapus</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      )}
    </div>
  );
}
