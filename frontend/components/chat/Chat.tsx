"use client";

import { Send, Siren, UserRound, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { ChatMessage } from "@/components/chat/RepThread";
import { EmergencyButton } from "@/components/EmergencyButton";
import type { EntityState } from "@/components/world/entity";
import { ErrorNote } from "@/components/ui";
import { Link, usePathname } from "@/i18n/navigation";
import { api, ApiError } from "@/lib/api";

const SEEN = "rootline-rep-seen";
const lastRep = (list: ChatMessage[]) => list.reduce((n, m) => (m.sender === "rep" ? Math.max(n, m.id) : n), 0);
const markSeen = (list: ChatMessage[]) => { try { localStorage.setItem(SEEN, String(lastRep(list))); } catch { /* private window */ } };

/** The help chat: history, the replies, and the two ways to send. Fixed wording comes from the reply's kind. */
export function ChatPanel({ onClose, onState }: { onClose?: () => void; onState?: (s: EntityState) => void }) {
  const t = useTranslations("chat");
  const tc = useTranslations("common");
  const locale = useLocale();
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    api<ChatMessage[]>("/chat")
      .then((list) => { setMessages(list); markSeen(list); })
      .catch(() => { setMessages([]); setError(navigator.onLine ? tc("error") : t("offline")); });
    if (onClose) input.current?.focus();
  }, [onClose, t, tc]);

  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [messages, busy]);

  const last = messages?.at(-1)?.kind;
  useEffect(() => {
    onState?.(last === "emergency" ? "emergency" : busy ? "thinking" : error ? "error" : last === "routed" ? "medical" : text ? "typing" : "idle");
  }, [onState, last, busy, error, text]);

  async function send(toRep: boolean) {
    if (!text.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const out = await api<{ messages: ChatMessage[] }>("/chat", { method: "POST", json: { text, locale, to_rep: toRep } });
      setMessages((list) => [...(list ?? []), ...out.messages]);
      setText("");
    } catch (err) {
      setError(!navigator.onLine ? t("offline") : err instanceof ApiError ? err.message : tc("error"));
    } finally {
      setBusy(false);
    }
  }

  const said = (m: ChatMessage) => (m.sender !== "bot" || m.kind === "answer" ? m.text : t(m.kind === "emergency" ? "emergencyHelp" : (m.kind as "routed" | "unsure" | "no_rep" | "refused")));

  return (
    <div className="panel flex h-full min-h-0 flex-col gap-3 p-3" onKeyDown={(e) => { if (e.key === "Escape") onClose?.(); }}>
      {onClose && (
        <div className="flex items-center gap-2">
          <h2 className="me-auto font-display text-xl">{t("title")}</h2>
          <Link href="/emergency" className="btn btn-quiet min-h-11 px-3 text-red"><Siren aria-hidden="true" className="icon-sm" />{t("emergency")}</Link>
          <button type="button" className="nav-pill" aria-label={t("close")} onClick={onClose}><X aria-hidden="true" size={18} /></button>
        </div>
      )}
      {onClose && <p className="text-sm text-ink-soft">{t("intro")}</p>}
      <div ref={log} role="log" aria-live="polite" aria-label={t("title")} tabIndex={0} className="grid min-h-24 flex-1 content-start gap-2 overflow-y-auto">
        {messages?.length === 0 && <p className="text-sm text-ink-soft">{t("empty")}</p>}
        {messages?.map((m) => (
          <div key={m.id} className={`grid max-w-[85%] gap-1 rounded-[16px] px-3 py-2 ${m.sender === "family" ? "justify-self-end bg-neel text-on-neel" : "justify-self-start bg-paper-sunk text-ink"}`}>
            <span className="text-xs font-semibold">{t(m.sender === "family" ? "you" : m.sender === "rep" ? "rep" : "bot")}</span>
            <p dir="auto" className="whitespace-pre-wrap break-words text-[15px]">{said(m)}</p>
            {m.kind === "emergency" && <Link href="/encounter" className="btn btn-quiet w-fit">{t("rights")}</Link>}
            {m.sources.length > 0 && (
              <ul aria-label={t("sources")} className="grid gap-1 text-sm">
                {m.sources.map((s) => <li key={s.url}>[{s.n}] <a className="text-neel break-words underline" href={s.url} target="_blank" rel="noreferrer">{s.title || s.url}</a></li>)}
              </ul>
            )}
          </div>
        ))}
        {busy && <p className="text-sm text-ink-soft">{t("thinking")}…</p>}
      </div>
      <ErrorNote error={error} />
      <form className="grid gap-2" onSubmit={(e: FormEvent) => { e.preventDefault(); void send(false); }}>
        <label htmlFor="chat-input" className="sr-only">{t("input")}</label>
        <textarea id="chat-input" ref={input} className="input min-h-20" maxLength={2000} placeholder={t("input")} value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(false); } }} />
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-primary min-h-11" disabled={busy || !text.trim()}><Send aria-hidden="true" className="icon-sm mirror" />{t("send")}</button>
          <button type="button" className="btn btn-quiet min-h-11" disabled={busy || !text.trim()} onClick={() => void send(true)}><UserRound aria-hidden="true" className="icon-sm" />{t("toRep")}</button>
        </div>
      </form>
    </div>
  );
}

