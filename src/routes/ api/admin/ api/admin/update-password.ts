import { createClient } from '@supabase/supabase-js';

export async function POST(request: Request) {
  try {
    const { email, newPassword } = await request.json();

    if (!email || !newPassword) {
      return new Response(
        JSON.stringify({ error: 'برجاء إدخال البريد الإلكتروني وكلمة السر الجديدة.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = process.env.SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(
        JSON.stringify({ error: 'إعدادات Supabase غير مكتملة على السيرفر.' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const normalizedEmail = String(email).trim().toLowerCase();
    const { data: usersData, error: listError } = await supabaseAdmin.auth.admin.listUsers();

    if (listError) {
      return new Response(
        JSON.stringify({ error: listError.message || 'تعذر البحث عن المستخدم.' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const targetUser = usersData?.users?.find(
      (u) => (u.email || '').toLowerCase() === normalizedEmail
    );

    if (!targetUser) {
      return new Response(
        JSON.stringify({ error: 'لم يتم العثور على مستخدم بهذا البريد الإلكتروني.' }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
      targetUser.id,
      { password: newPassword }
    );

    if (updateError) {
      return new Response(
        JSON.stringify({ error: updateError.message || 'فشل تحديث كلمة السر.' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ message: 'تم تحديث كلمة السر بنجاح.' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || 'حدث خطأ غير متوقع.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
