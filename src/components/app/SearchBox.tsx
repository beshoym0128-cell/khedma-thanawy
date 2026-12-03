import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';

/** Arabic-insensitive name match: ignores spacing, hamza/alef forms, taa marbuta and alef maqsura. */
export function normalizeSearch(v: string) {
  return v.toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();
}
export function matchesSearch(q: string, ...fields: (string | null | undefined)[]) {
  const n = normalizeSearch(q);
  return !n || fields.some((f) => f && normalizeSearch(f).includes(n));
}
export function SearchBox({ value, onChange, placeholder = 'ابحث بالاسم أو الموبايل…' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return <div className="relative"><Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
    <Input type="search" aria-label="بحث" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="ps-9" /></div>;
}
