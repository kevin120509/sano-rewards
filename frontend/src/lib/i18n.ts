import { useSyncExternalStore } from 'react';
import client from './en-client.tsv?raw';
import admin from './en-admin.tsv?raw';
export type Locale = 'es'|'en';
const key='sano.locale';
const catalog=new Map<string,string>();
for(const row of (client+'\n'+admin).split(/\r?\n/)){
  const i=row.indexOf('|');if(i>0)catalog.set(row.slice(0,i),row.slice(i+1));
}
let locale:Locale='es';
try{if(typeof window!=='undefined'&&localStorage.getItem(key)==='en')locale='en'}catch{}
const listeners=new Set<()=>void>();
const subscribe=(fn:()=>void)=>{listeners.add(fn);return()=>{listeners.delete(fn)}};
export function getLocale(){return locale;}
export function setLocale(value:Locale){
  if(value===locale)return;
  locale=value;
  try{if(typeof window!=='undefined')localStorage.setItem(key,value)}catch{}
  if(typeof document!=='undefined')document.documentElement.lang=value==='en'?'en-US':'es-MX';
  for(const fn of [...listeners])fn();
}
if(typeof document!=='undefined')document.documentElement.lang=locale==='en'?'en-US':'es-MX';
export function useLocale(){return useSyncExternalStore(subscribe,getLocale,()=> 'es' as Locale);}
export function dateLocale(){return locale==='en'?'en-US':'es-MX';}
/** Look up UI wording only (never customer names or raw database values). Keep original wording as fallback. */
export function tr(text:string,...values:unknown[]):string{
  let out=locale==='en' ? catalog.get(text)??text : text;
  if(locale==='en' && out===text){
    const wait=/^Espera (\d+) segundos para pedir otro código\.$/.exec(text);
    if(wait) out='Wait '+wait[1]+' seconds before requesting another code.';
  }
  return values.length?out.replace(/\{(\d+)\}/g,(_m,i)=>String(values[Number(i)]??'')):out;
}
/** Accept canonical or previously translated UI errors so a language switch updates a visible error. */
export function localizedError(message:string):string {
  for(const [es,en] of catalog){ if(en===message) return tr(es); }
  if(locale==="es"){ const wait=/^Wait (\d+) seconds before requesting another code\.$/.exec(message); if(wait) return `Espera ${wait[1]} segundos para pedir otro código.`; }
  return tr(message);
}
