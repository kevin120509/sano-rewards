import { describe, it, expect } from 'vitest';
import snapshot from '../src/config/menu-snapshot.json';
import { MENU_SNAPSHOT } from '../src/domain/menuCatalog';
import { translateMenuText, matchesMenuSearch } from '../src/domain/menuLocale';
describe('integración con el snapshot real guardado',()=>{
 it('traduce cada una de las 190 etiquetas y conserva los 112 renglones con precio',()=>{
   const key=(value:string)=>value.normalize('NFC').trim().replace(/\s+/gu,' ');
   const table=new Map(MENU_SNAPSHOT.flat().map(row=>[key(row[1]),row[2]]));
   const live=snapshot.content.flatMap(section=>[section.title,...section.blocks.map(block=>block.text)]);
   expect(live).toHaveLength(190);expect(live.filter(text=>!table.has(key(text)))).toEqual([]);
   for(const text of live){expect(translateMenuText(text,'en')).toBe(table.get(key(text)));expect(translateMenuText(text,'es')).toBe(text);}
   expect(snapshot.content.flatMap(section=>section.blocks).filter(block=>block.kind==='item')).toHaveLength(112);
 });
 it('busca por el texto de origen y en inglés sin alterar el contenido original',()=>{
   expect(matchesMenuSearch('Tostada de aguacate','avocado toast','en')).toBe(true);
   expect(matchesMenuSearch('Tostada de aguacate','aguacate','en')).toBe(true);
   expect(translateMenuText('Producto nuevo de prueba','en')).toBe('Producto nuevo de prueba');
 });
});