// where the person put the face, as fractions of the free space, so it stays on screen at any size
const PLACE = "rootline-face-pos";
type Place = { x: number; y: number };
const within = (n: number) => Math.min(1, Math.max(0, n));
function savedPlace(): Place | null {
  try {
    const p = JSON.parse(localStorage.getItem(PLACE) ?? "null") as Place | null;
    return p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: within(p.x), y: within(p.y) } : null;
  } catch { return null; }
}

/** The face on every family screen: tap for the chat, hold for the emergency alert, drag to move it. */
export function ChatFace() {
  const t = useTranslations("chat");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    api<ChatMessage[]>("/chat")
      .then((list) => {
        let seen = 0;
        try { seen = Number(localStorage.getItem(SEEN)) || 0; } catch { /* private window */ }
        setUnread(lastRep(list) > seen);
      })
      .catch(() => undefined); // offline: no dot
  }, [pathname, open]);

  const holder = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<Place | null>(savedPlace); // only ever rendered in the browser
  useEffect(() => {
    if (place) try { localStorage.setItem(PLACE, JSON.stringify(place)); } catch { /* private window */ }
  }, [place]);

  const drag = useCallback((dx: number, dy: number) => {
    const box = holder.current?.getBoundingClientRect();
    if (!box) return;
    const w = Math.max(1, document.documentElement.clientWidth - 100), h = Math.max(1, window.innerHeight - 112);
    setPlace((p) => {
      const from = p ?? { x: (box.left - 8) / w, y: (box.top - 8) / h };
      return { x: within(from.x + dx / w), y: within(from.y + dy / h) };
    });
  }, []);

  // the panel opens on the side of the screen with room: above a low face, below a high one
  const faceTop = place ? `(8px + ${place.y} * (100dvh - 112px))` : "";
  const panelStyle = !place ? undefined : place.y > 0.5
    ? { top: "auto", bottom: `calc(100dvh - ${faceTop} + 8px)`, height: `max(360px, min(560px, calc(${faceTop} - 88px)))` }
    : { top: `calc(${faceTop} + 104px)`, bottom: "auto", height: `max(360px, min(560px, calc(100dvh - ${faceTop} - 112px)))` };

  function tap() {
    if (pathname === "/ask") { document.getElementById("chat-input")?.focus(); return; } // the chat is already the page
    setUnread(false);
    setOpen((o) => !o);
  }

  return (
    <>
      {open && pathname !== "/ask" && (
        <div role="dialog" aria-label={t("title")} style={panelStyle}
          className={`no-print fixed inset-x-2 bottom-[180px] top-20 z-[45] sm:w-[400px] ${place ? (place.x > 0.5 ? "sm:left-auto sm:right-4" : "sm:left-4 sm:right-auto") : "sm:inset-x-auto sm:end-4 sm:top-auto sm:h-[min(560px,calc(100dvh-200px))]"}`}>
          <ChatPanel onClose={close} />
        </div>
      )}
      <div ref={holder} className={`no-print fixed z-50 grid w-[84px] justify-items-center ${place ? "" : "bottom-[76px] end-2"}`}
        style={place ? { left: `calc(8px + ${place.x} * (100% - 100px))`, top: `calc(8px + ${place.y} * (100% - 112px))` } : undefined}>
        <EmergencyButton size={64} onTap={tap} onDrag={drag} label={t("open")} />
        {unread && <span role="status" className="pointer-events-none absolute end-1 top-0 size-4 rounded-full border-2 border-paper bg-turmeric"><span className="sr-only">{t("unread")}</span></span>}
      </div>
    </>
  );
}
