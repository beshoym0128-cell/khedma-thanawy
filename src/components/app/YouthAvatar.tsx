import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';

export function YouthAvatar({ youth, large = false }: { youth: { id: string; full_name: string; photo_path?: string | null }; large?: boolean }) {
  const path = youth.photo_path;
  const { data: url } = useQuery({ queryKey: ['youth-photo', path], enabled: !!path, staleTime: 240000,
    queryFn: async () => {
      if (!path) return null;
      const { data, error } = await supabase.storage.from('youth-photos').createSignedUrl(path, 300);
      if (error) throw error;
      return data.signedUrl;
    }, refetchInterval: 240000 });
  return <span className={cn('grid shrink-0 place-items-center overflow-hidden rounded-full bg-secondary font-bold', large ? 'size-24 text-3xl' : 'size-11')}>
    {url ? <img src={url} alt={youth.full_name} loading="lazy" decoding="async" className="size-full object-cover" /> : youth.full_name.charAt(0)}
  </span>;
}