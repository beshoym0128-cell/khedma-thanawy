import { describe, expect, it } from 'vitest';
import { hasGlobalAccess } from '@/lib/queries';
import { canManageSession, canViewStaff, canViewYouth, normalizeNationalId } from '@/lib/ministry';

describe('role and national ID rules', () => {
  it('only developer and sector_lead grant global access across all sectors', () => {
    expect(hasGlobalAccess([])).toBe(false);
    expect(hasGlobalAccess(['servant'])).toBe(false);
    expect(hasGlobalAccess(['admin'])).toBe(false);
    expect(hasGlobalAccess(['sector_lead'])).toBe(true);
    expect(hasGlobalAccess(['developer'])).toBe(true);
  });

  it('admins, sector leads, and developers can manage attendance sessions', () => {
    expect(canManageSession({ isAdmin: true })).toBe(true);
    expect(canManageSession({ isAdmin: false })).toBe(false);
    expect(canManageSession(null)).toBe(false);
  });

  it('servants view only their assigned sector and stage, admins view their service, and global roles view all', () => {
    const servant = { hasFullAccess: false, isAdmin: false, sector: 'sec_boys' as const, stage: '1st' };
    expect(canViewYouth(servant, { grade: '1st', sector: 'sec_boys' })).toBe(true);
    expect(canViewYouth(servant, { grade: '2nd', sector: 'sec_boys' })).toBe(false);
    expect(canViewYouth(servant, { grade: '1st', sector: 'prep_boys' })).toBe(false);

    const sectorAdmin = { hasFullAccess: false, isAdmin: true, sector: 'sec_boys' as const, stage: null };
    expect(canViewYouth(sectorAdmin, { grade: '2nd', sector: 'sec_boys' })).toBe(true);
    expect(canViewYouth(sectorAdmin, { grade: '2nd', sector: 'sec_girls' })).toBe(false);

    const full = { hasFullAccess: true, isAdmin: true, sector: null, stage: null };
    expect(canViewYouth(full, { grade: '3rd', sector: 'prep_girls' })).toBe(true);
  });

  it('admins manage only staff within their service and not higher roles', () => {
    const sectorAdmin = { id: 'a1', hasFullAccess: false, isAdmin: true, sector: 'sec_boys' as const, stage: null };
    expect(canViewStaff(sectorAdmin, { id: 's1', sector: 'sec_boys', stage: '1st', role: 'servant' })).toBe(true);
    expect(canViewStaff(sectorAdmin, { id: 's2', sector: 'prep_boys', stage: '1st', role: 'servant' })).toBe(false);
    expect(canViewStaff(sectorAdmin, { id: 'lead', sector: 'sec_boys', stage: null, role: 'sector_lead' })).toBe(false);
    expect(canViewStaff(sectorAdmin, { id: 'dev', sector: null, stage: null, role: 'developer' })).toBe(false);
  });

  it('requires exactly 14 national ID digits when provided', () => {
    expect(normalizeNationalId('٣٠٠٠١٠١٠١٢٣٤٥٦')).toBe('30001010123456');
    expect(() => normalizeNationalId('1234567890123')).toThrow();
    expect(() => normalizeNationalId('123456789012345')).toThrow();
    expect(() => normalizeNationalId('1234567890123x')).toThrow();
    expect(normalizeNationalId('')).toBeNull();
  });
});
