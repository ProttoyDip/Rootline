"use client";

import { Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { ErrorNote } from "@/components/ui";
import { api, ApiError } from "@/lib/api";

export type ChatMessage = {
  id: number;
  sender: "family" | "bot" | "rep";
  kind: string;
  text: string;
  sources: { n: string; title: string; url: string }[];
  to_rep: boolean;
  at: string;
};

/** In the review queue: what the family sent to their legal team, and the reply box. */
export function RepThread({ itemId, messages, canReply, onSent }: { itemId: string; messages: ChatMessage[]; canReply: boolean; onSent: (m: ChatMessage) => void }) {
  const t = useTranslations("pro");
  const tc = useTranslations("common");
  const tchat = useTranslations("chat");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      onSent(await api<ChatMessage>(`/queue/${itemId}/reply`, { method: "POST", json: { text: text.trim() } }));
      setText("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tc("error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-2">
      <h3 className="font-bold">{t("messages")}</h3>
      <ul className="grid max-h-72 gap-2 overflow-y-auto">
        {messages.map((m) => (
          <li key={m.id} className={`rounded-[14px] px-3 py-2 ${m.sender === "rep" ? "bg-neel-tint" : "bg-paper-sunk"}`}>
            {m.sender === "rep" && <span className="block text-xs font-semibold">{tchat("rep")}</span>}
            <p dir="auto" className="whitespace-pre-wrap break-words text-[15px]">{m.text}</p>
          </li>
        ))}
      </ul>
      {canReply && (
        <form onSubmit={send} className="grid gap-2">
          <label htmlFor="reply" className="field-label">{t("replyLabel")}</label>
          <textarea id="reply" className="input min-h-20" maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
          <ErrorNote error={error} />
          <button className="btn btn-quiet min-h-11 w-fit" disabled={busy || !text.trim()}><Send aria-hidden="true" className="icon-sm mirror" />{t("replySend")}</button>
        </form>
      )}
    </div>
  );
}
