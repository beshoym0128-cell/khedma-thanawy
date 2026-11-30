import logo from '@/assets/ministry-logo.asset.json';

export function Brand({ compact = false }: { compact?: boolean }) {
  return <div className={compact ? 'mb-4 flex items-center gap-3 border-b pb-4' : 'flex flex-col items-center gap-4 text-center'}>
    <img src={logo.url} alt="شعار خدمة ثانوي — كنيسة العذراء والملاك ميخائيل ومطرانية شبين القناطر" className={compact ? 'size-16 shrink-0 rounded-full object-cover' : 'size-48 rounded-full object-cover sm:size-64'} />
    <div><p className={compact ? 'font-display text-xl font-black' : 'font-display text-4xl font-black'}>خدمة ثانوي</p>
    {!compact && <p className="mt-2 text-sm text-muted-foreground">كنيسة العذراء والملاك ميخائيل<br />مطرانية شبين القناطر وتوابعها</p>}
    <p className="mt-2 font-display text-sm text-primary">اذْكُرْ خَالِقَكَ فِي أَيَّامِ شَبَابِكَ</p></div>
  </div>;
}