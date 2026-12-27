import { useEffect, useRef, useState } from 'react';
import { Cup } from './Journey';

type ArtKind = 'cup' | 'bakery' | 'coldfoam' | 'frappe' | 'dessert';
interface ProductSlide { name: string; tag: string; art: ArtKind; hue: 'a' | 'b' | 'c' | 'd' | 'e' }

/**
 * PROTOTIPO: lista fija de productos con arte SVG de relleno.
 * En producción vendría de la BD (fotos del menú que suba la dueña) — cada slide con image_url.
 */
const PRODUCTS: ProductSlide[] = [
  { name: 'Café de olla', tag: 'Bebidas calientes', art: 'cup', hue: 'a' },
  { name: 'Concha de vainilla', tag: 'Panadería', art: 'bakery', hue: 'b' },
  { name: 'Cold foam', tag: 'Bebidas frías', art: 'coldfoam', hue: 'c' },
  { name: 'Frappe de temporada', tag: 'Especialidades', art: 'frappe', hue: 'd' },
  { name: 'Rebanada de pastel', tag: 'Postres', art: 'dessert', hue: 'e' },
];

const AUTOPLAY_MS = 3600;
const RESUME_MS = 5000;

function Art({ kind }: { kind: ArtKind }) {
  switch (kind) {
    case 'bakery':
      return <svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="17" fill="rgba(255,255,255,.92)" /><g fill="#B9742F"><circle cx="17" cy="19" r="2.6" /><circle cx="28" cy="16" r="2.2" /><circle cx="30" cy="27" r="2.7" /><circle cx="20" cy="30" r="2.3" /><circle cx="24" cy="23" r="1.8" /></g></svg>;
    case 'coldfoam':
      return <svg viewBox="0 0 48 48"><path d="M13 14h22l-2.5 28a3 3 0 0 1-3 2.7H18.5a3 3 0 0 1-3-2.7z" fill="rgba(255,255,255,.9)" /><path d="M13 14h22l-.9 9H13.9z" fill="#5E7A42" /><ellipse cx="24" cy="13" rx="12" ry="4" fill="#fff" /></svg>;
    case 'frappe':
      return <svg viewBox="0 0 48 48" fill="none" stroke="rgba(255,255,255,.95)" strokeWidth="3" strokeLinecap="round"><path d="M14 20h20l-3 20H17z" /><path d="M18 20l6-10 6 10" /><circle cx="24" cy="30" r="3.5" /></svg>;
    case 'dessert':
      return <svg viewBox="0 0 48 48" fill="none" stroke="rgba(255,255,255,.95)" strokeWidth="2.6"><path d="M10 34a14 14 0 0 1 28 0z" fill="rgba(255,255,255,.2)" /><path d="M8 38h32M24 12v4M15 17l2 3M33 17l-2 3" /></svg>;
    default:
      return <Cup size={88} />;
  }
}

/**
 * Carrusel de productos con avance automático (scroll-snap, sin librerías).
 * Se pausa al pasar el mouse, al tocarlo o al enfocarlo; también si el usuario
 * prefiere menos movimiento o la pestaña está oculta. Puntos y flechas siguen
 * disponibles pero no son necesarios.
 */
export function ProductCarousel({ label = 'Productos del café' }: { label?: string }) {
  const track = useRef<HTMLDivElement>(null);
  const resume = useRef<number>(0);
  const [paused, setPaused] = useState(false);
  const [active, setActive] = useState(0);

  const step = () => {
    const s = track.current?.children[0] as HTMLElement | undefined;
    return s ? s.offsetWidth + 11 : 200;
  };
  const go = (i: number) => track.current?.children[i]?.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' });
  const move = (dir: 1 | -1) => track.current?.scrollBy({ left: dir * step(), behavior: 'smooth' });
  const onScroll = () => {
    const t = track.current;
    if (t) setActive(Math.min(Math.round(t.scrollLeft / step()), PRODUCTS.length - 1));
  };

  // Avance automático: al llegar al final vuelve al primero.
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (paused || reduce) return;
    const id = window.setInterval(() => {
      const t = track.current;
      if (!t || document.hidden) return;
      const end = t.scrollWidth - t.clientWidth - 4;
      if (t.scrollLeft >= end) t.scrollTo({ left: 0, behavior: 'smooth' });
      else t.scrollBy({ left: step(), behavior: 'smooth' });
    }, AUTOPLAY_MS);
    return () => window.clearInterval(id);
  }, [paused]);

  // Al tocar/deslizar: pausa y retoma sola a los RESUME_MS.
  const hold = () => { window.clearTimeout(resume.current); setPaused(true); };
  const release = () => { window.clearTimeout(resume.current); resume.current = window.setTimeout(() => setPaused(false), RESUME_MS); };
  useEffect(() => () => window.clearTimeout(resume.current), []);

  return (
    <div className="car" role="group" aria-label={label}
         onPointerEnter={hold} onPointerLeave={release}
         onTouchStart={hold} onTouchEnd={release}
         onFocus={hold} onBlur={release}>
      <div className="car__track" ref={track} onScroll={onScroll}>
        {PRODUCTS.map((p) => (
          <figure key={p.name} className="car__slide">
            <div className={`car__img car__img--${p.hue}`} aria-hidden="true"><Art kind={p.art} /></div>
            <figcaption className="car__cap"><b>{p.name}</b><span>{p.tag}</span></figcaption>
          </figure>
        ))}
      </div>
      <button type="button" className="car__nav car__prev" aria-label="Anterior" onClick={() => move(-1)}>‹</button>
      <button type="button" className="car__nav car__next" aria-label="Siguiente" onClick={() => move(1)}>›</button>
      <div className="car__dots">
        {PRODUCTS.map((p, i) => (
          <button key={p.name} type="button" className={`car__dot${i === active ? ' on' : ''}`} aria-label={`Ir a ${p.name}`} onClick={() => go(i)} />
        ))}
      </div>
    </div>
  );
}
