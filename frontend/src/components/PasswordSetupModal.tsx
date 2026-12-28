import { LanguageSwitch } from './LanguageSwitch';
import { useLocale, tr } from '../lib/i18n';
import { useEffect, useRef, useState } from 'react';
import { api } from '../data';
import { needsPasswordSetup } from '../domain/signup';
import { AppError, type Session } from '../domain/types';
import { ErrorNote } from './Layout';
import { PasswordField } from './PasswordField';

/** Requires a password on the existing account; never creates or duplicates a user. */
export function PasswordSetupModal({ session, refresh }: { session: Session; refresh(): Promise<void> }) {
  useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const handled = useRef(false);
  const [show,setShow] = useState(false);
  const [password,setPassword] = useState('');
  const [confirm,setConfirm] = useState('');
  const [busy,setBusy] = useState(false);
  const [err,setErr] = useState<string|null>(null);
  useEffect(()=>{
    let alive=true;
    if(!handled.current){
      void Promise.resolve().then(()=>api.myPasswordStatus()).then(value=>{if(alive && needsPasswordSetup(session.passwordPromptDismissed,value))setShow(true)}).catch(()=>{});
    }
    return ()=>{alive=false};
  },[session.userId,session.passwordPromptDismissed]);
  useEffect(()=>{if(show && !dialog.current?.open)dialog.current?.showModal()},[show]);
  const close=()=>{handled.current=true;dialog.current?.close();setShow(false);setPassword('');setConfirm('')};
  const logout=async()=>{if(busy)return;setBusy(true);try{await api.signOut();close();await refresh();}catch{setErr(tr("No se pudo cerrar sesión. Inténtalo nuevamente."));}finally{setBusy(false);}};
  const save=async(e:React.FormEvent)=>{
    e.preventDefault();setErr(null);
    if(password.length<6)return setErr(tr("Usa al menos 6 caracteres."));
    if(password!==confirm)return setErr(tr("Las contraseñas no coinciden."));
    setBusy(true);
    try{await api.updatePassword(password);close();await refresh();}
    catch(e){setErr(e instanceof AppError?e.message:tr("No pudimos guardar tu contraseña. Inténtalo nuevamente."))}
    finally{setBusy(false);}
  };
  if(!show)return null;
  return <dialog className="password-setup" ref={dialog} aria-labelledby="password-setup-title" onCancel={e=>e.preventDefault()}>
    <form className="stack" onSubmit={save}><div className="password-setup__language"><LanguageSwitch/></div>
      <h2 id="password-setup-title">{tr("Crea tu contraseña para continuar")}</h2>
      <p>{tr("Crea una contraseña para tu cuenta de Familia Sano Bistro. Podrás acceder con tu correo y contraseña, Google o código de correo sin perder tu cuenta.")}</p>
      <label className="field"><span>{tr("Correo")}</span><input type="email" name="username" autoComplete="username" value={session.email??''} readOnly /></label>
      <PasswordField label={tr("Nueva contraseña")} name="new-password" autoComplete="new-password" minLength={6} required value={password} disabled={busy} onChange={e=>setPassword(e.target.value)}/>
      <PasswordField label={tr("Confirma tu contraseña")} name="confirm-password" autoComplete="new-password" minLength={6} required value={confirm} disabled={busy} onChange={e=>setConfirm(e.target.value)}/>
      <ErrorNote message={err}/>
      <button className="btn btn--primary btn--block" disabled={busy}>{busy?tr("Guardando…"):tr("Guardar contraseña")}</button>
      <button type="button" className="btn btn--ghost btn--block" onClick={()=>void logout()} disabled={busy}>{tr("Cerrar sesión")}</button>
      <p className="muted small">{tr("Puedes dejar que tu teléfono o navegador guarde tu contraseña para rellenarla con huella o Face ID, si está disponible.")}</p>
    </form>
  </dialog>;
}