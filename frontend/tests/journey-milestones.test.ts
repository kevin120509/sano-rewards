import { describe,expect,it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { JourneyCard } from '../src/components/Journey';
describe('iconos de sellos',()=>{
 it('muestra los iconos solo cuando se ganaron en el recorrido actual',()=>{const html=renderToStaticMarkup(createElement(JourneyCard,{stamps:4,goal:7,complete:false,milestoneBenefits:{bakery:true,coldfoam:true}}));expect(html).toContain('Panadería gratis obtenida en el sello 1');expect(html).toContain('Cold foam gratis obtenido en el sello 4');expect(html).toContain('data-stamp-icon="muffin"');});
 it('no muestra un icono de beneficio si aun no se obtiene el sello',()=>{const html=renderToStaticMarkup(createElement(JourneyCard,{stamps:1,goal:7,complete:false,milestoneBenefits:{bakery:false,coldfoam:true}}));expect(html).not.toContain('Panadería gratis obtenida');expect(html).not.toContain('Cold foam gratis obtenido');expect(html).not.toContain('data-stamp-icon="muffin"');});
});
