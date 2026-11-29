"use client";

import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { LocaleSwitcher } from "@/components/AppShell";
import { rollUnits } from "@/components/motion/text-roll";
import { Link, useRouter } from "@/i18n/navigation";
import { motionAllowed } from "@/lib/motion-pref";

/** Types the line once (under 5 s). Bangla and Arabic arrive word by word, so their shapes never break. */
function Typewriter({ text }: { text: string }) {
  const [shown, setShown] = useState<number | null>(null); // null: the whole line, as the server sends it
  useEffect(() => {
    if (!motionAllowed()) return;
    const total = rollUnits(text).length;
    let n = 0;
    const id = window.setInterval(() => {
      n += 1;
      setShown(n >= total ? null : n);
      if (n >= total) window.clearInterval(id);
    }, Math.min(110, 3000 / total));
    return () => { window.clearInterval(id); setShown(null); };
  }, [text]);
  return (
    <span className="relative inline-block">
      <span className="sr-only">{text}</span>
      {/* the invisible full line holds the space, so nothing jumps while typing */}
      <span aria-hidden className="invisible">{text}</span>
      <span aria-hidden className="absolute inset-0">
        {shown === null ? text : <>{rollUnits(text).slice(0, shown).join("")}<span>|</span></>}
      </span>
    </span>
  );
}

/** A password box with a show / hide button. */
export function PasswordField({ id, label, ...props }: { id: string; label: string } & ComponentProps<"input">) {
  const t = useTranslations("account");
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="field-label">{label}</label>
      <div className="relative">
        <input {...props} id={id} name={id} type={show ? "text" : "password"} className="input pe-12" />
        <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? t("hidePassword") : t("showPassword")} aria-pressed={show}
          className="absolute inset-y-0 end-0 grid w-12 cursor-pointer place-items-center rounded-[14px] text-ink-soft hover:text-ink">
          {show ? <EyeOff aria-hidden size={18} /> : <Eye aria-hidden size={18} />}
        </button>
      </div>
    </div>
  );
}

/** Shown as designed, but switched off and said so: no Google sign-in exists on the server yet. */
export function GoogleButton() {
  const t = useTranslations("account");
  return (
    <div className="grid gap-4">
      <div className="flex items-center gap-4 text-[15px] text-ink-soft">
        <span aria-hidden className="h-px flex-1 bg-rule-strong" />
        {t("orContinue")}
        <span aria-hidden className="h-px flex-1 bg-rule-strong" />
      </div>
      <button type="button" disabled aria-describedby="google-note" className="btn auth-button">
        <span aria-hidden className="font-display text-lg">G</span>
        {t("google")}
      </button>
      <p id="google-note" className="text-center text-sm text-ink-soft">{t("googleSoon")}</p>
    </div>
  );
}

/**
 * The split sign-in screen: the form on the near-black side, an illustration and one typed line on the other.
 * One dark look in both themes, matching the owner's reference. The art lives in public/auth/.
 */
export function AuthShell({ title, intro, art, quote, children }: { title: string; intro?: string; art: "signin" | "signup"; quote: string; children: ReactNode }) {
  const tc = useTranslations("common");
  const router = useRouter();
  return (
    <div className="auth-screen min-h-dvh lg:grid lg:grid-cols-2">
      <a className="skip" href="#main">{tc("skip")}</a>
      <div className="flex min-h-dvh flex-col px-6 pb-12 pt-5">
        <header className="flex flex-wrap items-center gap-2">
          <button type="button" className="nav-pill nav-back" onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}>
            <ArrowLeft aria-hidden size={18} className="mirror" />
            <span className="sr-only sm:not-sr-only">{tc("back")}</span>
          </button>
          <Link href="/" className="me-auto inline-flex min-h-11 items-center px-2 font-display text-xl text-ink no-underline">Rootline</Link>
          <LocaleSwitcher />
        </header>
        <main id="main" className="page-in mx-auto flex w-full max-w-[437px] flex-1 flex-col justify-center gap-8 py-8">
          <div className="grid gap-3 text-center">
            <h1 className="font-display text-[clamp(28px,3vw,34px)] leading-tight">{title}</h1>
            {intro && <p className="text-ink-soft">{intro}</p>}
          </div>
          {children}
        </main>
      </div>
      <aside className="flex flex-col items-center justify-center gap-6 px-6 pb-12 lg:px-8 lg:pb-0">
        {/* eslint-disable-next-line @next/next/no-img-element -- decorative art, already sized */}
        <img src={`/auth/${art}.webp`} alt="" width={577} height={433} className="h-auto w-full max-w-[600px]" />
        <blockquote className="grid gap-2 text-center">
          <p className="text-xl font-semibold"><Typewriter key={quote} text={quote} /></p>
          <cite className="text-[15px] not-italic text-ink-soft">Rootline</cite>
        </blockquote>
      </aside>
    </div>
  );
}
