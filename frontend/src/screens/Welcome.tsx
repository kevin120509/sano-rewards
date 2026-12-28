import { useLocale, tr } from '../lib/i18n';
import { PrivacyNotice } from '../components/PrivacyNotice';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BrandMark, Page } from '../components/Layout';
import { RewardIllustration } from '../components/RewardIllustration';
import { useApp } from '../lib/app-context';

export function WelcomePanel({ badge }: { badge?: string }) {
  const locale=useLocale();
  return <div className="hero welcome-compact">
    <BrandMark small/>{badge&&<span className="badge">{badge}</span>}
    <h1>{locale==="en"?"Welcome to the":"Bienvenido a Familia"}<br/>{locale==="en"?"Sano Bistro Family":"Sano Bistro"}</h1>
    <p className="welcome-tagline">{tr("Porque tus visitas merecen algo especial.")}</p>
    <RewardIllustration/>
    <div className="welcome-message"><h2>{tr("Cada visita cuenta.")}</h2><p>{tr("Registra tus visitas, acumula sellos y descubre recompensas y beneficios exclusivos por ser parte de nuestra familia.")}</p></div>
    <Link to="/crear-cuenta" className="btn btn--primary btn--block">{tr("Crear mi cuenta gratis")}</Link>
    <p className="muted small center">{tr("¿Ya eres parte de la familia?")}</p>
    <Link to="/entrar" className="btn btn--ghost btn--block">{tr("Iniciar sesión")}</Link>
    <section className="welcome-steps" aria-labelledby="easy-steps"><h2 id="easy-steps">{tr("Así de fácil")}</h2><ol>
      <li><span className="step-symbol" aria-hidden="true">1</span><b>{tr("Regístrate")}</b><span>{tr("Únete gratis a la familia.")}</span></li>
      <li><span className="step-symbol" aria-hidden="true">2</span><b>{tr("Acumula")}</b><span>{tr("Presenta tu código al pagar.")}</span></li>
      <li><span className="step-symbol" aria-hidden="true">3</span><b>{tr("Disfruta")}</b><span>{tr("Descubre tus beneficios.")}</span></li>
    </ol></section>
    <nav className="welcome-links" aria-label={tr("Más información")}><Link to="/condiciones">{tr("Términos y condiciones")}</Link><span aria-hidden="true">·</span><Link to="/instalar">{tr("Instalar la app")}</Link></nav>
    <PrivacyNotice/>
  </div>;
}
export function Welcome() {const {setPreviewGroup}=useApp();useEffect(()=>setPreviewGroup(null),[setPreviewGroup]);return <Page><WelcomePanel/></Page>;}
