import { useLocale, tr } from '../lib/i18n';
import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandMark, ErrorNote, Page } from '../components/Layout';
import { PrivacyNotice } from '../components/PrivacyNotice';
import { PasswordField } from '../components/PasswordField';
import { OTP_LENGTH } from '../config/brand';
import { api } from '../data';
import { isEmail, normalizePhone, resolveTheme } from '../domain/card';
import { completeVerifiedSignup } from '../domain/signup';
import { AppError } from '../domain/types';
import { pendingToken, useApp } from '../lib/app-context';

export function Register() {
  useLocale();
  const nav = useNavigate();
  const { session, refresh, previewGroup } = useApp();
  const [name,setName]=useState(''); const [phone,setPhone]=useState('');
  const [email,setEmail]=useState(''); const [password,setPassword]=useState('');
  const [confirm,setConfirm]=useState(''); const [code,setCode]=useState('');
  const [err,setErr]=useState<string|null>(null); const [sent,setSent]=useState(false);
  const [verified,setVerified]=useState(false); const [busy,setBusy]=useState(false); const [resendUntil,setResendUntil]=useState(0);
  const [now,setNow]=useState(Date.now()); const [notice,setNotice]=useState<string|null>(null);
  const left=Math.max(0,Math.ceil((resendUntil-now)/1000));
  useEffect(()=>{ if(!sent)return; const id=window.setInterval(()=>setNow(Date.now()),1000);return()=>window.clearInterval(id); },[sent]);
  const startCooldown=()=>{setNow(Date.now());setResendUntil(Date.now()+60000);};
  const error=(e:unknown)=>{setErr(e instanceof AppError?e.message:tr("No pudimos completar el acceso. Inténtalo de nuevo.")); const wait=e instanceof AppError&&e.code==='rate_limit'?Number(e.message.match(/(\d+) segundos/)?.[1]):0;if(wait>0){setNow(Date.now());setResendUntil(Date.now()+wait*1000);}};
  const finish=async()=>{const result=await completeVerifiedSignup(api,pendingToken.get());if(result!=='complete')pendingToken.clear();await refresh();nav('/',{replace:true});};
  const submit=async(e:React.FormEvent)=>{
    e.preventDefault();setErr(null);setNotice(null);
    const full=name.trim().replace(/\s+/g,' '),mobile=normalizePhone(phone),address=email.trim().toLowerCase();
    if(full.length<2)return setErr(tr("Escribe tu nombre completo."));
    if(!mobile)return setErr(tr("Escribe un teléfono de 10 a 15 dígitos."));
    if(!isEmail(address))return setErr(tr("Escribe un correo válido."));
    if(password.length<6)return setErr(tr("La contraseña debe tener al menos 6 caracteres."));
    if(password!==confirm)return setErr(tr("Las contraseñas no coinciden."));
    if(session)return setErr(tr("Ya tienes una sesión abierta. Ve a tu cuenta."));
    setBusy(true);
    try {
      const meta:Record<string,string>={full_name:full,registration_phone:mobile};
      if(previewGroup)Object.assign(meta,{sano_group:previewGroup.group_name,sano_theme:resolveTheme({name:previewGroup.group_name,theme:previewGroup.theme}),sano_prefix:previewGroup.prefix,sano_tier:'consentido'});
      const result=await api.signUpWithPassword(address,password,meta);
      setEmail(address);setPassword('');setConfirm('');
      if(result.needsEmailConfirm){setSent(true);setCode('');startCooldown();return;}
      await finish();
    }catch(e){error(e);}finally{setBusy(false);}
  };
  const verify=async(e:React.FormEvent)=>{e.preventDefault();if(code.length!==OTP_LENGTH)return;setBusy(true);setErr(null);try{await api.verifySignupCode(email,code);setVerified(true);await finish();}catch(e){error(e);}finally{setBusy(false);}};
  const resend=async()=>{if(left>0||busy)return;setBusy(true);setErr(null);setNotice(null);try{await api.resendSignupCode(email);setCode('');startCooldown();setNotice(tr("Si tu registro está pendiente, te enviamos un nuevo código. Usa únicamente el más reciente."));}catch(e){error(e);}finally{setBusy(false);}};
  return <Page back={<Link to="/" className="back">{tr("← Volver")}</Link>}><div className="hero hero--tight auth auth--simple">
    <BrandMark small/>
    {verified ? <><h1 className="h2">{tr("Correo confirmado")}</h1><p className="lede">{tr("Tu correo ya está confirmado. Si faltó activar la tarjeta, continúa aquí.")}</p><ErrorNote message={err}/><button className="btn btn--primary btn--block" disabled={busy} onClick={()=>{setBusy(true);setErr(null);void finish().catch(error).finally(()=>setBusy(false));}}>{tr("Continuar a mi cuenta")}</button></> : session&&!sent ? <><h1 className="h2">{tr("Ya estás conectado")}</h1><p className="lede">{tr("Continúa con tu cuenta y conserva tu tarjeta.")}</p><Link className="btn btn--primary btn--block" to="/">{tr("Ir a mi cuenta")}</Link></> : sent ? <>
      <h1 className="h2">{tr("Confirma tu correo")}</h1><p className="lede">{tr("Escribe el código de")+" "}{OTP_LENGTH}{" "+tr("dígitos que recibas en")+" "}<b>{email}</b>.</p>
      <form className="stack" onSubmit={verify}>
        <label className="field"><span>{tr("Código de confirmación")}</span><input className="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={OTP_LENGTH} value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,'').slice(0,OTP_LENGTH))} required autoFocus disabled={busy}/></label>
        <ErrorNote message={err}/>{notice&&<p className="note" role="status">{notice}</p>}
        <button className="btn btn--primary btn--block" disabled={busy||code.length!==OTP_LENGTH}>{busy?tr("Confirmando…"):tr("Confirmar y entrar")}</button>
        <button className="btn btn--ghost btn--block" type="button" disabled={busy||left>0} onClick={()=>void resend()}>{left>0?tr("Reenviar código en ")+left+' s':tr("Reenviar código")}</button>
      </form>
      <p className="muted small">{tr("Usa el último correo recibido y revisa spam. Si ya tienes una cuenta, inicia sesión con tu mismo correo.")}</p>
      <Link to="/entrar" className="btn btn--ghost btn--block">{tr("Ya tengo cuenta · Iniciar sesión")}</Link>
      <button className="link" type="button" disabled={busy} onClick={()=>{setSent(false);setCode('');setErr(null);setNotice(null);}}>{tr("Cambiar correo")}</button>
    </> : <>
      <h1 className="h2">{tr("Crear mi cuenta")}</h1><p className="lede">{tr("Regístrate gratis para obtener tu tarjeta de lealtad.")}</p>
      <form className="stack" onSubmit={submit}>
        <label className="field"><span>{tr("Nombre completo")}</span><input autoComplete="name" placeholder={tr("Tu nombre")} value={name} onChange={e=>setName(e.target.value)} required disabled={busy}/></label>
        <label className="field"><span>{tr("Teléfono celular")}</span><input type="tel" inputMode="tel" autoComplete="tel" placeholder="999 123 4567" value={phone} onChange={e=>setPhone(e.target.value)} required disabled={busy}/></label>
        <label className="field"><span>{tr("Correo electrónico")}</span><input type="email" name="username" autoComplete="username" placeholder={tr("Tu correo electrónico")} value={email} onChange={e=>setEmail(e.target.value)} required disabled={busy}/></label>
        <PasswordField label={tr("Contraseña")} name="new-password" autoComplete="new-password" minLength={6} value={password} onChange={e=>setPassword(e.target.value)} required disabled={busy}/>
        <PasswordField label={tr("Confirmar contraseña")} name="confirm-password" autoComplete="new-password" minLength={6} value={confirm} onChange={e=>setConfirm(e.target.value)} required disabled={busy}/>
        <ErrorNote message={err}/><button className="btn btn--primary btn--block" disabled={busy}>{busy?tr("Creando…"):tr("Crear mi cuenta")}</button>
      </form><p className="muted center">{tr("¿Ya tienes cuenta?")+" "}<Link to="/entrar">{tr("Iniciar sesión")}</Link></p>
    </>}<PrivacyNotice/></div></Page>;
}
