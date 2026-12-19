import { useEffect, useState } from "react";

/**
 * زي useState بالظبط، لكن بيحفظ القيمة في sessionStorage عشان لما ترجع للصفحة
 * (زرار الرجوع بعد ما تدخل على شخص مثلاً) الفلاتر والبحث يفضلوا زي ما سيبتهم.
 * بتتمسح لما تقفل التطبيق/التاب.
 */
export function usePersistedState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);

  // أول ما الصفحة تفتح: نقرأ القيمة المحفوظة (لو موجودة)
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(key);
      if (raw !== null) setValue(JSON.parse(raw) as T);
    } catch {
      /* التخزين مش متاح: نكمل بالقيمة الافتراضية */
    }
    setReady(true);
  }, [key]);

  // بعد القراءة بس: نحفظ أي تغيير (عشان القيمة الافتراضية ما تمسحش المحفوظة)
  useEffect(() => {
    if (!ready) return;
    try {
      window.sessionStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* ignore */
    }
  }, [key, value, ready]);

  return [value, setValue] as const;
}
