import { defineRouting } from "next-intl/routing";

export const locales = ["en", "es", "bn", "ht", "ar"] as const;
export type Locale = (typeof locales)[number];
export const rtlLocales: readonly Locale[] = ["ar"];

export const routing = defineRouting({ locales: [...locales], defaultLocale: "en", localePrefix: "always" });

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}
