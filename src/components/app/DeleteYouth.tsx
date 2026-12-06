import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useMe, type YouthRow } from '@/lib/queries';
import { removeYouthPhoto } from '@/lib/youth-photos';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogTrigger, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogCancel } from '@/components/ui/alert-dialog';

export function DeleteYouth({ youth, onDeleted }: { youth: YouthRow; onDeleted?: () => void }) {
  const { data: me } = useMe();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const qc = useQueryClient();
  const deletion = useMutation({ mutationFn: async () => {
    const { data: path, error } = await supabase.rpc('delete_youth_confirmed', { _id: youth.id });
    if (error) throw error;
    if (path) { const cleanupError = await removeYouthPhoto(path); if (cleanupError) toast.warning('تم حذف المخدوم؛ تعذر حذف ملف الصورة'); }
  }, onSuccess: async () => {
    await Promise.all(['youth', 'records', 'youth-photo'].map((key) => qc.invalidateQueries({ queryKey: [key] })));
    setOpen(false); toast.success('تم حذف المخدوم وسجلات حضوره'); onDeleted?.();
  }, onError: (e: Error) => setError(e.message) });
  if (!me?.hasFullAccess) return null;
  return <AlertDialog open={open} onOpenChange={(value) => { if (!deletion.isPending) { setOpen(value); setError(''); } }}>
    <AlertDialogTrigger asChild><Button variant="destructive" size="sm" aria-label={`حذف ${youth.full_name}`}><Trash2 />حذف</Button></AlertDialogTrigger>
    <AlertDialogContent dir="rtl" className="max-w-[calc(100vw-2rem)] sm:max-w-md">
      <AlertDialogTitle>حذف المخدوم نهائياً؟</AlertDialogTitle>
      <AlertDialogDescription>سيتم حذف «{youth.full_name}» وكل سجلات حضوره وصورته نهائياً. لا يمكن التراجع عن الحذف.</AlertDialogDescription>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex gap-2"><Button variant="destructive" disabled={deletion.isPending} onClick={() => deletion.mutate()}>تأكيد الحذف النهائي</Button><AlertDialogCancel disabled={deletion.isPending}>إلغاء</AlertDialogCancel></div>
    </AlertDialogContent>
  </AlertDialog>;
}