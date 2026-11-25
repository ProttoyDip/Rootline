"use client";

import {
  Banknote, BriefcaseBusiness, Calculator, FileCheck, GraduationCap, HandCoins, HeartHandshake, Languages, Lock,
  MessageSquareWarning, Mic, School, Search, Shield, ShieldCheck,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { AppShell } from "@/components/AppShell";
import { Link } from "@/i18n/navigation";

type Item = readonly [string, typeof Shield];
const PROTECT: Item[] = [
  ["encounter", Shield], ["family", Search], ["scam", MessageSquareWarning], ["preflight", FileCheck],
  ["translate", Languages], ["safe", Lock],
];
const THRIVE: Item[] = [
  ["permit", BriefcaseBusiness], ["benefits", HandCoins], ["plan", HeartHandshake], ["school", School],
  ["career", GraduationCap], ["remit", Banknote], ["pay", Calculator], ["coach", Mic], ["privacy", ShieldCheck],
];

export default function MorePage() {
  const t = useTranslations("nav");
  const group = (title: string, items: Item[]) => (
    <section className="grid gap-3">
      <h2 className="text-lg font-bold">{title}</h2>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {items.map(([key, Icon]) => (
          <li key={key}>
            <Link href={`/${key}`} className="panel flex min-h-14 items-center gap-3 rounded-[10px] px-4 font-semibold text-ink no-underline">
              <Icon className="icon text-harbour" aria-hidden="true" />
              {t(key as never)}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
  return (
    <AppShell>
      <div className="grid gap-8">
        {group(t("protect"), PROTECT)}
        {group(t("thrive"), THRIVE)}
      </div>
    </AppShell>
  );
}
