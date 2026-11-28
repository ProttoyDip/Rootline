"use client";

import { PiggyBank } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { PageHeader, Pill, RuleSource } from "@/components/ui";
import { api, type RuleRef } from "@/lib/api";
import { money } from "@/lib/format";

type Provider = { name: string; fee_usd: number; fx_margin_pct: number; fx_cost_usd: number; total_cost_usd: number; example: boolean; source_url: string; price_date: string };
type Estimate = { cash_tax_usd: number; tax_rule: RuleRef; providers: Provider[]; saving_by_card_usd: number; yearly_saving_by_card_usd: number };
const CORRIDORS = ["US-BD", "US-MX", "US-HT"] as const;
const FUNDINGS = ["cash", "card", "bank"] as const;

export default function RemitPage() {
  const t = useTranslations("remit");
  const locale = useLocale();
  const [corridor, setCorridor] = useState<(typeof CORRIDORS)[number]>("US-BD");
  const [amount, setAmount] = useState(300);
  const [funding, setFunding] = useState<(typeof FUNDINGS)[number]>("cash");
  const [times, setTimes] = useState(12);
  const [est, setEst] = useState<Estimate | null>(null);

  useEffect(() => {
    if (!(amount > 0)) return;
    const q = new URLSearchParams({ corridor, amount_usd: String(amount), funding, times_per_year: String(times) });
    const id = setTimeout(() => { void api<Estimate>(`/remittance/estimate?${q}`).then(setEst).catch(() => undefined); }, 250);
    return () => clearTimeout(id);
  }, [corridor, amount, funding, times]);

  return (
    <AppShell>
      <PageHeader title={t("title")} intro={t("intro")} />
      <div className="panel grid gap-4 p-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label htmlFor="c" className="field-label">{t("corridor")}</label>
            <select id="c" className="input" value={corridor} onChange={(e) => setCorridor(e.target.value as typeof corridor)}>{CORRIDORS.map((c) => <option key={c} value={c}>{t(`corridors.${c}`)}</option>)}</select></div>
          <div><label htmlFor="a" className="field-label">{t("amount")}</label>
            <input id="a" className="input num" type="number" min={1} inputMode="decimal" value={amount} onChange={(e) => setAmount(Number(e.target.value))} /></div>
        </div>
        <fieldset>
          <legend className="field-label">{t("funding")}</legend>
          <div role="radiogroup" className="inline-flex flex-wrap rounded-full border border-ink-faint bg-paper-raised p-0.5">
            {FUNDINGS.map((f) => (
              <button key={f} role="radio" aria-checked={funding === f} onClick={() => setFunding(f)}
                className={`min-h-11 rounded-full px-4 text-sm font-semibold ${funding === f ? "bg-neel text-on-neel" : "text-ink"}`}>{t(`fundings.${f}`)}</button>
            ))}
          </div>
        </fieldset>
        <div className="max-w-40"><label htmlFor="n" className="field-label">{t("times")}</label>
          <input id="n" className="input num" type="number" min={1} max={365} value={times} onChange={(e) => setTimes(Number(e.target.value))} /></div>
      </div>

      {est && (
        <div className="mt-6 grid gap-4" aria-live="polite">
          {est.cash_tax_usd > 0 ? (
            <div className="panel grid gap-2 border-s-[6px] border-s-turmeric p-4">
              <p className="flex items-center justify-between text-lg"><span>{t("tax")}</span><strong className="num">{money(locale, est.cash_tax_usd)}</strong></p>
              <p className="flex items-center gap-2 text-[1.375rem] font-bold text-neel"><PiggyBank className="icon" aria-hidden="true" />{t("save", { amount: money(locale, est.saving_by_card_usd) })}</p>
              <p className="text-lg">{t("yearly", { amount: money(locale, est.yearly_saving_by_card_usd) })}</p>
              <RuleSource rule={est.tax_rule} />
            </div>
          ) : (
            <p className="panel p-4">{t("noTax")} <RuleSource rule={est.tax_rule} /></p>
          )}
          <h2 className="text-lg font-bold">{t("providers")}</h2>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t("title")}>
            <table className="panel w-full min-w-[480px] border-separate border-spacing-0 text-start">
              <thead><tr className="text-sm text-ink-soft">{["", t("fee"), t("fx"), t("total")].map((h, i) => <th key={i} className="border-b border-rule px-3 py-2 text-start font-semibold">{h}</th>)}</tr></thead>
              <tbody>{est.providers.map((p) => (
                <tr key={p.name}>
                  <td className="px-3 py-2"><span className="font-semibold">{p.name}</span><br /><Pill tone="neutral">{t("example")}</Pill></td>
                  <td className="num px-3 py-2">{money(locale, p.fee_usd)}</td>
                  <td className="num px-3 py-2">{p.fx_margin_pct}% ({money(locale, p.fx_cost_usd)})</td>
                  <td className="num px-3 py-2 font-bold">{money(locale, p.total_cost_usd)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </div>
      )}
    </AppShell>
  );
}
