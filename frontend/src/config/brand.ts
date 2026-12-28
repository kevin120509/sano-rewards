/** Datos de marca del negocio (un proyecto = un negocio). Tomados de la tarjeta física de Sano Bistro. */
export const BRAND = {
  businessName: 'Sano Bistro Café',
  logoTop: 'sano',
  logoBottom: 'bistro',
  logoSub: 'CAFÉ',
  programName: 'Familia Sano Bistro',
  handle: '@sanobistro',
  phone: '999 530 5545',
  address: 'Calle 77 (antes 27) No. 8E x 44 y 46, Col. Ismael García, C.P. 97320, Progreso, Yucatán',
  mapsUrl: 'https://maps.app.goo.gl/pqYhcFsM9sp54EVFA',
  /** Dirección pública de la app: la usan los QR que descarga la dueña (aunque se abra el panel en localhost). */
  publicUrl: 'https://sano-rewards-real.vercel.app',
  /** Se muestra si la BD aún no tiene premio configurado para el grupo. */
  fallbackReward: 'un premio de cortesía',
  finePrint: 'Válida por 30 días · 1 visita por día · Personal e intransferible',
} as const;

/** Nombre público de la membresía general; conserva el prefijo C y su QR existente. */
export const FAMILY_NAME = 'Familia Sano Bistro';

/** Compatibilidad visual con el nombre anterior mientras se actualiza el grupo en la BD. */
export function displayGroupName(name: string, prefix: string): string {
  return prefix === 'C' && name.trim().toLowerCase() === 'cliente consentido' ? FAMILY_NAME : name;
}

/** Dígitos del código que manda Supabase por correo (Auth → Email → "Email OTP Length"). Debe coincidir. */
export const OTP_LENGTH = 8;

/** Avisos push al cliente. Activar (true) cuando exista backend que envíe los avisos. */
export const PUSH_ENABLED = false;
