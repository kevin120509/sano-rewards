import { LanguageSwitch } from '../components/LanguageSwitch';
import { useLocale, tr } from '../lib/i18n';
import { PrivacyNotice } from "../components/PrivacyNotice";
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandMark, ErrorNote, Page } from '../components/Layout';
import { GoogleG } from '../components/Icons';
import { PasswordField } from '../components/PasswordField';
import { OTP_LENGTH, displayGroupName } from '../config/brand';
import { api } from '../data';
import { isEmail } from '../domain/card';
import { AppError } from '../domain/types';
import { useApp } from '../lib/app-context';

type Method = 'code' | 'password';
const OAUTH_FLAG = 'sano_oauth_pending';
const RESEND_SECONDS = 60; // Supabase solo deja pedir otro código cada 60 s

const msg = (e: unknown) => (e instanceof AppError ? e.message : 'Algo salió mal. Inténtalo de nuevo.');

/** Cuenta regresiva para reenviar el código. */
function useCountdown() {
  const [left, setLeft] = useState(0);
  const timer = useRef<number>();
  const start = (s: number) => {
    window.clearInterval(timer.current);
    setLeft(s);
    timer.current = window.setInterval(() => setLeft((v) => { if (v <= 1) { window.clearInterval(timer.current); return 0; } return v - 1; }), 1000);
  };
  useEffect(() => () => window.clearInterval(timer.current), []);
  return { left, start };
}

