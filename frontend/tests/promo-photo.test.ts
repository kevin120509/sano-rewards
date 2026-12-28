import { describe, expect, it } from 'vitest';
import { fitPromoDimensions, validatePromoFile, formatPhotoSize, MAX_PHOTO_INPUT } from '../src/lib/promo-photo';

describe('optimizacion de fotos de promociones', () => {
  it('ajusta retrato 4:5 al limite recomendado', () => expect(fitPromoDimensions(2160,2700)).toEqual({width:1080,height:1350}));
  it('conserva proporcion horizontal', () => expect(fitPromoDimensions(4000,3200)).toEqual({width:1080,height:864}));
  it('no aumenta una foto pequena', () => expect(fitPromoDimensions(400,600)).toEqual({width:400,height:600}));
  it('rechaza dimensiones invalidas', () => expect(() => fitPromoDimensions(0,999)).toThrow());
  it('acepta fotos de hasta 25 MB antes de comprimir', () => expect(() => validatePromoFile({type:'image/png',size:MAX_PHOTO_INPUT})).not.toThrow());
  it('rechaza archivos no admitidos, vacios o demasiado grandes', () => {
    expect(() => validatePromoFile({type:'image/svg+xml',size:100})).toThrow();
    expect(() => validatePromoFile({type:'image/jpeg',size:0})).toThrow();
    expect(() => validatePromoFile({type:'image/webp',size:MAX_PHOTO_INPUT+1})).toThrow();
  });
  it('formatea tamano original y final', () => {
    expect(formatPhotoSize(2*1024*1024)).toBe('2.0 MB');
    expect(formatPhotoSize(200*1024)).toBe('200 KB');
  });
});
