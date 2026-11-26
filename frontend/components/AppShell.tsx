"use client";

import { ArrowLeft, FileText, Home, LayoutGrid, LogOut, ScanLine, WifiOff } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { domAnimation, LazyMotion, m, MotionConfig } from "motion/react";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { locales, type Locale } from "@/i18n/routing";
import { api, ApiError, type Me } from "@/lib/api";
import { flushAlerts } from "@/lib/offline";

const LOCALE_NAMES: Record<Locale, string> = { en: "English", es: "Español", bn: "বাংলা", ht: "Kreyòl", ar: "العربية" };

type MeState = { me: Me | null; reload: () => Promise<void> };
const MeContext = createContext<MeState>({ me: null, reload: async () => {} });
export const useMe = () => useContext(MeContext);

export function LocaleSwitcher() {
  const t = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="sr-only">{t("language")}</span>
      <select
        className="input min-h-11 w-auto py-1"
        value={locale}
        aria-label={t("language")}
        onChange={(e) => {
          const next = e.target.value as Locale;
          void api("/me/locale", { method: "PUT", json: { locale: next } }).catch(() => undefined);
          router.replace(pathname, { locale: next });
        }}
      >
        {locales.map((l) => <option key={l} value={l} lang={l}>{LOCALE_NAMES[l]}</option>)}
      </select>
    </label>
  );
}

const STAFF = ["caseworker", "accredited_rep", "attorney"];

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => { window.removeEventListener("online", cb); window.removeEventListener("offline", cb); };
}

export function AppShell({ children, publicPage = false }: { children: ReactNode; publicPage?: boolean }) {
  const t = useTranslations("common");
  const tn = useTranslations("pro");
  const router = useRouter();
  const pathname = usePathname();
  const [me, setMe] = useState<Me | null>(null);
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);

  const reload = useCallback(async () => {
    try {
      setMe(await api<Me>("/me"));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401 && !publicPage) router.replace("/login");
    }
  }, [publicPage, router]);

  useEffect(() => {
    api<Me>("/me").then(setMe).catch((e) => {
      if (e instanceof ApiError && e.status === 401 && !publicPage) router.replace("/login");
    });
  }, [publicPage, router]);
  useEffect(() => {
    const on = () => { void flushAlerts(); };
    window.addEventListener("online", on);
    return () => window.removeEventListener("online", on);
  }, []);

  const isStaff = me && STAFF.includes(me.role);
  const isImmigrant = me?.role === "immigrant";
  const homeHref = isStaff ? "/pro" : me?.role === "recruiter" ? "/employer" : me ? "/home" : "/";
  const showBack = !["/", "/home", "/pro", "/employer"].includes(pathname);
  // A link opened directly has no in-app history, so fall back to the right home.
  const goBack = () => (window.history.length > 1 ? router.back() : router.push(homeHref));

  async function signOut() {
    await api("/auth/logout", { method: "POST" }).catch(() => undefined);
    router.replace("/login");
  }

  return (
    <MeContext.Provider value={{ me, reload }}>
      <a className="skip" href="#main">{t("skip")}</a>
      <header className="no-print border-b border-line bg-surface">
        <div className={`mx-auto flex min-h-16 flex-wrap items-center justify-between gap-3 px-4 ${isStaff ? "max-w-7xl" : "max-w-3xl"}`}>
          <div className="flex items-center gap-1">
            {showBack && (
              <button className="btn btn-quiet min-h-11 px-3" onClick={goBack}>
                <ArrowLeft className="icon-sm mirror" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">{t("back")}</span>
              </button>
            )}
            <Link href={homeHref} className="text-[1.375rem] font-bold text-ink no-underline">
              Rootline
            </Link>
          </div>
          {isStaff && (
            <nav aria-label="Pro" className="flex gap-1">
              <Link className={`btn min-h-11 ${pathname === "/pro" ? "btn-primary" : "btn-quiet"}`} href="/pro">{tn("queue")}</Link>
              <Link className={`btn min-h-11 ${pathname.startsWith("/pro/policy") ? "btn-primary" : "btn-quiet"}`} href="/pro/policy">{tn("policy")}</Link>
            </nav>
          )}
          <div className="flex items-center gap-2">
            <LocaleSwitcher />
            {me && (
              <button className="btn btn-quiet min-h-11 px-3" onClick={signOut}>
                <LogOut className="icon-sm mirror" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">{t("signOut")}</span>
              </button>
            )}
          </div>
        </div>
      </header>
      {!online && (
        <div role="status" className="flex items-center gap-2 border-b border-caution bg-caution-tint px-4 py-2 text-sm">
          <WifiOff className="icon-sm text-caution" aria-hidden="true" />
          {t("offline")}
        </div>
      )}
      <main id="main" className={`mx-auto px-4 pb-32 pt-6 ${isStaff ? "max-w-7xl" : "max-w-3xl"}`}>
        <MotionConfig reducedMotion="user">
          <LazyMotion features={domAnimation}>
            {/* Screen change: a short fade and rise (owner decision, DESIGN.md Motion). */}
            <m.div key={pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: "easeOut" }}>
              {children}
            </m.div>
          </LazyMotion>
        </MotionConfig>
      </main>
      {isImmigrant && <BottomNav />}
    </MeContext.Provider>
  );
}

function BottomNav() {
  const t = useTranslations("common");
  const tn = useTranslations("nav");
  const pathname = usePathname();
  const items = [
    { href: "/home", label: t("home"), icon: Home },
    { href: "/documents", label: t("documents"), icon: FileText },
    { href: "/scan", label: tn("scan"), icon: ScanLine },
    { href: "/more", label: t("more"), icon: LayoutGrid },
  ];
  return (
    <nav aria-label={t("more")} className="no-print fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface">
      <ul className="mx-auto grid max-w-3xl grid-cols-4">
        {items.map(({ href, label, icon: Icon }) => {
          const active = pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`grid min-h-16 place-items-center gap-0.5 px-1 py-2 text-center text-[13px] font-semibold no-underline ${active ? "text-harbour" : "text-ink-soft"}`}
              >
                <Icon className="icon" aria-hidden="true" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
