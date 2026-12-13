import { createClient } from '@supabase/supabase-js';

// GET /api/admin/users : admins only. Returns every account (email, name, role, last sign-in).
export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const url = process.env['SUPABASE_URL'] || process.env['VITE_SUPABASE_URL'];
  const serviceKey = process.env['SUPABASE_SERVICE_ROLE_KEY'];
  if (!url || !serviceKey) return res.status(500).json({ error: 'إعدادات السيرفر ناقصة (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)' });
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  // 1) who is calling? (token sent by the app)
  const token = String(req.headers['authorization'] || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'سجّل دخول الأول' });
  const { data: caller, error: callerError } = await admin.auth.getUser(token);
  if (callerError || !caller.user) return res.status(401).json({ error: 'الجلسة منتهية، سجّل دخول تاني' });

  // 2) is the caller an admin?
  const { data: role, error: roleError } = await admin.from('user_roles').select('role').eq('user_id', caller.user.id).eq('role', 'admin').maybeSingle();
  if (roleError) return res.status(500).json({ error: 'تعذر التحقق من الصلاحية' });
  if (!role) return res.status(403).json({ error: 'الصفحة دي لأمين الخدمة بس' });

  // 3) list accounts
  const [{ data: list, error }, { data: profiles }, { data: roles }] = await Promise.all([
    admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    admin.from('profiles').select('id, full_name'),
    admin.from('user_roles').select('user_id, role'),
  ]);
  if (error) return res.status(400).json({ error: error.message });
  const names = new Map((profiles ?? []).map((p: any) => [p.id, p.full_name]));
  const rank: Record<string, number> = { admin: 3, supervisor: 2, servant: 1 };
  const users = list.users.map((u: any) => {
    const mine = (roles ?? []).filter((r: any) => r.user_id === u.id).map((r: any) => r.role as string);
    return {
      id: u.id,
      email: u.email ?? '',
      name: names.get(u.id) || u.user_metadata?.full_name || 'بدون اسم',
      role: mine.sort((a, b) => (rank[b] ?? 0) - (rank[a] ?? 0))[0] ?? 'servant',
      last_sign_in: u.last_sign_in_at ?? null,
      created_at: u.created_at,
    };
  });
  return res.status(200).json({ users });
}
