export function fmtDate(locale: string, iso: string | null | undefined, withTime = false): string {
  if (!iso) return "";
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  return new Intl.DateTimeFormat(locale, withTime
    ? { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }
    : { month: "long", day: "numeric", year: "numeric", timeZone: iso.length === 10 ? undefined : "America/New_York" }).format(d);
}

export function fmtTime(locale: string, iso: string): string {
  return new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", second: "2-digit" }).format(new Date(iso));
}

export function daysUntil(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ny = (d: Date) => new Date(d.toLocaleString("en-US", { timeZone: "America/New_York" }));
  const a = ny(new Date());
  const b = ny(new Date(iso));
  a.setHours(0, 0, 0, 0);
  b.setHours(0, 0, 0, 0);
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

export function money(locale: string, n: number): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency: "USD" }).format(n);
}
