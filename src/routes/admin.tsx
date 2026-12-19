import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { servantsQuery, useMe } from '@/lib/queries';
import { canViewStaff } from '@/lib/ministry';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export const Route = createFileRoute('/admin')({
  head: () => ({ meta: [{ title: 'لوحة الأدمن — خدمة إعدادي وثانوي' }] }),
  component: AdminPage,
});

type Row = { id: string; full_name: string | null; email: string | null };

function AdminPage() {
  const { data: me, isLoading } = useMe();
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  // أمين الخدمة يشوف خدام خدمته بس (نفس صلاحيات باقي التطبيق)، والمبرمج وأمين القطاع يشوفوا الكل
  const staffQ = useQuery({ ...servantsQuery, enabled: !!me?.isAdmin });
  const rows: Row[] | null = staffQ.data
    ? staffQ.data.filter((s) => canViewStaff(me, s as never)).map((s) => ({ id: s.id, full_name: s.full_name, email: s.email }))
    : staffQ.isError ? [] : null;
  const error = staffQ.isError ? 'تعذّر تحميل الحسابات' : '';
  const load = () => staffQ.refetch();

  async function sendLink(r: Row) {
    if (!r.email) { toast.error('الحساب ده من غير إيميل'); return; }
    if (!window.confirm(`إرسال لينك تغيير الباسورد إلى ${r.email}؟`)) return;
    setBusyId(r.id);
    const { error } = await supabase.auth.resetPasswordForEmail(r.email, { redirectTo: `${window.location.origin}/reset-password` });
    setBusyId(null);
    if (error) toast.error(error.message); else toast.success('تم إرسال اللينك. اطلب منه يفتح الإيميل (وشوف الـ Spam).');
  }

  if (isLoading) return <p dir="rtl" className="p-6 text-muted-foreground">جاري التحميل…</p>;
  if (!me?.isAdmin) return <p dir="rtl" className="p-6 text-muted-foreground">الصفحة دي للأدمن بس. سجّل دخول بحساب الأدمن.</p>;

  const q = search.trim().toLowerCase();
  const list = (rows ?? []).filter((r) => !q || (r.full_name ?? '').toLowerCase().includes(q) || (r.email ?? '').toLowerCase().includes(q));
  return (
    <div dir="rtl" className="mx-auto max-w-lg space-y-4 px-4 py-6">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-black">لوحة الأدمن</h1><Button variant="outline" size="sm" onClick={() => void load()}>تحديث</Button></div>
      <p className="rounded-xl bg-card p-3 text-sm text-muted-foreground">اللي بيدخلوا بجوجل مالهمش باسورد، فمش بيحتاجوا ده. لو نسي حد باسورده: اضغط الزرار وهيوصله لينك على إيميله يحط منه باسورد جديد.</p>
      {error && <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      <Input placeholder="ابحث بالاسم أو الإيميل" value={search} onChange={(e) => setSearch(e.target.value)} />
      {rows === null ? <p className="text-muted-foreground">جاري التحميل…</p> : (
        <ul className="space-y-2">
          {list.map((r) => (
            <li key={r.id} className="space-y-2 rounded-2xl bg-card p-3">
              <p className="font-bold">{r.full_name || 'بدون اسم'}</p>
              <p className="break-all text-sm text-muted-foreground" dir="ltr">{r.email || 'بدون إيميل'}</p>
              <Button size="sm" variant="secondary" disabled={busyId === r.id || !r.email} onClick={() => void sendLink(r)}>{busyId === r.id ? 'جاري الإرسال…' : 'إرسال لينك تغيير الباسورد'}</Button>
            </li>
          ))}
          {rows.length > 0 && list.length === 0 && <p className="text-muted-foreground">مفيش نتائج.</p>}
        </ul>
      )}
    </div>
  );
}
