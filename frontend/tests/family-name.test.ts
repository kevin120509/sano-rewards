import { describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { Welcome } from '../src/screens/Welcome';

vi.mock('../src/lib/app-context', () => ({ useApp: () => ({ setPreviewGroup: () => {} }) }));
vi.mock('../src/components/PreviewCard', () => ({ PreviewCard: () => null }));
vi.mock('../src/components/Showcase', () => ({ Showcase: () => null }));
import { displayGroupName, FAMILY_NAME } from '../src/config/brand';
import { GROUP_COPY } from '../src/domain/groupCopy';

describe('Nombre público de Familia Sano Bistro', () => {
  it('presenta el nombre nuevo para el grupo C aun con datos anteriores', () => {
    expect(displayGroupName('Cliente Consentido', 'C')).toBe(FAMILY_NAME);
    expect(displayGroupName(FAMILY_NAME, 'C')).toBe(FAMILY_NAME);
  });
  it('conserva los convenios y no altera los identificadores', () => {
    for (const [name, prefix] of [['Estudiantes', 'E'], ['GYM', 'G'], ['OZON', 'O']]) {
      expect(displayGroupName(name, prefix)).toBe(name);
    }
    expect(displayGroupName('Otro grupo', 'C')).toBe('Otro grupo');
  });
  it('usa el nombre nuevo al abrir el QR de la familia', () => {
    expect(GROUP_COPY.classic.highlight).toBe(FAMILY_NAME);
  });
});

it('el inicio público presenta solo Familia Sano Bistro y conserva el acceso por QR físico', () => {
  const html = renderToStaticMarkup(createElement(StaticRouter, { location: '/' }, createElement(Welcome)));
  expect(html).toContain('Bienvenido a Familia<br/>Sano Bistro');
  expect(html).toContain('Iniciar sesión');
  expect(html).toContain('Crear mi cuenta gratis');
  expect(html).not.toContain('jcard__grid');
  expect(html).not.toMatch(/Registro por grupo|Estudiantes|GYM|OZON|Cliente Consentido/);
  expect(html).not.toContain('/r/');
});
