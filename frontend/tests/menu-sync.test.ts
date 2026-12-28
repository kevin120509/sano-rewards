import { describe,it,expect } from 'vitest';
import {parseMenu,validateMenu,menuItemCount} from '../../supabase/functions/_shared/menu-parser';
import snapshot from '../src/config/menu-snapshot.json';
const section=(...rows:string[])=>({blocks:rows.map((text,i)=>({tag:i===0?'h2':'p',text}))});
describe('Menú publicado',()=>{
 it('extrae precio con puntos, separador central y espacios en los dígitos',()=>{const menu=parseMenu([section('Alimentos','Bowl de fruta · $125','Desayuno americano....... $1 7 5')]);expect(menu[0].blocks).toEqual([{kind:'item',text:'Bowl de fruta',price:125,extra:false},{kind:'item',text:'Desayuno americano',price:175,extra:false}])});
 it('separa dos extras en la misma línea',()=>{const menu=parseMenu([section('Extras','Extra granola $19 Extra miel natural $15','Agregar pollo +$60 Agregar arrachera +$70')]);expect(menu[0].blocks).toEqual([{kind:'item',text:'Extra granola',price:19,extra:false},{kind:'item',text:'Extra miel natural',price:15,extra:false},{kind:'item',text:'Agregar pollo',price:60,extra:true},{kind:'item',text:'Agregar arrachera',price:70,extra:true}])});
 it('preserva notas y subtítulos',()=>{const menu=parseMenu([{blocks:[{tag:'h2',text:'Bebidas'},{tag:'h3',text:'Frías'},{tag:'p',text:'Latte · $75'},{tag:'p',text:'Sin azúcar'}]}]);expect(menu[0].blocks[0]).toEqual({kind:'heading',text:'Frías'});expect(menu[0].blocks[2]).toEqual({kind:'note',text:'Sin azúcar'})});
 it('rechaza una página parcial en vez de vaciar el catálogo',()=>{expect(()=>validateMenu(parseMenu([section('Bebidas','Latte · $75')]),112)).toThrow()});
 it('valida el snapshot extraído del menú publicado',()=>{const menu=snapshot.content as Parameters<typeof validateMenu>[0];expect(menu.length).toBe(10);expect(menuItemCount(menu)).toBe(112);expect(validateMenu(menu)).toBe(112);expect(menu.flatMap(s=>s.blocks).some(b=>b.kind==='item'&&b.text.includes('Eclipse')&&b.price===85)).toBe(true)})
});
