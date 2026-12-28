import { useLocale, tr } from '../lib/i18n';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { formatDate, formatLongDate, formatMonth, formatTime } from '../domain/card';
import { useApp } from '../lib/app-context';

export function History() {
  useLocale();
  const { card, refresh } = useApp();
  useEffect(() => { void refresh(); }, [refresh]);
  if (!card) return null;
  return (
    <div className="screen">
      <h1 className="h2">{tr("Historial")}</h1>
      <section className="tile">
        <h3>{tr("Premios")}</h3>
        {card.rewards_ready.length === 0
          ? <p className="muted">{tr("Aún no tienes premios listos. ¡Vas bien!")}</p>
          : <ul className="list">{card.rewards_ready.map((r) => (
              <li key={r.card_id}><b>{r.discount_name ?? tr("Premio de cortesía")}</b><br /><small>{tr("Listo desde el")+" "}{formatDate(r.completed_at)}{r.description && r.description !== r.discount_name ? ` · ${r.description}` : ''}</small></li>
            ))}</ul>}
      </section>
      <section className="tile">
        <h3>{tr("Tus visitas")}</h3>
        {card.recent_visits.length === 0
          ? <p className="muted">{tr("Todavía no registramos visitas.")}</p>
          : Object.entries(card.recent_visits.reduce<Record<string, string[]>>((acc, v) => { (acc[formatMonth(v)] ??= []).push(v); return acc; }, {})).map(([mes, vs]) => (
              <div key={mes} className="vmonth">
                <h4 className="vmonth__title">{mes}</h4>
                <ol className="vlist">{vs.map((v) => (
                  <li key={v}><span className="vlist__day">{formatLongDate(v)}</span><span className="vlist__time">{formatTime(v)}</span></li>
                ))}</ol>
              </div>
            ))}
        <p className="muted small">{tr("Cada visita registra la fecha y hora en que nuestro equipo procesa tu consumo con tu código personal.")}</p>
      </section>
      <Link to="/cuenta" className="btn btn--ghost btn--block">{tr("Volver a mi cuenta")}</Link>
    </div>
  );
}
