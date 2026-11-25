// Every locale must have exactly the keys en.json has, with the same {placeholders}. No em-dashes in UI copy.
import { readFileSync } from "node:fs";

const locales = ["en", "es", "bn", "ht", "ar"];
const flat = (o, p = "") => Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? flat(v, `${p}${k}.`) : [[`${p}${k}`, v]]));
const load = (l) => new Map(flat(JSON.parse(readFileSync(new URL(`../messages/${l}.json`, import.meta.url), "utf8"))));
const vars = (s) => { const t = s.replace(/(=d+|zero|one|two|few|many|other)s*{[^{}]*}/g, ""); return [...new Set([...t.matchAll(/{(w+)[,}]/g)].map((m) => m[1]))].sort().join(","); };
const en = load("en");
let errors = 0;
for (const l of locales) {
  const m = load(l);
  for (const k of en.keys()) {
    if (!m.has(k)) { console.error(`${l}: missing ${k}`); errors++; continue; }
    if (vars(en.get(k)) !== vars(m.get(k))) { console.error(`${l}: placeholders differ in ${k}`); errors++; }
    if (/[\u2014\u2013]/.test(m.get(k))) { console.error(`${l}: em or en dash in ${k}`); errors++; }
  }
  for (const k of m.keys()) if (!en.has(k)) { console.error(`${l}: extra key ${k}`); errors++; }
}
console.log(errors ? `${errors} problem(s)` : `i18n: ${en.size} keys in ${locales.length} locales, all in step`);
process.exit(errors ? 1 : 0);
