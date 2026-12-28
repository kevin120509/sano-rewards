import { PasswordSetupModal } from './PasswordSetupModal';
import { LanguageSwitch } from './LanguageSwitch';
import { useLocale, tr, localizedError } from '../lib/i18n';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { BRAND } from '../config/brand';
import { useApp } from '../lib/app-context';
import { IconCard, IconUser } from './Icons';
import { CodeIcon } from './Journey';
import { CodeSheet } from '../screens/CardScreen';



/**
 * Cascarón de las pantallas con tarjeta.
 * Teléfono/tablet: barra superior compacta + pestañas abajo. Compu: barra superior con navegación.
 */
export function AppShell() {
  useLocale();
  const { card, session, refresh, setPreviewGroup } = useApp();
  const [showCode, setShowCode] = useState(false);
  // Dentro de la app manda la tarjeta del cliente, no el QR que se vio antes.
  useEffect(() => setPreviewGroup(null), [setPreviewGroup]);
  return (
    <div className="shell">
      {session && <PasswordSetupModal key={session.userId} session={session} refresh={refresh}/>}
      <header className="appbar">
        <div className="appbar__inner">
          <BrandMark small />
          <nav className="appbar__nav" aria-label={tr("Navegación principal")}>
            <NavLink to="/tarjeta" className="appbar__link"><IconCard /><span>{tr("Tarjeta")}</span></NavLink>
            <button type="button" className="appbar__link" onClick={() => setShowCode(true)} aria-haspopup="dialog"><CodeIcon /><span>{tr("Mi QR")}</span></button>
            <NavLink to="/cuenta" className="appbar__link"><IconUser /><span>{tr("Cuenta")}</span></NavLink>
          </nav>
          <LanguageSwitch/>
        </div>
      </header>
      <main className="shell__main"><Outlet /></main>
      {showCode && card && <CodeSheet card={card} onClose={() => setShowCode(false)} />}
      <nav className="tabbar" aria-label={tr("Navegación")}>
        <NavLink to="/tarjeta" className="tab"><IconCard /><span>{tr("Tarjeta")}</span></NavLink>
            <button type="button" className="tab" onClick={() => setShowCode(true)} aria-haspopup="dialog"><CodeIcon /><span>{tr("Mi QR")}</span></button>
            <NavLink to="/cuenta" className="tab"><IconUser /><span>{tr("Cuenta")}</span></NavLink>
      </nav>
    </div>
  );
}

/**
 * Pantallas sin sesión (bienvenida, QR, login, datos).
 * En compu se parte en dos: contenido a la izquierda y vitrina (tarjeta de muestra) a la derecha.
 */
export function Page({ children, back, showcase }: { children: React.ReactNode; back?: React.ReactNode; showcase?: React.ReactNode }) {
  return (
    <div className={`page ${showcase ? 'page--split' : ''}`}>
      <div className="page__main">
        <div className="page__tools">{back}<LanguageSwitch/></div>
        {children}
      </div>
      {showcase && <aside className="page__showcase" aria-hidden="true">{showcase}</aside>}
    </div>
  );
}

export function BrandMark({ small = false }: { small?: boolean }) {
  useLocale();
  return (
    <Link to="/" aria-label={tr("Inicio de Sano Bistro")} className={small ? 'brand brand--small' : 'brand'}>
      <img className="brand__img" src="/logo-hojas.svg" alt="" aria-hidden="true" style={{ height: small ? 26 : 32 }} />
      <img className="brand__img" src="/logo-sanobistro.svg" alt={BRAND.businessName} style={{ height: small ? 18 : 22 }} />
    </Link>
  );
}

export function ErrorNote({ message }: { message: string | null }) {
  useLocale();
  if (!message) return null;
  return <p className="note note--error" role="alert">{localizedError(message)}</p>;
}
