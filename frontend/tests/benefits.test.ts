import { describe, expect, it } from 'vitest';
import { activeBenefits } from '../src/domain/coupons';
import type { Coupon } from '../src/domain/types';

const now = new Date('2026-12-27T20:00:00Z');
const base: Coupon = { id: 'ready', kind: 'bakery', status: 'available', issued_at: '2026-12-26T20:00:00Z', valid_from: '2026-12-26', expires_at: '2027-01-10T20:00:00Z', redeemed_at: null };

describe('beneficios del cliente', () => {
  it('muestra solo premios vigentes, incluso si se habilitan manana', () => {
    expect(activeBenefits([
      base,
      { ...base, id: 'soon', kind: 'drink', valid_from: '2026-12-28' },
      { ...base, id: 'stale', expires_at: now.toISOString() },
      { ...base, id: 'used', status: 'redeemed', redeemed_at: now.toISOString() },
      { ...base, id: 'expired', status: 'expired' },
      { ...base, id: 'void', status: 'voided' },
    ], now).map((c) => c.id)).toEqual(['ready', 'soon']);
  });
  it('sin premios pendientes tiene estado vacio', () => {
    expect(activeBenefits([], now)).toEqual([]);
    expect(activeBenefits([{ ...base, status: 'redeemed' }], now)).toEqual([]);
  });
});