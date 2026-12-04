import { useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Bound mounted cards while retaining search over the complete permitted result set. Key by search/filter to reset. */
export function PagedList<T>({ items, children, pageSize = 24 }: { items: T[]; children: (item: T) => ReactNode; pageSize?: number }) {
  const [page, setPage] = useState(0);
  const pages = Math.ceil(items.length / pageSize);
  const current = Math.max(0, Math.min(page, pages - 1));
  return <>
    <ul className="space-y-2">{items.slice(current * pageSize, (current + 1) * pageSize).map(children)}</ul>
    {pages > 1 && <nav aria-label="صفحات النتائج" className="flex items-center justify-center gap-3 py-2">
      <Button size="icon" variant="outline" aria-label="الصفحة السابقة" title="الصفحة السابقة" disabled={current === 0} onClick={() => setPage(current - 1)}><ChevronRight className="size-4" /></Button>
      <span className="text-xs tabular-nums text-muted-foreground">{current + 1} / {pages} • {items.length} نتيجة</span>
      <Button size="icon" variant="outline" aria-label="الصفحة التالية" title="الصفحة التالية" disabled={current + 1 >= pages} onClick={() => setPage(current + 1)}><ChevronLeft className="size-4" /></Button>
    </nav>}
  </>;
}
