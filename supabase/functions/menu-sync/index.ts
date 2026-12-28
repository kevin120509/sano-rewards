import { load } from 'npm:cheerio@1.0.0';
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import { MENU_SOURCE, parseMenu, validateMenu, menuItemCount, type MenuSection } from '../_shared/menu-parser.ts';
Deno.serve(async (request) => {
  const token=request.headers.get('x-menu-sync-token'); if(request.method!=='POST'||!token||! /^[a-f0-9]{64}$/.test(token))return new Response('Unauthorized',{status:401});
  try {
    const url=Deno.env.get('SUPABASE_URL');const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');if(!url||!key)throw new Error('Missing server configuration');
    const db=createClient(url,key,{auth:{persistSession:false}});
    const { data: allowed, error: authError }=await db.rpc('menu_sync_authorized',{p_token:token}); if(authError || allowed!==true)return new Response('Unauthorized',{status:401});
    const res=await fetch(MENU_SOURCE,{signal:AbortSignal.timeout(20000),redirect:'error',headers:{'accept':'text/html','cache-control':'no-cache'}});if(!res.ok)throw new Error('Source HTTP '+res.status);const html=await res.text();if(html.length>3000000)throw new Error('Source too large');
    const $=load(html);const raw=$('section').toArray().map(section=>({blocks:$(section).find('h2,h3,h4,p,li').toArray().filter(el=>!$(el).parentsUntil(section,'li').length).map(el=>({tag:el.tagName,text:$(el).text()}))}));
    const sections=parseMenu(raw); const {data:previous,error:readError}=await db.from('menu_snapshot').select('content,content_hash').eq('id',1).maybeSingle();if(readError)throw readError;
    const count=validateMenu(sections,previous?.content?menuItemCount(previous.content as MenuSection[]):0);
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(sections)));const hash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
    if(previous?.content_hash===hash)return Response.json({changed:false,count});
    const {error}=await db.from('menu_snapshot').upsert({id:1,content:sections,content_hash:hash,updated_at:new Date().toISOString()});if(error)throw error;return Response.json({changed:true,count});
  } catch(e) { console.error('Menu sync failed:',e instanceof Error?e.message:'database error');return Response.json({error:'No se sustituyó el menú vigente'},{status:502}); }
});
