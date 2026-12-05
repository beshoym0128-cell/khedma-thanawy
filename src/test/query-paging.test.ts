import { expect, it } from 'vitest';
import { collectRows } from '@/lib/query-paging';
it('does not silently truncate lists at 1000 and requests bounded pages', async () => {
  const calls: number[][] = [];
  const rows = Array.from({ length: 1001 }, (_, id) => ({ id }));
  const result = await collectRows((from, to) => { calls.push([from, to]); return Promise.resolve({ data: rows.slice(from, to + 1), error: null }); });
  expect(result.length).toBe(1001);
  expect(result.at(-1)?.id).toBe(1000);
  expect(calls).toEqual([[0, 999], [1000, 1999]]);
});
