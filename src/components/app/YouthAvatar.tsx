import { cn } from '@/lib/utils';

export function YouthAvatar({ youth, large = false }: { youth: { id: string; full_name: string }; large?: boolean }) {
  return <span aria-hidden="true" className={cn('grid shrink-0 place-items-center overflow-hidden rounded-full bg-secondary font-bold', large ? 'size-24 text-3xl' : 'size-11')}>
    {youth.full_name.trim().charAt(0)}
  </span>;
}
