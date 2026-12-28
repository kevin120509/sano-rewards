const INPUT_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);
export const MAX_PHOTO_INPUT = 25 * 1024 * 1024;
export const PHOTO_TARGET_BYTES = 650 * 1024;
export const PHOTO_MAX_UPLOAD = 3 * 1024 * 1024;

export interface OptimizedPromoImage {
  file: File;
  originalBytes: number;
  width: number;
  height: number;
}

/** Enmarca sin recortar, deformar ni aumentar la resolucion original. */
export function fitPromoDimensions(width: number, height: number, maxWidth = 1080, maxHeight = 1350) {
  if (![width, height, maxWidth, maxHeight].every((n) => Number.isFinite(n) && n > 0)) {
    throw new Error('La imagen no tiene dimensiones válidas.');
  }
  const scale = Math.min(1, maxWidth / width, maxHeight / height);
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export function validatePromoFile(file: Pick<File, 'size' | 'type'>) {
  if (!INPUT_TYPES.has(file.type)) throw new Error('Elige una foto JPG, PNG, WebP o AVIF.');
  if (file.size <= 0 || file.size > MAX_PHOTO_INPUT) throw new Error('El archivo debe pesar entre 1 byte y 25 MB.');
}

const encodeImage = (canvas: HTMLCanvasElement, type: 'image/webp' | 'image/jpeg', quality: number): Promise<Blob> =>
  new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('No se pudo convertir la imagen.')), type, quality));

export function formatPhotoSize(bytes: number) {
  return bytes >= 1024 * 1024 ? (bytes / 1024 / 1024).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB';
}

/** Procesa la foto en el navegador; no la envia a un servicio externo. */
export async function optimizePromoImage(input: File): Promise<OptimizedPromoImage> {
  validatePromoFile(input);
  const url = URL.createObjectURL(input);
  const image = new Image();
  const canvas = document.createElement('canvas');
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('No se pudo abrir la foto. Prueba con JPG o PNG.'));
      image.src = url;
    });
    const original = fitPromoDimensions(image.naturalWidth, image.naturalHeight);
    let width = original.width;
    let height = original.height;
    let format: 'image/webp' | 'image/jpeg' = 'image/webp';
    let best: Blob | null = null;
    let bestWidth = width, bestHeight = height;
    for (let pass = 0; pass < 5; pass++) {
      canvas.width = width; canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Tu navegador no puede procesar esta imagen.');
      ctx.imageSmoothingQuality = 'high';
      // Fondo neutro para transparencia: una foto de producto debe conservar legibilidad.
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, width, height);
      ctx.drawImage(image, 0, 0, width, height);
      for (const quality of [0.86, 0.76, 0.65, 0.55]) {
        let blob = await encodeImage(canvas, format, quality);
        if (format === 'image/webp' && blob.type !== 'image/webp') {
          format = 'image/jpeg';
          blob = await encodeImage(canvas, format, quality);
        }
        if (blob.type !== 'image/webp' && blob.type !== 'image/jpeg') throw new Error('No se pudo generar una foto compatible.');
        best = blob; bestWidth = width; bestHeight = height;
        if (blob.size <= PHOTO_TARGET_BYTES) break;
      }
      if (best && best.size <= PHOTO_TARGET_BYTES) break;
      width = Math.max(1, Math.floor(width * 0.82)); height = Math.max(1, Math.floor(height * 0.82));
    }
    if (!best || best.size > PHOTO_MAX_UPLOAD) throw new Error('No se pudo reducir la foto a menos de 3 MB. Prueba otra.');
    // Si ya era WebP y cabe en el mismo tamano, conservar el original cuando pese menos.
    if (input.type === 'image/webp' && input.size < best.size && input.size <= PHOTO_TARGET_BYTES &&
        image.naturalWidth === bestWidth && image.naturalHeight === bestHeight) {
      best = input;
    }
    const extension = best.type === 'image/webp' ? 'webp' : 'jpg';
    const name = (input.name.replace(/\.[^.]+$/, '') || 'promocion') + '.' + extension;
    return { file: new File([best], name, { type: best.type }), originalBytes: input.size, width: bestWidth, height: bestHeight };
  } finally {
    URL.revokeObjectURL(url);
    canvas.width = 0; canvas.height = 0;
  }
}
