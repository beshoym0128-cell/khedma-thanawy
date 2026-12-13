import { createFileRoute } from '@tanstack/react-router';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export const Route = createFileRoute('/admin')({
  head: () => ({ meta: [{ title: 'لوحة الأدمن — خدمة ثانوي' }] }),
  component: AdminPage,
});

type AdminUser = { id: string; email: string; name: string; role: string; last_sign_in: string | null };
const ROLE: Record<string, string> = { admin: 'أمين الخدمة', supervisor: 'مشرف عام', servant: 'خادم' };

/** Calls our server with the signed-in user's token; the server decides if they are an admin. */
async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('سجّل دخول الأول');
  const res = await fetch(path, { ...init, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` } });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || 'حصل خطأ');
  return json as T;
}

function AdminPage() {
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [issued, setIssued] = useState<{ name: string; email: string; password: string } | null>(null);

  const load = useCallback(async () => {
    setError('');
    try { setUsers((await api<{ users: AdminUser[] }>('/api/admin/users')).users); }
    catch (e) { setUsers([]); setError(e instanceof Error ? e.message : 'حصل خطأ'); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function reset(u: AdminUser) {
    if (!window.confirm(`إنشاء باسورد جديد لـ ${u.name}؟ الباسورد القديم هيتلغي.`)) return;
    setBusyId(u.id);
    try {
      const { password } = await api<{ password: string }>('/api/admin/update-password', { method: 'POST', body: JSON.stringify({ userId: u.id }) });
      setIssued({ name: u.name, email: u.email, password });
    } catch (e) { toast.error(e instanceof Error ? e.message : 'تعذر تغيير الباسورد'); }
    finally { setBusyId(null); }
  }

  const q = search.trim().toLowerCase();
  const list = (users ?? []).filter((u) => !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));

  return (
    <div dir="rtl" className="mx-auto max-w-lg space-y-4 px-4 py-6">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-black">لوحة الأدمن</h1><Button variant="outline" size="sm" onClick={load}>تحديث</Button></div>

      {issued && (
        <div role="status" className="space-y-2 rounded-2xl border-2 border-primary bg-card p-4">
          <p className="font-bold">الباسورد الجديد لـ {issued.name}</p>
          <p className="break-all text-sm text-muted-foreground" dir="ltr">{issued.email}</p>
          <p className="select-all rounded-xl bg-muted p-3 text-center text-2xl font-black tracking-wider" dir="ltr">{issued.password}</p>
          <p className="text-xs text-muted-foreground">بيظهر مرة واحدة بس. ابعته للشخص وقوله يغيّره بعد الدخول.</p>
          <div className="flex gap-2">
            <Button className="flex-1" onClick={() => { void navigator.clipboard?.writeText(issued.password).then(() => toast.success('تم النسخ')); }}>نسخ</Button>
            <Button variant="outline" onClick={() => setIssued(null)}>إخفاء</Button>
          </div>
        </div>
      )}

      {error && <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      <Input placeholder="ابحث بالاسم أو الإيميل" value={search} onChange={(e) => setSearch(e.target.value)} />
      {users === null ? <p className="text-muted-foreground">جاري التحميل…</p> : (
        <ul className="space-y-2">
          {list.map((u) => (
            <li key={u.id} className="space-y-2 rounded-2xl bg-card p-3">
              <div>
                <p className="font-bold">{u.name} <span className="text-xs font-normal text-primary">{ROLE[u.role] ?? u.role}</span></p>
                <p className="break-all text-sm text-muted-foreground" dir="ltr">{u.email || 'بدون إيميل'}</p>
                <p className="text-xs text-muted-foreground">آخر دخول: {u.last_sign_in ? new Date(u.last_sign_in).toLocaleString('ar-EG') : 'لسه ما دخلش'}</p>
              </div>
              <Button size="sm" variant="secondary" disabled={busyId === u.id} onClick={() => void reset(u)}>{busyId === u.id ? 'جاري…' : 'نسيت الباسورد — إنشاء باسورد جديد'}</Button>
            </li>
          ))}
          {users.length > 0 && list.length === 0 && <p className="text-muted-foreground">مفيش نتائج.</p>}
        </ul>
      )}
    </div>
  );
}
