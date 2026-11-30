import { supabase } from '@/integrations/supabase/client';

export async function uploadYouthPhoto(id: string, file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('اختر صورة JPG أو PNG أو WebP');
  if (file.size > 5 * 1024 * 1024) throw new Error('حجم الصورة يجب ألا يتجاوز 5 ميجابايت');
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `${id}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from('youth-photos').upload(path, file, { contentType: file.type });
  if (error) throw error;
  return path;
}
export async function removeYouthPhoto(path: string) {
  const { error } = await supabase.storage.from('youth-photos').remove([path]);
  return error;
}