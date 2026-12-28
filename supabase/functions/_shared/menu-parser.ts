export type MenuBlock = {kind:'heading'|'note';text:string} | {kind:'item';text:string;price:number;extra:boolean};
export interface MenuSection {title:string;blocks:MenuBlock[]}
export interface SourceSection {blocks:{tag:string;text:string}[]}
export const MENU_SOURCE='https://sites.google.com/view/menu-sanobistro/men%C3%BA-esp';
const clean=(s:string)=>s.replace(/\u00a0/g,' ').replace(/\s+/g,' ').trim();
export function parseMenu(sections:SourceSection[]):MenuSection[] {
 const out:MenuSection[]=[];
 for(const raw of sections){const title=raw.blocks.find(b=>b.tag==='h2'); if(!title) continue;
  const heading=clean(title.text); if(!heading)continue; const blocks:MenuBlock[]=[];
  let started=false;
  for(const b of raw.blocks){if(b===title){started=true;continue;}if(!started)continue;const text=clean(b.text);if(!text)continue;
   if(/^h[234]$/.test(b.tag)){blocks.push({kind:'heading',text});continue;}
   const matches=[...text.matchAll(/(\+\s*)?\$\s*(\d(?:[\d\s]*\d)?(?:[.,]\d{1,2})?)/g)];
   if(!matches.length){blocks.push({kind:'note',text});continue;}
   let from=0;
   for(const m of matches){const at=m.index!;const label=text.slice(from,at).replace(/[.·•\s]+$/,'').trim(); const price=Number(m[2].replace(/\s/g,'').replace(',','.')); if(!label||!Number.isFinite(price)||price<0||price>10000)throw new Error('Precio o nombre inválido: '+text); blocks.push({kind:'item',text:label,price,extra:!!m[1]});from=at+m[0].length;}
   const remainder=text.slice(from).trim();if(remainder)blocks.push({kind:'note',text:remainder});
  }
  if(blocks.some(b=>b.kind==='item'))out.push({title:heading,blocks});
 }
 return out;
}
export function menuItemCount(sections:MenuSection[]){return sections.reduce((sum,s)=>sum+s.blocks.filter(x=>x.kind==='item').length,0)}
export function validateMenu(sections:MenuSection[], previousCount=0){const count=menuItemCount(sections);if(sections.length<5||count<30||count>500|| (previousCount>0 && count<previousCount*.75))throw new Error('El contenido no parece un menú completo; se conserva la última versión válida');return count}
