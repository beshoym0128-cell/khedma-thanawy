import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export const Route = createFileRoute('/reset-password')({
  head: () => ({ meta: [{ title: 'باسورد جديد — خدمة إعدادي وثانوي' }] }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [state, setState] = useState<'checking' | 'ready' | 'invalid'>('checking');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // the link signs the person in (recovery session) as the page loads
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => { if (event === 'PASSWORD_RECOVERY' || session) setState('ready'); });
    const timer = setTimeout(async () => {
      const { data } = await supabase.auth.getSession();
      setState(data.session ? 'ready' : 'invalid');
    }, 1500);
    return () => { sub.subscription.unsubscribe(); clearTimeout(timer); };
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) { toast.error('الباسورد 8 حروف أو أرقام على الأقل'); return; }
    if (password !== confirm) { toast.error('الباسوردين مش متطابقين'); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success('تم تغيير الباسورد');
    navigate({ to: '/home', replace: true });
  }

  return (
    <div dir="rtl" className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 px-5 py-10">
      <h1 className="text-2xl font-black">باسورد جديد</h1>
      {state === 'checking' && <p className="text-muted-foreground">جاري التحقق من اللينك…</p>}
      {state === 'invalid' && <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">اللينك منتهي أو اتفتح قبل كده. اطلب لينك جديد من الأدمن أو من «نسيت الباسورد» في صفحة الدخول.</p>}
      {state === 'ready' && (
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="np">الباسورد الجديد</Label><Input id="np" type="password" dir="ltr" minLength={8} required disabled={busy} value={password} onChange={(e) => setPassword(e.target.value)} /></div>
          <div className="space-y-1.5"><Label htmlFor="cp">تأكيد الباسورد</Label><Input id="cp" type="password" dir="ltr" minLength={8} required disabled={busy} value={confirm} onChange={(e) => setConfirm(e.target.value)} /></div>
          <Button type="submit" variant="hero" size="lg" className="w-full" disabled={busy}>حفظ</Button>
        </form>
      )}
    </div>
  );
}
