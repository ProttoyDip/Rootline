"use client";

import { Check, ChevronDown, Globe } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { locales, type Locale } from "@/i18n/routing";
import { api } from "@/lib/api";

const NAMES: Record<Locale, string> = { en: "English", es: "Español", bn: "বাংলা", ht: "Kreyòl", ar: "العربية" };

/** The language picker: a pill that opens a small menu. Arrow keys move, Enter picks, Escape closes. */
export function LanguageMenu() {
  const t = useTranslations("common");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const id = useId();
  const options = () => [...(root.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? [])];

  useEffect(() => {
    if (!open) return;
    options().find((o) => o.lang === locale)?.focus();
    const outside = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open, locale]);

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "Escape" && open) {
      e.stopPropagation();
      setOpen(false);
      root.current?.querySelector<HTMLButtonElement>("[aria-haspopup]")?.focus();
    }
    if (!open || !["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const list = options();
    const at = list.indexOf(document.activeElement as HTMLButtonElement);
    const next = e.key === "Home" ? 0 : e.key === "End" ? list.length - 1 : (at + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length;
    list[next]?.focus();
  }

  function pick(next: Locale) {
    setOpen(false);
    void api("/me/locale", { method: "PUT", json: { locale: next } }).catch(() => undefined);
    router.replace(pathname, { locale: next });
  }

  return (
    <div ref={root} className="lang-menu relative" onKeyDown={onKeyDown} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <button type="button" className="nav-pill" aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined}
        aria-label={`${t("language")}: ${NAMES[locale]}`} onClick={() => setOpen((o) => !o)}>
        <Globe aria-hidden size={18} />
        <span className="hidden sm:inline">{NAMES[locale]}</span>
        <span aria-hidden className="uppercase sm:hidden">{locale}</span>
        <ChevronDown aria-hidden size={15} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul id={id} role="menu" aria-label={t("language")} className="lang-list page-in">
          {locales.map((l) => (
            <li key={l} role="none">
              <button type="button" role="menuitemradio" aria-checked={l === locale} lang={l} tabIndex={-1} onClick={() => pick(l)} className="lang-option">
                <span>{NAMES[l]}</span>
                {l === locale && <Check aria-hidden size={16} />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
