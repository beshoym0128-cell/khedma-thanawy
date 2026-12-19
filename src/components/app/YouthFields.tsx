import { useId, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { GRADES } from '@/lib/attendance';
import { SECTORS, SECTOR_LABEL, gradeLabelForSector, type SectorKey } from '@/lib/ministry';
import type { YouthForm } from '@/lib/editing';

function toDigits(v: string): string {
  return v
    .replace(/[٠-٩]/g, (c) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)))
    .replace(/[۰-۹]/g, (c) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)));
}

function isoToDisplay(iso: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

/** dd/mm/yyyy -> YYYY-MM-DD أو null لو مش صحيح */
function displayToIso(raw: string): string | null {
  const m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(toDigits(raw).trim());
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  const dt = new Date(year, month - 1, day);
  if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) return null;
  if (year < 1900 || dt > new Date()) return null;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function BirthDateField({ id, value, onValue }: { id: string; value: string; onValue: (iso: string) => void }) {
  const [text, setText] = useState(() => isoToDisplay(value));
  const invalid = text.trim() !== '' && displayToIso(text) === null;
  return <div className="space-y-1"><Label htmlFor={id}>تاريخ الميلاد (اختياري — dd/mm/yyyy)</Label>
    <Input id={id} type="text" dir="ltr" inputMode="numeric" placeholder="dd/mm/yyyy" value={text}
      onChange={(e) => { setText(e.target.value); onValue(displayToIso(e.target.value) ?? ''); }} />
    {invalid && <p className="text-xs text-destructive">الشكل لازم يكون dd/mm/yyyy، وإلا مش هيتسجل</p>}</div>;
}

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
    <BirthDateField id={`${prefix}-birth_date`} value={form.birth_date ?? ''} onValue={(iso) => onChange({ ...form, birth_date: iso })} />
    {field('national_id', 'الرقم القومي (اختياري — 14 رقماً)')}
    {field('confession_father', 'أب الاعتراف')}
    {field('address', 'العنوان بالتفصيل')}
    <div className="space-y-1"><Label htmlFor={`${prefix}-notes`}>ملاحظات الافتقاد</Label><Textarea id={`${prefix}-notes`} rows={3} value={form.notes} onChange={(e) => onChange({ ...form, notes: e.target.value })} /></div>
  </div>;
}