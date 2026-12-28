import { useEffect, useId, useRef, useState } from 'react';
import { setLocale, useLocale, type Locale } from '../lib/i18n';

function Flag({locale}:{locale:Locale}){
  return locale==='es' ? <svg className="language-flag" viewBox="0 0 30 20" aria-hidden="true"><rect width="10" height="20" fill="#087344"/><rect x="10" width="10" height="20" fill="white"/><rect x="20" width="10" height="20" fill="#ce2736"/><path d="M12 12c2-1 2-5 5-5l1 2-3 2 2 2-2 1-2-1z" fill="#83602d"/><path d="M12 14c2 2 4 2 6 0" fill="none" stroke="#227345" strokeWidth="1"/></svg> : <svg className="language-flag" viewBox="0 0 30 20" aria-hidden="true"><rect width="30" height="20" fill="white"/>{Array.from({length:7},(_,i)=><rect key={i} y={i*40/13} width="30" height={20/13} fill="#b22234"/>)}<rect width="13" height={20*7/13} fill="#3c3b6e"/>{Array.from({length:15},(_,i)=><circle key={i} cx={1.6+(i%5)*2.4} cy={1.6+Math.floor(i/5)*3.2} r=".55" fill="white"/>)}</svg>;
}
export function LanguageSwitch(){
 const locale=useLocale(),[open,setOpen]=useState(false),root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null),id=useId();
 useEffect(()=>{if(!open)return;const outside=(e:PointerEvent)=>{if(!root.current?.contains(e.target as Node))setOpen(false)};const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){setOpen(false);trigger.current?.focus()}};document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape)}},[open]);
 const choose=(value:Locale)=>{setLocale(value);setOpen(false);trigger.current?.focus()};
 return <div className="language-switch" ref={root}>
  <button ref={trigger} type="button" className="language-trigger" aria-label={locale==='es'?'Cambiar idioma':'Change language'} aria-expanded={open} aria-controls={id} onClick={()=>setOpen(v=>!v)}><Flag locale={locale}/><svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="m3 4 3 3 3-3"/></svg></button>
  {open&&<div className="language-options" id={id} role="group" aria-label="Idioma / Language">
   <button type="button" lang="es" aria-label="Español" aria-pressed={locale==='es'} onClick={()=>choose('es')}><Flag locale="es"/><span>Español</span>{locale==='es'&&<span aria-hidden="true">✓</span>}</button>
   <button type="button" lang="en" aria-label="English" aria-pressed={locale==='en'} onClick={()=>choose('en')}><Flag locale="en"/><span>English</span>{locale==='en'&&<span aria-hidden="true">✓</span>}</button>
  </div>}
 </div>;
}