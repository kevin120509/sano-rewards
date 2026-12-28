import { describe, it, expect } from 'vitest';
import { needsPasswordSetup } from '../src/domain/signup';
describe('required password setup for authenticated customers and staff', () => {
  it('offers any confirmed user without a password', () => {
    expect(needsPasswordSetup(false,false)).toBe(true);
    expect(needsPasswordSetup(undefined,false)).toBe(true);
  });
  it('never prompts if password exists or server status is unknown; old opt-out no longer bypasses setup', () => {
    expect(needsPasswordSetup(false,true)).toBe(false);
    expect(needsPasswordSetup(true,false)).toBe(true);
    expect(needsPasswordSetup(false,null)).toBe(false);
  });
});