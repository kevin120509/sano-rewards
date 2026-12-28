import { PasswordSetupModal } from './PasswordSetupModal';
import { LanguageSwitch } from './LanguageSwitch';
import { useLocale, tr } from '../lib/i18n';
import { ConfirmLogout } from './ConfirmLogout';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../data';
import { isAdminRole } from '../domain/staff';
import { useApp } from '../lib/app-context';
import { BrandMark } from './Layout';

const ROLE_NAMES: Record<string, string> = { superadmin: 'CODIA', owner: 'Administración', manager: 'Encargado', cashier: 'Caja' };

const svg = (d: ReactNode) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
const ICONS = {
  resumen: svg(<><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></>),
  clientes: svg(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5" /><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.8.7 3 2.5 3.5 5.2" /></>),
  grupos: svg(<><path d="M4 7h16M4 12h16M4 17h10" /></>),
  programa: svg(<><path d="M20 12v8H4v-8M2 8h20v4H2zM12 8v12M12 8C9.5 8 8 5 10 4.5S12 8 12 8zm0 0c2.5 0 4-3 2-3.5S12 8 12 8z" /></>),
  mostrador: svg(<><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></>),
} as const;

interface NavItem { to: string; label: string; icon: ReactNode; end?: boolean }

/** Cascarón del personal: Administración (dueña) y Mostrador (mesero/caja). Mismo enlace, el rol lo decide la BD.
 *  Compu/tablet horizontal: menú vertical a la izquierda. Teléfono: barra de pestañas abajo. */
export function StaffShell() {
  useLocale();
  const { role, session, setPreviewGroup, refresh } = useApp();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const reduce = useReducedMotion();
  const drawer = useRef<HTMLDialogElement>(null);
  const [drawerOpen,setDrawerOpen] = useState(false);
  const closeDrawer = () => { drawer.current?.close(); setDrawerOpen(false); };
  const openDrawer = () => { drawer.current?.showModal(); setDrawerOpen(true); };
  useEffect(() => { drawer.current?.close(); setDrawerOpen(false); }, [pathname]);
  useEffect(() => { const query=window.matchMedia('(min-width: 900px)'); const close=()=>{ if(query.matches){drawer.current?.close();setDrawerOpen(false);} };query.addEventListener('change',close);return()=>query.removeEventListener('change',close); }, []);
  useEffect(() => setPreviewGroup(null), [setPreviewGroup]);
  const admin = isAdminRole(role);
  const links: NavItem[] = admin
    ? [
        { to: '/admin', label: tr("Resumen"), icon: ICONS.resumen, end: true },
        { to: '/admin/clientes', label: tr("Clientes"), icon: ICONS.clientes },
        { to: '/admin/grupos', label: tr("Grupos"), icon: ICONS.grupos },
        { to: '/admin/programa', label: tr("Programa"), icon: ICONS.programa },
        { to: '/admin/productos', label: tr("Productos"), icon: ICONS.programa },
        { to: '/mostrador', label: tr("Mostrador"), icon: ICONS.mostrador },
      ]
    : [];
  const logout = async () => { await api.signOut(); await refresh(); nav('/', { replace: true }); };
  const roleName = tr(ROLE_NAMES[role ?? ''] ?? tr("Personal"));
  const email = session?.email ?? '';

  const account = (
    <>
      <span className="sp-user__email" title={email}>{email}</span>
      <Link to="/nueva-contrasena" className="sp-user__action">{tr("Cambiar contraseña")}</Link>
      <ConfirmLogout className="sp-user__action" onConfirm={logout}>{tr("Cerrar sesión")}</ConfirmLogout>
    </>
  );

  return (
    <div className={`sp ${links.length ? 'sp--menu' : 'sp--solo'}`}>
      {session && <PasswordSetupModal key={session.userId} session={session} refresh={refresh}/>}
      {links.length > 0 && (
        <aside className="sp-aside">
          <div className="sp-aside__brand">
            <BrandMark small />
            <span className="sp-role">{roleName}</span>
          </div>
          <nav className="sp-menu" aria-label={tr("Panel")}>
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className="sp-menu__link">
                {({ isActive }) => (
                  <>
                    {isActive && <motion.span layoutId="sp-menu-pill" className="sp-menu__pill" transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 38 }} />}
                    <span className="sp-menu__icon">{l.icon}</span><span className="sp-menu__label">{l.label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>

        </aside>
      )}
      {links.length>0 && <dialog ref={drawer} className="sp-drawer" aria-label={tr("Menú de administración")} id="sp-drawer" onClose={()=>setDrawerOpen(false)} onClick={e=>{if(e.target===e.currentTarget)closeDrawer();}}>
        <div className="sp-drawer__content">
          <div className="sp-drawer__head"><BrandMark small/><button className="sp-icon-button" aria-label={tr("Cerrar menú")} onClick={closeDrawer}>×</button></div>
          <span className="sp-role">{roleName}</span>
          <nav className="sp-menu" aria-label={tr("Menú de administración")}>
            {links.map(l=><NavLink key={l.to} to={l.to} end={l.end} className="sp-menu__link" onClick={closeDrawer}><span className="sp-menu__icon">{l.icon}</span><span className="sp-menu__label">{l.label}</span></NavLink>)}
          </nav>

        </div>
      </dialog>}
      <div className="sp-body">
        <header className="sp-top">
          <div className="sp-top__brand">{links.length>0&&<button type="button" className="sp-icon-button sp-menu-toggle" aria-label={tr("Abrir menú")} aria-expanded={drawerOpen} aria-controls="sp-drawer" onClick={openDrawer}><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>}
            <BrandMark small />
            <span className="sp-role">{roleName}</span>
          </div>
          {links.length>0 && <span className="sp-top__section">{links.find(l=>l.to===pathname)?.label ?? tr("Administración")}</span>}<div className="sp-top__user">{account}</div>
        <LanguageSwitch/></header>
        <main className="sp-main">
          <motion.div key={pathname} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, ease: 'easeOut' }}>
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  );
}
