import { useState } from 'react';
import type { HistoryEntry } from './db/history';
import { History } from './pages/History';
import { Scan } from './pages/Scan';
import { SettingsPage } from './pages/SettingsPage';
import { loadSettings, saveSettings, type Settings } from './settings';

type Tab = 'scan' | 'history' | 'settings';

const PRINTER_LABEL: Record<Settings['printer']['mode'], string> = { system: 'printer USB', network: 'printer LAN', file: 'simpan file' };
const MODE_LABEL: Record<Settings['extraction']['mode'], string> = { offline: 'OCR offline', auto: 'OCR + AI', ai: 'AI' };

export function App() {
  const [tab, setTab] = useState<Tab>('scan');
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [entry, setEntry] = useState<HistoryEntry | null>(null);

  const updateSettings = (s: Settings) => {
    setSettings(s);
    saveSettings(s);
  };

  return (
    <div className="app">
      <header className="bar">
        <span className="brand">Struk Transfer</span>
        <nav>
          {(
            [
              ['scan', 'Proses'],
              ['history', 'Riwayat'],
              ['settings', 'Pengaturan'],
            ] as const
          ).map(([id, label]) => (
            <button key={id} className={tab === id ? 'active' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </nav>
        <span className="bar-status">
          {settings.shop.name} · {settings.receipt.paperWidth} mm · {PRINTER_LABEL[settings.printer.mode]} · {MODE_LABEL[settings.extraction.mode]}
        </span>
      </header>
      <main>
        {tab === 'scan' && <Scan settings={settings} entry={entry} onEntryChange={setEntry} />}
        {tab === 'history' && (
          <History
            onOpen={(e) => {
              setEntry(e);
              setTab('scan');
            }}
          />
        )}
        {tab === 'settings' && <SettingsPage settings={settings} onChange={updateSettings} />}
      </main>
    </div>
  );
}
