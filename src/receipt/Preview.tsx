import type { ReceiptDoc } from './layout';

/** Thermal-paper style preview; one character cell == one printed column. */
export function Preview({ doc }: { doc: ReceiptDoc }) {
  return (
    <div className="paper" style={{ width: `calc(${doc.columns}ch + 24px)` }}>
      {doc.lines.map((l, i) =>
        l.kind === 'image' ? (
          <div key={i} className="paper-logo">
            <img src={l.dataUrl} alt="logo" />
          </div>
        ) : (
          <div key={i} className={`paper-line${l.bold ? ' bold' : ''}${l.double ? ' double' : ''}`}>
            {l.text || ' '}
          </div>
        ),
      )}
      {doc.cut && <div className="paper-cut" />}
    </div>
  );
}
