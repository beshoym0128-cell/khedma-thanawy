import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export const Route = createFileRoute('/admin')({
  component: AdminPage,
});

interface AdminUser {
  id: string;
  email?: string;
  name: string;
  last_sign_in?: string;
}

function AdminPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState('');
  const [passwords, setPasswords] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [status, setStatus] = useState<{ text: string; ok: boolean } | null>(null);

  const loadUsers = async () => {
    setLoading(true);
    setStatus(null);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .order('full_name', { ascending: true });

      if (error) throw error;

      const mappedUsers: AdminUser[] = (data || []).map((row: any) => ({
        id: row.id,
        email: row.email || '',
        name: row.full_name || 'بدون اسم',
      }));

      setUsers(mappedUsers);
    } catch (err: any) {
      setStatus({ text: err.message || 'حدث خطأ أثناء تحميل المستخدمين', ok: false });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleUpdatePassword = async (user: AdminUser) => {
    const newPassword = passwords[user.id]?.trim() || '';
    if (newPassword.length < 6) {
      setStatus({ text: 'كلمة السر لازم تكون 6 أحرف أو أرقام على الأقل', ok: false });
      return;
    }

    setUpdatingId(user.id);
    setStatus(null);

    try {
      // مؤقتاً: يحتاج Edge/Backend Function داخل Lovable Cloud لتغيير كلمة سر مستخدم آخر
      setStatus({
        text: 'جلب المستخدمين شغال من profiles، ولتغيير الباسورد هنربطها بدالة داخل Lovable Cloud.',
        ok: false,
      });
    } catch (err: any) {
      setStatus({ text: err.message || 'حدث خطأ أثناء التحديث', ok: false });
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = search.toLowerCase();
    return (
      u.name?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.id?.toLowerCase().includes(q)
    );
  });

  return (
    <div dir="rtl" style={{ padding: '20px', maxWidth: '640px', margin: '0 auto', fontFamily: 'sans-serif' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <h1 style={{ margin: 0, fontSize: '22px' }}>لوحة تحكم الأدمن</h1>
        <button
          type="button"
          onClick={loadUsers}
          style={{ padding: '8px 14px', cursor: 'pointer', borderRadius: '6px', border: '1px solid #ccc' }}
        >
          تحديث القائمة
        </button>
      </div>

      {status && (
        <div
          style={{
            padding: '10px 14px',
            marginBottom: '14px',
            borderRadius: '8px',
            fontWeight: 'bold',
            backgroundColor: status.ok ? '#dcfce7' : '#fee2e2',
            color: status.ok ? '#166534' : '#991b1b',
          }}
        >
          {status.text}
        </div>
      )}

      <input
        type="text"
        placeholder="ابحث بالاسم أو الإيميل أو ID..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{ width: '100%', padding: '10px', marginBottom: '16px', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }}
      />

      {loading ? (
        <p>جاري تحميل المستخدمين...</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {filteredUsers.map((user) => (
            <div
              key={user.id}
              style={{
                border: '1px solid #ddd',
                borderRadius: '10px',
                padding: '14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div>
                <div style={{ fontWeight: 'bold' }}>{user.name}</div>
                <div style={{ fontSize: '13px', color: '#555' }} dir="ltr">
                  {user.email || 'بدون إيميل'}
                </div>
                <div style={{ fontSize: '11px', color: '#888' }} dir="ltr">
                  ID: {user.id}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  type="password"
                  placeholder="كلمة السر الجديدة (6+ أحرف)"
                  value={passwords[user.id] || ''}
                  onChange={(e) => setPasswords((prev) => ({ ...prev, [user.id]: e.target.value }))}
                  style={{ flex: 1, padding: '8px 10px', borderRadius: '6px', border: '1px solid #ccc' }}
                  dir="ltr"
                />
                <button
                  type="button"
                  disabled={updatingId === user.id}
                  onClick={() => handleUpdatePassword(user)}
                  style={{
                    padding: '8px 16px',
                    backgroundColor: '#16a34a',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: updatingId === user.id ? 'not-allowed' : 'pointer',
                    opacity: updatingId === user.id ? 0.6 : 1,
                  }}
                >
                  {updatingId === user.id ? 'جاري...' : 'تحديث كلمة السر'}
                </button>
              </div>
            </div>
          ))}

          {filteredUsers.length === 0 && <p>لا يوجد مستخدمون مطابقون للبحث.</p>}
        </div>
      )}
    </div>
  );
}
