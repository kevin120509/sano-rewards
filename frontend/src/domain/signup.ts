import type { LoyaltyApi } from '../data/port';
import { normalizePhone } from './card';

/** Only authenticated accounts can be inspected. An existing membership is never overwritten. */
export async function completeVerifiedSignup(api: Pick<LoyaltyApi, 'myRole'|'myCard'|'getProfile'|'updateProfile'|'registerCustomer'>, token: string | null): Promise<'existing'|'created'|'staff'|'complete'> {
  if (await api.myRole()) return 'staff';
  const current = await api.myCard();
  if (current) return 'existing';
  const profile = await api.getProfile();
  const name = profile?.full_name?.trim();
  const phone = normalizePhone(profile?.phone ?? '');
  if (!name || name.length < 2 || !phone) return 'complete';
  await api.updateProfile({full_name:name,phone});
  await api.registerCustomer(token);
  return 'created';
}


/** Require password setup for authenticated users confirmed to have no password. */
export function needsPasswordSetup(_dismissed: boolean | undefined, hasPassword: boolean | null): boolean {
  return hasPassword === false;
}