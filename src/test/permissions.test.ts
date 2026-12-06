import { describe, expect, it } from 'vitest';
import { hasGlobalAccess } from '@/lib/queries';
import { canManageSession, canViewStage, normalizeNationalId } from '@/lib/ministry';
describe('role and national ID rules', () => {
  it('new accounts default to no global access and only Admin grants it', () => {
    expect(hasGlobalAccess([])).toBe(false);
    expect(hasGlobalAccess(['servant'])).toBe(false);
    expect(hasGlobalAccess(['supervisor'])).toBe(false);
    expect(hasGlobalAccess(['admin'])).toBe(true);
  });
  it('only the coordinator can manage attendance sessions and staff attendance', () => {
    expect(canManageSession({ isAdmin: true })).toBe(true);
    expect(canManageSession({ isAdmin: false })).toBe(false);
    expect(canManageSession(null)).toBe(false);
  });
  it('servants read their assigned stage, while full-access staff read all stages', () => {
    expect(canViewStage({ hasFullAccess: false, stage: '1st' }, '1st')).toBe(true);
    expect(canViewStage({ hasFullAccess: false, stage: '1st' }, '2nd')).toBe(false);
    expect(canViewStage({ hasFullAccess: true, stage: null }, '3rd')).toBe(true);
  });
  it('requires exactly 14 national ID digits when provided', () => {
    expect(normalizeNationalId('٣٠٠٠١٠١٠١٢٣٤٥٦')).toBe('30001010123456');
    expect(() => normalizeNationalId('1234567890123')).toThrow();
    expect(() => normalizeNationalId('123456789012345')).toThrow();
    expect(() => normalizeNationalId('1234567890123x')).toThrow();
    expect(normalizeNationalId('')).toBeNull();
  });
});
