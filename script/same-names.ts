/** Names two styles would share get one more telling word each. Run after big catalog changes: npx tsx script/same-names.ts products.json */
import { readFileSync, writeFileSync } from "fs";
import { nameParts } from "../shared/names";
const raw = JSON.parse(readFileSync(process.argv[2], "utf8")), all = (Array.isArray(raw) ? raw : Object.values(raw)) as any[];
const T = all.filter((p) => p.id > 900099).map((p) => p.title as string);
const by = new Map<string, string[]>(), out: Record<string, string> = {}, left: string[][] = [];
for (const t of T) { const r = nameParts(t); if (!r) { console.log("UNREAD", t); continue; } by.set(r.name, [...(by.get(r.name) || []), t]); }
const put = (n: string, x: string) => (n.includes(" — ") ? `${n}, ${x}` : `${n} — ${x}`);
for (const [name, g] of by) { if (g.length < 2) continue;
  const names = new Map(g.map((t) => [t, name]));
  for (let round = 0; round < 6; round++) {
    const c = new Map<string, string[]>(); for (const [t, n] of names) c.set(n, [...(c.get(n) || []), t]);
    const dup = [...c.values()].filter((x) => x.length > 1); if (!dup.length) break;
    for (const d of dup) { const ex = d.map((t) => nameParts(t)!.extras);
      // the word that splits the group most evenly
      let best = "", score = 0; for (const e of new Set(ex.flat())) { const k = ex.filter((x) => x.includes(e)).length, s = Math.min(k, d.length - k); if (s > score) { score = s; best = e; } }
      if (best) d.forEach((t, i) => { if (ex[i].includes(best)) names.set(t, put(names.get(t)!, best)); }); }
  }
  // Listed twice by the supplier with the same description: number the later ones.
  const seen = new Map<string, number>(); for (const [t, n] of [...names]) { const k = (seen.get(n) || 0) + 1; seen.set(n, k); if (k > 1) names.set(t, put(n, `Style ${k}`)); }
  const c = new Map<string, string[]>(); for (const [t, n] of names) { c.set(n, [...(c.get(n) || []), t]); if (n !== name) out[t] = n; }
  for (const [n, d] of c) if (d.length > 1) left.push([n, ...d]);
}
writeFileSync("shared/same-names.json", JSON.stringify(out, null, 1));
console.log("collided groups", [...by.values()].filter((g) => g.length > 1).length, "overrides", Object.keys(out).length, "still same", left.length);
for (const x of left) console.log(x.join("\n   "));
writeFileSync("/tmp/names.txt", T.map((t) => `${out[t] || nameParts(t)?.name}   <<  ${t}`).sort().join("\n"));
