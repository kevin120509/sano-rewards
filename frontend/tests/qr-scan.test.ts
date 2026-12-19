import jsQR from 'jsqr';
import QRCode from 'qrcode';
import { describe, expect, it } from 'vitest';

/** Dibuja el QR de la tarjeta (mismo texto y nivel que qr-poster.ts) en píxeles RGBA, como lo vería la cámara. */
function render(text: string, scale = 6, margin = 4) {
  const qr = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const n = qr.modules.size;
  const size = (n + margin * 2) * scale;
  const data = new Uint8ClampedArray(size * size * 4).fill(255);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (!qr.modules.get(y, x)) continue;
    for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) {
      const i = (((y + margin) * scale + dy) * size + (x + margin) * scale + dx) * 4;
      data[i] = data[i + 1] = data[i + 2] = 0x1f;
    }
  }
  return { data, size };
}

describe('QR de la tarjeta → lector del Mostrador', () => {
  it.each(['C-1567', 'E-8909', 'G-0042', 'O-9999'])('lee %s', (code) => {
    const { data, size } = render(code);
    expect(jsQR(data, size, size)?.data).toBe(code);
  });

  it('una imagen sin QR no devuelve nada', () => {
    const blank = new Uint8ClampedArray(100 * 100 * 4).fill(255);
    expect(jsQR(blank, 100, 100)).toBeNull();
  });
});
