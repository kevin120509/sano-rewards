// Genera los carteles QR de registro por grupo (uno por categoría de cliente) en docs/qr-registro/.
// Cada QR abre https://sano-rewards-real.vercel.app/r/<registration_token> y el cliente queda en ese grupo.
// Uso: node scripts/carteles-qr.mjs   (luego Chrome headless saca PNG/PDF, ver docs/qr-registro/LEEME.md)
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(join(root, 'frontend', 'package.json'));
const QRCode = require('qrcode');

const PUBLIC_URL = 'https://sano-rewards-real.vercel.app';
// Tokens reales de la tabla groups (iguales a frontend/src/config/brand.ts GROUP_LINKS).
const GROUPS = [
  { slug: 'cliente-consentido', name: 'Cliente Consentido', prefix: 'C', token: '36e375ac5e8b41248fec2fb8381aadf4', color: '#2F7A22', tag: 'Cada visita suma. En la 8.ª, ¡te consentimos!' },
  { slug: 'estudiantes', name: 'Estudiantes', prefix: 'E', token: 'e101657ba8666bc38cfc0eecfe4b4999', color: '#D9620F', tag: 'Estudia con buen café. Tu tarea: venir 8 veces.' },
  { slug: 'gym', name: 'GYM', prefix: 'G', token: 'ffd5fe7003e90508ac02b7af0b51febf', color: '#111411', tag: 'Después del entreno, recarga con nosotros.' },
  { slug: 'ozon', name: 'OZON', prefix: 'O', token: 'a3ca72c546d60589eb71472ee63fdd4a', color: '#174F8C', tag: 'Un beneficio para el equipo OZON.' },
];

const out = join(root, 'docs', 'qr-registro');
mkdirSync(out, { recursive: true });
const logo = readFileSync(join(root, 'frontend', 'public', 'logo-sanobistro.svg'), 'utf8')
  .replace(/<\?xml[^>]*\?>/, '').replace(/<metadata>[\s\S]*?<\/metadata>/, '');

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

async function poster(g) {
  const url = `${PUBLIC_URL}/r/${g.token}`;
  const qr = await QRCode.toString(url, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#1F2A1C', light: '#FFFFFF' } });
  return `<section class="poster" style="--c:${g.color}">
  <header><div class="biz">Sano Bistro Café</div><div class="prog">Sano Rewards · Tarjeta de lealtad</div></header>
  <div class="group">${esc(g.name)}</div>
  <div class="tag">${esc(g.tag)}</div>
  <div class="qr">${qr}</div>
  <ol class="steps">
    <li><b>Escanea</b> el código con la cámara de tu celular.</li>
    <li><b>Regístrate</b> con tu cuenta de Google o tu correo.</li>
    <li><b>Al pagar</b>, muestra tu código (${g.prefix}-xxxx) y junta sellos.</li>
  </ol>
  <div class="reward">Con 7 sellos, ¡la 8.ª bebida va gratis!</div>
  <footer><div class="logo">${logo}</div><div class="url">${esc(url.replace(/^https:\/\//, ''))}</div></footer>
</section>`;
}

const css = `
@page { size: letter; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: "Segoe UI", Arial, sans-serif; color: #1F2A1C; background: #fff; }
.poster { width: 8.5in; height: 11in; background: #FBF7F0; display: flex; flex-direction: column; align-items: center; page-break-after: always; overflow: hidden; }
.poster:last-child { page-break-after: auto; }
header { width: 100%; background: var(--c); color: #fff; text-align: center; padding: .45in 0 .35in; }
.biz { font-family: Georgia, serif; font-weight: 700; font-size: 44pt; letter-spacing: .01em; }
.prog { font-size: 17pt; opacity: .92; margin-top: 4pt; }
.group { margin-top: .38in; font-size: 50pt; font-weight: 800; color: var(--c); text-align: center; line-height: 1; }
.tag { margin-top: 10pt; font-size: 16pt; color: #5E4B3D; text-align: center; padding: 0 .6in; }
.qr { margin-top: .3in; width: 4.3in; height: 4.3in; background: #fff; padding: .22in; border-radius: 22pt; border: 4pt solid var(--c); }
.qr svg { width: 100%; height: 100%; display: block; }
.steps { margin-top: .3in; font-size: 14.5pt; line-height: 1.55; color: #3A271B; padding-left: 1.1em; width: 6.3in; }
.reward { margin-top: .18in; background: var(--c); color: #fff; font-weight: 700; font-size: 15pt; padding: 8pt 20pt; border-radius: 999px; }
footer { margin-top: auto; padding-bottom: .35in; text-align: center; }
.logo svg { height: 22pt; width: auto; }
.url { margin-top: 6pt; font-size: 10pt; color: #8A7B6D; }
`;

const page = (body) => `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>QR Sano Rewards</title><style>${css}</style></head><body>${body}</body></html>`;

const all = [];
for (const g of GROUPS) {
  const p = await poster(g);
  all.push(p);
  writeFileSync(join(out, `QR-${g.slug}.html`), page(p));
}
writeFileSync(join(out, 'QR-todos.html'), page(all.join('\n')));
console.log('OK', GROUPS.map((g) => `${g.name} -> ${PUBLIC_URL}/r/${g.token}`).join('\n'));
