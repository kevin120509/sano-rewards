import { tr, dateLocale } from '../lib/i18n';
import type { Coupon, CouponKind, ProgramRules } from './types';
import { TZ } from './card';

/** Reglas por defecto (PDF de la dueña, 12-oct-2026). La BD manda las reales en my_card.rules. */
export const DEFAULT_RULES: ProgramRules = {
  journey_days: 30, goal: 7, stamp_min: 65, bakery_min: 200, coldfoam_min: 250, drink_days: 15, bakery_days: 15, coldfoam_days: 15,
};

export const COUPON_INFO: Record<CouponKind, { title: string; detail: string; short: string }> = {
  drink: { title: 'Bebida gratis', short: 'Bebida', detail: 'Una bebida de hasta $98, sin compra adicional. Si cuesta más, pagas la diferencia.' },
  bakery: { title: 'Panadería gratis', short: 'Panadería', detail: 'Una pieza de panadería de la selección que indique Sano Bistro, una sola vez como bienvenida.' },
  coldfoam: { title: 'Cold foam gratis', short: 'Cold foam', detail: 'Una porción de cold foam en americano frío o latte frío (vainilla, caramelo o mocha).' },
};

/** Fecha local de Progreso en AAAA-MM-DD. */
export const todayLocal = (now: Date = new Date()): string => now.toLocaleDateString('en-CA', { timeZone: TZ });

export const fmtShort = (iso: string): string =>
  new Date(iso).toLocaleDateString(dateLocale(), { timeZone: TZ, day: 'numeric', month: 'short' }).replace('.', '');

/** El vencimiento se guarda como el instante en que termina; se muestra el último día válido. */
export const lastValidDay = (expiresAt: string): string => fmtShort(new Date(Date.parse(expiresAt) - 60_000).toISOString());

/** "2026-10-14" → "14 oct" sin brincar de día por zona horaria. */
export const fmtLocalDate = (ymd: string): string => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString(dateLocale(), { timeZone: 'UTC', day: 'numeric', month: 'short' }).replace('.', '');
};

export type CouponState = 'ready' | 'soon' | 'redeemed' | 'expired';
export function couponState(c: Coupon, now: Date = new Date()): CouponState {
  if (c.status === 'redeemed') return 'redeemed';
  if (c.status !== 'available' || Date.parse(c.expires_at) <= now.getTime()) return 'expired';
  return c.valid_from > todayLocal(now) ? 'soon' : 'ready';
}

export function couponBadge(c: Coupon, now: Date = new Date()): string {
  const st = couponState(c, now);
  if (st === 'ready') return tr('Disponible');
  if (st === 'soon') {
    const tomorrow = todayLocal(new Date(now.getTime() + 864e5));
    return c.valid_from === tomorrow ? tr('Desde mañana') : tr('Desde el {0}',fmtLocalDate(c.valid_from));
  }
  if (st === 'redeemed') return tr('Canjeado');
  return tr('Vencido');
}

/** Vencimiento exacto de la bebida: el plazo arranca al completar los sellos. */
export const rewardExpiryLabel = (iso: string): string => new Date(iso).toLocaleString(dateLocale(), { timeZone: TZ, day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
export const remainingRewardDays = (iso: string, now = new Date()): number => Math.max(0, Math.ceil((Date.parse(iso)-now.getTime())/864e5));

/** Solo premios pendientes de canje; excluye los vencidos, usados o anulados. */
export function activeBenefits(coupons: Coupon[], now: Date = new Date()): Coupon[] {
  return coupons.filter((coupon) => {
    const state = couponState(coupon, now);
    return state === 'ready' || state === 'soon';
  });
}