export function Login({ initialMethod = 'password' }: { initialMethod?: Method }) {
  useLocale();
  const nav = useNavigate();
  const { refresh, previewGroup, session, ready } = useApp();
  // Al volver de Google (OAuth) la sesión llega sola: mandamos a la tarjeta o a completar datos.
  // Si NO venimos de Google y ya hay sesión abierta, no redirigimos: mostramos "Usar otra cuenta".
  const fromOAuth = useRef(sessionStorage.getItem(OAUTH_FLAG) === '1' || /[?&#](code|access_token)=/.test(window.location.href));
  useEffect(() => {
    if (ready && session && fromOAuth.current) { sessionStorage.removeItem(OAUTH_FLAG); nav('/', { replace: true }); }
  }, [ready, session, nav]);
  const method = initialMethod;
  useEffect(() => { setCodeSent(false); setCode(""); setErr(null); setInfo(null); }, [initialMethod]);
  const [email, setEmail] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const { left, start } = useCountdown();
  const activeSessionDialog=useRef<HTMLDialogElement>(null);
  const [dismissedSession,setDismissedSession]=useState(false);
  useEffect(()=>{
    if(ready&&session&&!fromOAuth.current&&!dismissedSession&&!activeSessionDialog.current?.open)activeSessionDialog.current?.showModal();
  },[ready,session?.userId,dismissedSession]);
  const closeSessionDialog=()=>{setDismissedSession(true);activeSessionDialog.current?.close();};


  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setErr(null); setInfo(null);
    try { await fn(); } catch (e) {
      setErr(msg(e));
      // Si Supabase dice "espera N segundos", arrancamos el contador con esos segundos.
      const n = e instanceof AppError && e.code === 'rate_limit' ? Number(e.message.match(/(\d+) segundos/)?.[1]) : NaN;
      if (n > 0) { start(n); setCodeSent(true); }
    } finally { setBusy(false); }
  };
  const done = async () => { await refresh(); nav('/', { replace: true }); };

  const google = () => run(async () => {
    sessionStorage.setItem(OAUTH_FLAG, '1');
    if (session) await api.signOut(); // cambiar de cuenta: cerramos la actual antes de ir a Google
    await api.signInWithGoogle();
  });
  const switchAccount = () => run(async () => { await api.signOut(); await refresh(); closeSessionDialog();setPassword('');setCode('');setCodeSent(false); });
  const send = () => run(async () => {
    await api.sendEmailCode(email);
    setCodeSent(true); setCode('');
    setInfo(tr("Te enviamos un código a {0}. Revisa también la carpeta de spam.",email));
    start(RESEND_SECONDS);
  });
  const sendCode = (e: React.FormEvent) => { e.preventDefault(); if (!isEmail(email)) { setErr(tr("Escribe un correo válido.")); return; } void send(); };
  const verify = (e: React.FormEvent) => { e.preventDefault(); void run(async () => { await api.verifyEmailCode(email, code); await done(); }); };
  const pass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEmail(email)) { setErr(tr("Escribe un correo válido.")); return; }
    void run(async () => {
      await api.signInWithPassword(email, password);
      await done();
    });
  };

  const forgot = () => {
    if (!isEmail(email)) { setErr(tr("Escribe tu correo arriba y vuelve a tocar \"¿Olvidaste tu contraseña?\".")); return; }
    void run(async () => {
      await api.sendPasswordReset(email);
      setInfo(tr("Te enviamos un enlace a {0} para crear una contraseña nueva. Revisa también spam.",email));
      start(RESEND_SECONDS);
    });
  };

  const pct = left > 0 ? (left / RESEND_SECONDS) * 100 : 0;
  const mmss = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;

  return (
    <Page back={<Link to="/" className="back" aria-label={tr("Volver")}>{tr("← Volver")}</Link>}>
      <div className="hero hero--tight auth auth--simple">
        <div className="auth__top"><BrandMark small />{previewGroup && <span className="badge">{displayGroupName(previewGroup.group_name, previewGroup.prefix)}</span>}</div>
        <h1 className="h2">{method === "code" ? tr("Acceder con código") : tr("¡Qué gusto tenerte de vuelta!")}</h1>
        {session && !fromOAuth.current && !dismissedSession && (
          <dialog className="session-dialog" ref={activeSessionDialog} aria-labelledby="active-session-title" onCancel={e=>{e.preventDefault();closeSessionDialog()}}>
            <div className="session-dialog__top"><LanguageSwitch/><button type="button" aria-label={tr("Cerrar")} className="session-dialog__close" onClick={closeSessionDialog}>×</button></div>
            <span className="session-dialog__icon" aria-hidden="true">✓</span>
            <h2 id="active-session-title">{tr("Ya tienes una sesión abierta")}</h2>
            <p className="muted">{tr("Continúa con esta cuenta sin volver a iniciar sesión.")}</p>
            <p className="session-dialog__email">{session.email}</p>
            <Link to="/" className="btn btn--primary btn--block">{tr("Ir a mi tarjeta")}</Link>
            <button type="button" className="btn btn--ghost btn--block" disabled={busy} onClick={switchAccount}>{tr("Usar otra cuenta")}</button>
            <ErrorNote message={err}/>
          </dialog>
        )}
{method === "password" && <p className="lede">{tr("Accede a tu cuenta de Familia Sano Bistro.")}</p>}

        {method === 'code' && !codeSent && (
          <form onSubmit={sendCode} className="stack">
            <label className="field"><span>{tr("Correo electrónico")}</span><input type="email" name="username" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={tr("tucorreo@ejemplo.com")} required /></label>
            <button className="btn btn--primary btn--block" disabled={busy}>{busy ? tr("Enviando…") : tr("Enviarme un código")}</button>
          </form>
        )}
        {method === 'code' && codeSent && (
          <form onSubmit={verify} className="stack">
            {info && (
              <div className="sent" role="status">
                <span className="sent__icon" aria-hidden="true">✉️</span>
                <p>{info}</p>
              </div>
            )}
            <label className="field"><span>{tr("Código de")+" "}{OTP_LENGTH}{" "+tr("dígitos")}</span><input inputMode="numeric" autoComplete="one-time-code" maxLength={OTP_LENGTH} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, OTP_LENGTH))} placeholder={'•'.repeat(OTP_LENGTH)} className="otp" required autoFocus /></label>
            <button className="btn btn--primary btn--block" disabled={busy || code.length < OTP_LENGTH}>{tr("Entrar")}</button>

            <div className="resend">
              <button type="button" className="resend__btn" disabled={left > 0 || busy} onClick={() => void send()} style={{ ['--pct' as string]: `${pct}%` }}>
                <span className="resend__fill" aria-hidden="true" />
                <span className="resend__label">{left > 0 ? tr("Reenviar código en {0}",mmss) : tr("Reenviar código")}</span>
              </button>
              {left > 0 && <p className="resend__hint">{tr("Por seguridad, solo puedes pedir un código nuevo cada 60 segundos.")}</p>}
            </div>
            <button type="button" className="link" onClick={() => { setCodeSent(false); setCode(''); setInfo(null); setErr(null); }}>{tr("Usar otro correo")}</button>
          </form>
        )}
        {method === 'password' && (
          <form onSubmit={pass} className="stack">
            <label className="field"><span>{tr("Correo electrónico")}</span><input type="email" name="username" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
            <PasswordField label={tr("Contraseña")} name="password" autoComplete="current-password" minLength={6} placeholder={tr("Tu contraseña")} value={password} onChange={(e) => setPassword(e.target.value)} required disabled={busy}/>
            <button className="btn btn--primary btn--block" disabled={busy}>{tr("Iniciar sesión")}</button>
            <div className="auth__links"><button type="button" className="link" disabled={busy || left > 0} onClick={forgot}>{left > 0 ? tr("Espera para reenviar") : tr("¿Olvidaste tu contraseña?")}</button></div>
            {info && <p className="note" role="status">{info}</p>}
          </form>
        )}
        <ErrorNote message={err} />
        {method === "password" ? <><div className="divider"><span>{tr("O accede de otra manera")}</span></div><section className="login-alternative"><h3>{tr("¿Prefieres entrar sin contraseña?")}</h3><p>{tr("Te enviaremos un código de acceso a tu correo electrónico.")}</p><Link to="/acceder-codigo" className="btn btn--ghost btn--block">{tr("Recibir código por correo")}</Link><button className="btn btn--google btn--block" onClick={google} disabled={busy}><GoogleG />{" "+tr("Continuar con Google")}</button></section><p className="auth-reminder">{tr("Recuerda utilizar el mismo correo. Así conservas tu tarjeta, sellos y beneficios.")}</p><p className="muted center">{tr("¿Aún no eres parte de la familia?")+" "}<Link to="/crear-cuenta">{tr("Crear mi cuenta")}</Link></p></> : <Link to="/entrar" className="btn btn--ghost btn--block">{tr("Volver a correo y contraseña")}</Link>}
        <PrivacyNotice />
      </div>
    </Page>
  );
}
