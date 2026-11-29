"use client";

import { ArrowLeft, LogOut, WifiOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { ThemeToggle } from "@/components/Chrome";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { AppDock } from "@/components/nav/AppDock";
import { LanguageMenu } from "@/components/nav/LanguageMenu";
import { api, ApiError, type Me } from "@/lib/api";
import { stickyBar } from "@/lib/layout";
import { CRISIS_PATHS } from "@/lib/motion-pref";
import { flushAlerts } from "@/lib/offline";


type MeState = { me: Me | null; reload: () => Promise<void> };
const MeContext = createContext<MeState>({ me: null, reload: async () => {} });
export const useMe = () => useContext(MeContext);

export { LanguageMenu as LocaleSwitcher };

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
  const still = CRISIS_PATHS.includes(pathname);
  const width = isStaff ? "max-w-[1200px]" : "max-w-[760px]";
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
      <div className={still ? "still" : undefined}>
      <a className="skip" href="#main">{t("skip")}</a>
      <header className={stickyBar}>
        <div className={`mx-auto flex min-h-16 flex-wrap items-center justify-between gap-2 px-4 py-1 ${width}`}>
          <div className="flex items-center gap-1">
            {showBack && (
              <button type="button" className="nav-pill nav-back" onClick={goBack}>
                <ArrowLeft className="icon-sm mirror" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">{t("back")}</span>
              </button>
            )}
            <Link href={homeHref} className={`text-[1.375rem] font-bold text-ink no-underline ${showBack ? "hidden sm:block" : ""}`}>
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
            <ThemeToggle />
            <LanguageMenu />
            {me && (
              <button type="button" className="nav-pill nav-pill-danger" onClick={signOut}>
                <LogOut className="icon-sm mirror" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">{t("signOut")}</span>
              </button>
            )}
          </div>
        </div>
      </header>
      {!online && (
        <div role="status" className="flex items-center gap-2 border-b border-amber bg-amber-tint px-4 py-2 text-sm">
          <WifiOff className="icon-sm text-amber" aria-hidden="true" />
          {t("offline")}
        </div>
      )}
      <main id="main" className={`mx-auto px-4 pb-32 pt-6 ${width}`}>
        {/* page-in is opacity only, so fixed bars inside a page stay put */}
        <div key={pathname} className={still ? undefined : "page-in"}>{children}</div>
      </main>
      {isImmigrant && <AppDock />}
      </div>
    </MeContext.Provider>
  );
}
