import { useId } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { GRADES } from '@/lib/attendance';
import { SECTORS, SECTOR_LABEL, gradeLabelForSector, type SectorKey } from '@/lib/ministry';
import type { YouthForm } from '@/lib/editing';

export function YouthFields({
  form,
  onChange,
  servants,
  fullAccess,
  canChangeSector = fullAccess,
  canChangeGrade = fullAccess,
}: {
  form: YouthForm;
  onChange: (form: YouthForm) => void;
  servants: { id: string; full_name: string; email: string | null }[];
  fullAccess: boolean;
  canChangeSector?: boolean;
  canChangeGrade?: boolean;
}) {
  const prefix = useId();
  const field = (key: keyof YouthForm, label: string, type = 'text') => <div className="space-y-1"><Label htmlFor={`${prefix}-${key}`}>{label}</Label>
    <Input id={`${prefix}-${key}`} type={type} required={key === 'full_name'} dir={['phone', 'parent_phone', 'national_id', 'birth_date'].includes(key) ? 'ltr' : 'rtl'} inputMode={key === 'national_id' ? 'numeric' : undefined}
      value={form[key] ?? ''} onChange={(e) => onChange({ ...form, [key]: e.target.value })} /></div>;
  return <div className="space-y-3">
    {field('full_name', 'الاسم الكامل')}
    <div className="grid gap-3 sm:grid-cols-2">{field('phone', 'موبايل المخدوم', 'tel')}{field('parent_phone', 'موبايل ولي الأمر', 'tel')}</div>
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1"><Label htmlFor={`${prefix}-sector`}>القطاع</Label><select id={`${prefix}-sector`} disabled={!canChangeSector} className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm disabled:opacity-60" value={form.sector ?? ''} onChange={(e) => { const sector = (e.target.value || form.sector) as SectorKey; onChange({ ...form, sector }); }}><option value="">اختر القطاع</option>{SECTORS.map((s) => <option key={s} value={s}>{SECTOR_LABEL[s]}</option>)}</select></div>
      <div className="space-y-1"><Label htmlFor={`${prefix}-grade`}>المرحلة</Label><select id={`${prefix}-grade`} disabled={!canChangeGrade} className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm disabled:opacity-60" value={form.grade} onChange={(e) => { const grade = GRADES.find((g) => g === e.target.value); if (grade) onChange({ ...form, grade }); }}>{GRADES.map((g) => <option key={g} value={g}>{gradeLabelForSector(g, form.sector)}</option>)}</select></div>
    </div>
    <div className="space-y-1"><Label htmlFor={`${prefix}-servant`}>الخادم المسؤول</Label><select id={`${prefix}-servant`} disabled={!fullAccess} className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm disabled:opacity-60" value={form.servant_id} onChange={(e) => onChange({ ...form, servant_id: e.target.value })}><option value="">بدون خادم</option>{servants.map((s) => <option key={s.id} value={s.id}>{s.full_name || s.email}</option>)}</select></div>
    {field('birth_date', 'تاريخ الميلاد (اختياري)', 'date')}
    {field('national_id', 'الرقم القومي (اختياري — 14 رقماً)')}
    {field('confession_father', 'أب الاعتراف')}
    {field('address', 'العنوان بالتفصيل')}
    <div className="space-y-1"><Label htmlFor={`${prefix}-notes`}>ملاحظات الافتقاد</Label><Textarea id={`${prefix}-notes`} rows={3} value={form.notes} onChange={(e) => onChange({ ...form, notes: e.target.value })} /></div>
  </div>;
}