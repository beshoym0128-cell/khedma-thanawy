import { describe, expect, it } from 'vitest';
import { matchesSearch } from '@/components/app/SearchBox';
describe('search', () => {
  it('matches names ignoring hamza and taa marbuta', () => {
    expect(matchesSearch('احمد', 'أحمد سمير')).toBe(true);
    expect(matchesSearch('فاطمه', 'فاطمة')).toBe(true);
    expect(matchesSearch('مينا', 'بيشوي')).toBe(false);
  });
  it('matches phone numbers and empty query shows all', () => {
    expect(matchesSearch('0101', null, '01012345678')).toBe(true);
    expect(matchesSearch('  ', 'أي اسم')).toBe(true);
  });
});
