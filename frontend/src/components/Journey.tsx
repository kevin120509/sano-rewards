import { useLocale, tr, dateLocale } from '../lib/i18n';
import { useEffect, useRef } from 'react';
import { BRAND } from '../config/brand';
import { Link } from 'react-router-dom';

/** Taza de café (sello lleno). */
export function Cup({ size = 34, steam = true }: { size?: number; steam?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      {steam && (
        <g fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
          <path d="M19 6c-2 2.5 2 4.5 0 7.5" /><path d="M26 6c-2 2.5 2 4.5 0 7.5" />
        </g>
      )}
      <path fill="currentColor" d="M8 18h28v9a12 12 0 0 1-12 12h-4A12 12 0 0 1 8 27z" />
      <path fill="none" stroke="currentColor" strokeWidth="3.2" d="M36 21h2.5a5 5 0 0 1 0 10H35" />
      <rect x="6" y="41" width="32" height="3.2" rx="1.6" fill="currentColor" />
    </svg>
  );
}

export function CalendarIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" />
    </svg>
  );
}

export function CodeIcon({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" />
      <path d="M8 9v6M11 9v6M14 9v6M17 9v6" />
    </svg>
  );
}

/** Logo nuevo de la dueña (PDF "NUEVO LOGO CAFÉ"): @sanobistro + hojas. */
export function SanoLogo({ height = 30 }: { height?: number }) {
  useLocale();
  return <Link to="/" className="sano-logo-link" aria-label={tr("Inicio de Sano Bistro")}><img className="sano-logo" src="/logo-sanobistro.svg" alt={BRAND.handle} height={height} style={{ height }} /></Link>;
}

function BenefitStamp({ kind }: { kind: 'bakery' | 'coldfoam' }) {
  return kind === 'bakery' ? <svg width="34" height="34" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" data-stamp-icon="muffin"><path d="M5.7 25.2C1.2 20.5 5.2 12.7 10.2 9.5c3.5-2.2 7.9-1.6 10.6-4.4 4-3.8 11.4-3.4 14.3.9 2 2.7 4.9 1.8 7.5 5.2 3.2 4 4.5 7.3 4 11.3-.7 4.5-12.3 7.4-22.5 7.3-8.9-.1-14.6-1.5-18.4-4.6Z"/><path d="M9.7 27.7 14.3 42c2.2 3.1 17.5 3.2 22 1.1l5-15.7M15.2 30.2l3.3 12.8M21.7 30.6l1.2 13.7M29.4 30.4l-.3 14M36 29.6l-2.4 13.8"/><path d="M13 11.2c.6-1.5 3.9-2.1 4.7-.3 1 2.1-2.2 3.1-3.6 2.5-.6-.4-1.4-1.3-1.1-2.2ZM24 14.6c.9-1.9 3.7-2 5.1-.6 1.5 1.8-.6 4.1-2.5 4-1.8-.1-3.3-1.7-2.6-3.4ZM9.9 20.8c1.1-1.7 4.8-1.7 5.5.2.6 2.2-2 3.7-4.1 2.8-1.1-.5-2-1.8-1.4-3ZM34 23c1.3-1.1 3.2-1 3.7.5.3 1.2.8 1.8 2.1 2.3"/></svg> : <svg width="34" height="34" viewBox="0 0 48 48" fill="currentColor" aria-hidden="true"><path d="M12 17h24l-3 24H15z"/><path d="M11 10c3-8 10-4 13-4s10-4 13 4v5H11z"/><path d="M14 19h20M16 23h16" stroke="#fff9ee" strokeWidth="2" strokeLinecap="round"/></svg>;
}
interface JourneyProps {
  milestoneBenefits?: {bakery:boolean;coldfoam:boolean};
  stamps: number;
  goal: number;
  complete: boolean;
  /** Fechas de cada sello (para el título del círculo). */
  dates?: string[];
  /** Sellos recién llegados (1-based) para animarlos. */
  fresh?: number[];
  title?: string;
  subtitle?: string;
}

/**
 * Tarjeta café del recorrido: 7 sellos + la bebida gratis en el lugar 8.
 * Igual a la captura de la dueña. El 8 se pinta verde con "GRATIS"; brilla cuando la bebida está lista.
 */
export function JourneyCard({ stamps, goal, complete, dates = [], fresh = [], title, subtitle, milestoneBenefits }: JourneyProps) {
  useLocale();
  const slots = Array.from({ length: goal + 1 }, (_, i) => i + 1);
  return (
    <section className={`jcard ${complete ? 'jcard--complete' : ''}`} aria-label={tr("Llevas {0} de {1} sellos",stamps,goal)}>
      <h2 className="jcard__title">{title ?? (tr("Mis visitas"))}</h2>
      <p className="jcard__sub">{subtitle ?? tr("{0} compras desde $65. Canjea una bebida de hasta $98 en tu {1}.ª visita.",goal,goal + 1)}</p>
      <ol className="jcard__grid">
        {slots.map((n) => {
          const gift = n === goal + 1;
          const filled = !gift && n <= stamps;
          const isFresh = fresh.includes(n);
          const date = dates[n - 1];
          const milestone=filled ? (n===1&&milestoneBenefits?.bakery ? 'bakery' : n===4&&milestoneBenefits?.coldfoam ? 'coldfoam' : null) : null;
          return (
            <li key={n} className={`jslot ${filled ? 'jslot--on' : ''} ${gift ? 'jslot--gift' : ''} ${gift && complete ? 'jslot--ready' : ''} ${isFresh ? 'jslot--fresh' : ''}`}
                aria-label={milestone ? (milestone==="bakery"?tr("Panadería gratis obtenida en el sello 1"):tr("Cold foam gratis obtenido en el sello 4")) : undefined} title={date ? new Date(date).toLocaleString(dateLocale(), { timeZone: 'America/Merida', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : undefined}>
              {gift ? (<><span className="jslot__cup"><Cup size={34} /></span><span className="jslot__free">{tr("GRATIS")}</span></>)
                : (<><span className="jslot__cup">{milestone ? <BenefitStamp kind={milestone}/> : <Cup size={34}/>}</span><span className="jslot__n">{n}</span><span className="jslot__num">{n}</span></>)}
            </li>
          );
        })}
      </ol>
      <p className="jcard__fine">{tr("Vigencia: 30 días · 1 visita por día")}</p>
    </section>
  );
}

/** Tarjeta de muestra que se va sellando sola (bienvenida y QR). */
export function JourneyPreview({ goal = 7 }: { goal?: number }) {
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (reduce || !ref.current) return;
    let n = 0;
    const el = ref.current;
    const id = window.setInterval(() => {
      n = n >= goal + 2 ? 0 : n + 1;
      el.dataset.n = String(n);
      el.querySelectorAll<HTMLElement>('.jslot').forEach((s, i) => {
        const gift = i === goal;
        s.classList.toggle('jslot--on', !gift && i < n);
        s.classList.toggle('jslot--ready', gift && n >= goal);
      });
    }, 650);
    return () => window.clearInterval(id);
  }, [goal, reduce]);
  return <div ref={ref} className="jpreview"><JourneyCard stamps={reduce ? goal : 0} goal={goal} complete={!!reduce} /></div>;
}
