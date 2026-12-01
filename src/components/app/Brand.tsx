import logo from '@/assets/ministry-logo.asset.json';
import churchLogo from '@/assets/church-logo.asset.json';
import dioceseLogo from '@/assets/diocese-logo.asset.json';

export function Brand({ compact = false }: { compact?: boolean }) {
  return <div className={compact ? 'mb-4 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b pb-4 sm:gap-3' : 'flex flex-col items-center gap-4 text-center'}>
    <img src={logo.url} alt="شعار خدمة ثانوي — كنيسة العذراء والملاك ميخائيل ومطرانية شبين القناطر" className={compact ? 'size-12 shrink-0 rounded-full object-cover sm:size-16' : 'size-48 rounded-full object-cover sm:size-64'} />
    <div className={compact ? 'min-w-0 flex-1' : undefined}><p className={compact ? 'font-display text-lg font-black sm:text-xl' : 'font-display text-4xl font-black'}>خدمة ثانوي</p>
    {!compact && <p className="mt-2 text-sm text-muted-foreground">كنيسة العذراء والملاك ميخائيل<br />مطرانية شبين القناطر وتوابعها</p>}
    <p className="mt-2 break-words font-display text-sm text-primary">اذْكُرْ خَالِقَكَ فِي أَيَّامِ شَبَابِكَ</p></div>
    <div className={compact ? 'flex items-center justify-end gap-1 sm:gap-2' : 'order-first flex items-center justify-center gap-6'}>
      <img src={churchLogo.url} alt="شعار كنيسة السيدة العذراء والملاك ميخائيل" title="كنيسة السيدة العذراء والملاك ميخائيل" className={compact ? 'size-10 shrink-0 rounded-full object-contain sm:size-12' : 'size-20 rounded-full object-contain'} />
      <img src={dioceseLogo.url} alt="شعار مطرانية شبين القناطر وتوابعها" title="مطرانية شبين القناطر وتوابعها" className={compact ? 'size-10 shrink-0 rounded-full object-contain sm:size-12' : 'size-20 rounded-full object-contain'} />
    </div>
  </div>;
}