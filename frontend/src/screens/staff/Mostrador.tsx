import { useLocale, tr } from '../../lib/i18n';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CustomerPanel } from '../../components/CustomerPanel';
import { CustomerRow } from '../../components/CustomerRow';
import { QrScanner } from '../../components/QrScanner';
import { api } from '../../data';
import type { CustomerSummary } from '../../domain/staff';
import { errMsg } from '../../lib/staff-format';

/** Mostrador del mesero/caja: buscar al cliente (código, nombre, teléfono o escaneando su QR), +1 sello o canjear premio. */
export function Mostrador() {
  useLocale();
  const [q, setQ] = useState('');
  const [list, setList] = useState<CustomerSummary[] | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  // Tras escanear (cámara o lector USB + Enter), si sale un solo cliente se abre su tarjeta directo.
  const autoPick = useRef(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => { input.current?.focus(); }, []);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setList(null); setErr(null); return; }
    let alive = true;
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const r = await api.staffSearch(term);
        if (!alive) return;
        setList(r); setErr(null);
        if (autoPick.current && r.length === 1) setSel(r[0].id);
        autoPick.current = false;
      }
      catch (e) { if (alive) setErr(errMsg(e)); }
      finally { if (alive) setLoading(false); }
    }, 300);
    return () => { alive = false; clearTimeout(t); };
  }, [q]);

  const onScan = useCallback((text: string) => {
    setScanning(false);
    autoPick.current = true;
    setSel(null);
    setQ(text);
  }, []);

  const updateRow = (c: CustomerSummary) => setList((l) => l?.map((x) => (x.id === c.id ? c : x)) ?? l);

  return (
    <div className={`sp-split ${sel ? 'sp-split--open' : ''}`}>
      <section className="sp-list">
        <h1 className="sp-title">{tr("Mostrador")}</h1>
        <div className="sp-searchrow">
          <label className="sp-search">
            <span className="sr-only">{tr("Buscar cliente")}</span>
            <input ref={input} value={q} onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { autoPick.current = true; if (list?.length === 1) setSel(list[0].id); } }}
              placeholder={tr("Código (C-1234), nombre o teléfono")} autoComplete="off" inputMode="search" />
          </label>
          <button type="button" className="btn btn--ghost sp-scanbtn" onClick={() => setScanning(true)}>{tr("Escanear QR")}</button>
        </div>
        {err && <p className="note note--error" role="alert">{tr(err)}</p>}
        {list === null ? (
          <p className="muted sp-small">{tr("Escanea el QR de la tarjeta o escribe al menos 2 letras. Para el código basta con los 4 números.")}</p>
        ) : list.length === 0 ? (
          <p className="muted">{loading ? tr("Buscando…") : tr("No se encontró a nadie con eso.")}</p>
        ) : (
          <div className="sp-rows">{list.map((c) => <CustomerRow key={c.id} c={c} active={c.id === sel} onSelect={() => setSel(c.id)} />)}</div>
        )}
      </section>
      <div className="sp-side">
        {sel ? <CustomerPanel key={sel} id={sel} onChanged={updateRow} onClose={() => setSel(null)} />
          : <div className="sp-empty"><p>{tr("Busca a un cliente para ver su tarjeta.")}</p></div>}
      </div>
      {scanning && <QrScanner onResult={onScan} onClose={() => setScanning(false)} />}
    </div>
  );
}
