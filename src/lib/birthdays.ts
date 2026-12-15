export type BirthdayWhen = "today" | "tomorrow" | "week";

/** Next occurrence of a birthday (yyyy-mm-dd) on/after `from` (local date). Feb 29 falls on Feb 28 in non-leap years. */
export function nextBirthday(birth: string, from = new Date()): Date {
  const [, mm, dd] = birth.split("-").map(Number) as [number, number, number];
  const base = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const make = (y: number) => {
    const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    const day = mm === 2 && dd === 29 && !leap ? 28 : dd;
    return new Date(y, mm - 1, day);
  };
  let n = make(base.getFullYear());
  if (n < base) n = make(base.getFullYear() + 1);
  return n;
}

export function daysUntilBirthday(birth: string, from = new Date()): number {
  const base = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  return Math.round((nextBirthday(birth, from).getTime() - base.getTime()) / 86400000);
}

export function birthdayWhen(birth: string | null, from = new Date()): BirthdayWhen | null {
  if (!birth) return null;
  const { start, end } = birthdayWeek(from);
  const occurrence = nextBirthday(birth, start);
  if (occurrence > end) return null;
  const n = Math.round(
    (occurrence.getTime() - new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime()) / 86400000,
  );
  return n === 0 ? "today" : n === 1 ? "tomorrow" : "week";
}

export function ageOn(birth: string, on: Date) {
  return on.getFullYear() - Number(birth.slice(0, 4));
}

export function formatBirthday(birth: string) {
  const [, m, d] = birth.split("-").map(Number) as [number, number, number];
  return new Date(2000, m - 1, d).toLocaleDateString("ar-EG", { day: "numeric", month: "long" });
}

/** يرجع dd/mm للجميع، ويرجع dd/mm/yyyy للمبرمج وأمين عام القطاع فقط */
export function formatBirthDateShortOrFull(
  birth: string | null | undefined,
  viewerRole?: string | null,
): string {
  if (!birth) return "";
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(birth.trim());
  if (!isoMatch) return birth.trim();
  const [, yyyy, mm, dd] = isoMatch;
  const showFullYear = viewerRole === "developer" || viewerRole === "sector_lead";
  return showFullYear ? `${dd}/${mm}/${yyyy}` : `${dd}/${mm}`;
}

export function greeting(name: string) {
  const first = name.split(" ")[0];
  return `كل سنة وانت طيب يا ${first} 🎉🎂\nربنا يفرح قلبك ويبارك سنتك الجديدة، وتكون مليانة نعمة وفرح. بنحبك جداً! ❤️\n— خدمة إعدادي وثانوي`;
}

export function birthdayWeek(from = new Date()) {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 1) % 7));
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  return { start, end };
}
