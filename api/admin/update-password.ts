import { createClient } from '@supabase/supabase-js';
import { randomInt } from 'node:crypto';

// POST /api/admin/update-password  body: { userId }  (admins only)
// Generates a random new password, sets it, and returns it ONCE so the admin can hand it over.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'; // no look-alike characters
function generatePassword(length = 10) {
  return Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
}

export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const url = process.env['SUPABASE_URL'] || process.env['VITE_SUPABASE_URL'];
  const serviceKey = process.env['SUPABASE_SERVICE_ROLE_KEY'];
  if (!url || !serviceKey) return res.status(500).json({ error: 'إعدادات السيرفر ناقصة (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)' });
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  const token = String(req.headers['authorization'] || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'سجّل دخول الأول' });
  const { data: caller, error: callerError } = await admin.auth.getUser(token);
  if (callerError || !caller.user) return res.status(401).json({ error: 'الجلسة منتهية، سجّل دخول تاني' });

  const { data: role, error: roleError } = await admin.from('user_roles').select('role').eq('user_id', caller.user.id).eq('role', 'admin').maybeSingle();
  if (roleError) return res.status(500).json({ error: 'تعذر التحقق من الصلاحية' });
  if (!role) return res.status(403).json({ error: 'الصلاحية دي لأمين الخدمة بس' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body ?? {};
  const userId = typeof body.userId === 'string' ? body.userId : '';
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return res.status(400).json({ error: 'حساب غير صحيح' });

  const password = generatePassword();
  const { error } = await admin.auth.admin.updateUserById(userId, { password });
  if (error) return res.status(400).json({ error: error.message });
  return res.status(200).json({ password });
}
