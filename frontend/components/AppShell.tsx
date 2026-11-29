"use client";

import { ArrowLeft, LogOut, WifiOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { ThemeToggle } from "@/components/Chrome";
import { MotionToggle } from "@/components/MotionToggle";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { ChatFace } from "@/components/chat/Chat";
import { AppDock } from "@/components/nav/AppDock";
import { LanguageMenu } from "@/components/nav/LanguageMenu";
import { appPage, canOpen, homeFor, isStaff as staffRole } from "@/lib/access";
import { api, ApiError, type Me } from "@/lib/api";
import { stickyBar } from "@/lib/layout";
import { CRISIS_PATHS } from "@/lib/motion-pref";
import { flushAlerts } from "@/lib/offline";

type MeState = { me: Me | null; reload: () => Promise<void> };
const MeContext = createContext<MeState>({ me: null, reload: async () => {} });
export const useMe = () => useContext(MeContext);

export { LanguageMenu as LocaleSwitcher };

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

  // signed out: remember where they were going, so sign-in can say so and take them there
  const toLogin = useCallback(() => {
    const next = appPage(pathname);
    router.replace(next ? { pathname: "/login", query: { next } } : "/login");
  }, [pathname, router]);

  const reload = useCallback(async () => {
    try {
      setMe(await api<Me>("/me"));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401 && !publicPage) toLogin();
    }
  }, [publicPage, toLogin]);

  useEffect(() => {
    api<Me>("/me").then(setMe).catch((e) => {
      if (e instanceof ApiError && e.status === 401 && !publicPage) toLogin();
    });
  }, [publicPage, toLogin]);
  useEffect(() => {
    const on = () => { void flushAlerts(); };
    window.addEventListener("online", on);
    return () => window.removeEventListener("online", on);
  }, []);

  const isStaff = me && staffRole(me.role);
  const isImmigrant = me?.role === "immigrant";
  const still = CRISIS_PATHS.includes(pathname);
  const width = isStaff ? "max-w-[1200px]" : "max-w-[760px]";
  const homeHref = me ? homeFor(me.role) : "/";
  const blocked = me !== null && !canOpen(pathname, me.role);
  const showBack = !["/", "/home", "/pro", "/employer"].includes(pathname);
  // A link opened directly has no in-app history, so fall back to the right home.
  const goBack = () => (window.history.length > 1 ? router.back() : router.push(homeHref));

  // a soft light follows the pointer, or lands where a finger taps (never on crisis screens)
  useEffect(() => {
    if (still) return;
    const onMove = (e: PointerEvent) => {
      const card = (e.target as Element).closest?.<HTMLElement>(".panel");
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onMove, { passive: true });
    return () => { window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerdown", onMove); };
  }, [still]);

  async function signOut() {
    await api("/auth/logout", { method: "POST" }).catch(() => undefined);
    router.replace("/login");
  }

  return (
    <MeContext.Provider value={{ me, reload }}>
      <div className={still ? "still" : "app-screen"}>
      {!still && <div aria-hidden className="app-aurora no-print"><span /><span /><span /></div>}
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
            {me && !isImmigrant && <MotionToggle />}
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
      <main id="main" className={`mx-auto px-4 pt-6 ${isImmigrant ? "pb-48" : "pb-32"} ${width}`}>
        {/* page-in is opacity only, so fixed bars inside a page stay put */}
        <div key={pathname} className={still ? undefined : "app-enter"}>
          {blocked ? (
            <div className="panel grid justify-items-start gap-4 p-6">
              <p className="text-xl font-semibold">{t("wrongRole")}</p>
              <Link href={homeHref} className="btn btn-primary">{t("myPage")}</Link>
              <button type="button" className="btn btn-quiet" onClick={signOut}>{t("switchAccount")}</button>
            </div>
          ) : children}
        </div>
      </main>
      {isImmigrant && !blocked && <AppDock />}
      {/* /emergency has its own large button */}
      {isImmigrant && !blocked && pathname !== "/emergency" && <ChatFace />}
      </div>
    </MeContext.Provider>
  );
}
