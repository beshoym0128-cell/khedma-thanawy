import { createClient } from '@supabase/supabase-js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const supabaseUrl = process.env['SUPABASE_URL'] || process.env['VITE_SUPABASE_URL'];
    const serviceRoleKey = process.env['SUPABASE_SERVICE_ROLE_KEY'];

    if (!supabaseUrl || !serviceRoleKey) {
      return res.status(500).json({ error: 'إعدادات Supabase على السيرفر ناقصة' });
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

    const { data, error } = await supabaseAdmin.auth.admin.listUsers();

    if (error) {
      return res.status(400).json({ error: error.message });
    }

    const users = data.users.map((u: any) => ({
      id: u.id,
      email: u.email,
      name: u.user_metadata?.['full_name'] || u.user_metadata?.['name'] || 'بدون اسم',
      last_sign_in: u.last_sign_in_at,
    }));

    return res.status(200).json({ users });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'خطأ في السيرفر' });
  }
}
