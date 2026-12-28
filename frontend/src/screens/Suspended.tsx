import { useLocale, tr } from '../lib/i18n';
import { useEffect } from 'react';
import { Navigate,useNavigate } from 'react-router-dom';
import { Page,BrandMark } from '../components/Layout';
import { ConfirmLogout } from '../components/ConfirmLogout';
import { api } from '../data';
import { useApp } from '../lib/app-context';
export function Suspended(){
  useLocale();
  const {ready,session,card,refresh}=useApp();const nav=useNavigate();
  useEffect(()=>{if(session)void refresh();},[refresh,session?.userId]);
  if(!ready)return <p className="splash">{tr("Cargando…")}</p>;
  if(!session||card?.status!=='blocked')return <Navigate to="/" replace/>;
  return <Page><div className="hero hero--tight auth--simple"><BrandMark small/><h1 className="h2">{tr("Tarjeta temporalmente suspendida")}</h1><p className="lede">{tr("Por ahora no puedes acumular sellos ni canjear beneficios. Tu historial se conserva.")}</p><p>{tr("Contacta al personal de Sano Bistro para revisar tu cuenta.")}</p><button className="btn btn--ghost btn--block" onClick={()=>void refresh()}>{tr("Comprobar nuevamente")}</button><ConfirmLogout className="btn btn--primary btn--block" onConfirm={async()=>{await api.signOut();await refresh();nav('/',{replace:true});}}>{tr("Cerrar sesión")}</ConfirmLogout></div></Page>;
}
