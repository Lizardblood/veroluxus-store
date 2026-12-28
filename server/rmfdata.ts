/**
 * RMF product data helpers.
 * - Sizes/colors on most RMF products live in the Globo Product Options app (window.GPOConfigs),
 *   not in Shopify variants. We extract only Size + Color (never embroidery/alteration/customization).
 * - Product descriptions are rebuilt into clean structured details; RMF's customization upsells are removed.
 */

export type GpoEl = { eid: string; kind: "Color" | "Size"; values: { v: string; price: number; hex?: string }[] };
export type Gpo = { map: Record<string, string>; sets: Record<string, GpoEl[]> };
export type ChoiceValue = { v: string; hex?: string; addCost: number; addPrice: number; addon?: number };
export type Choice = { name: "Color" | "Size"; values: ChoiceValue[] };

function flat(els: any[]): any[] {
  const out: any[] = [];
  for (const e of els || []) { out.push(e); if (e.elements) out.push(...flat(e.elements)); }
  return out;
}

function kindOf(label: string): "Color" | "Size" | null {
  const l = label.toLowerCase().trim();
  if (/^select\s+size|^size$/.test(l)) return "Size";
  if (/^select\s+colou?r|^colou?r$/.test(l) && !/text|piping|thread/.test(l)) return "Color";
  return null;
}

/** Parse window.GPOConfigs out of any RMF product page HTML. */
export function parseGpo(html: string): Gpo | null {
  const dec = (from: number) => {
    const j = html.indexOf("{", from);
    // balanced-brace scan that respects strings
    let depth = 0, inStr = false, esc = false;
    for (let i = j; i < html.length; i++) {
      const c = html[i];
      if (inStr) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === '"') inStr = false; continue; }
      if (c === '"') inStr = true;
      else if (c === "{") depth++;
      else if (c === "}") { depth--; if (depth === 0) return JSON.parse(html.slice(j, i + 1)); }
    }
    throw new Error("unbalanced");
  };
  const mi = html.indexOf("window.GPOConfigs.productOptionSetMap");
  if (mi < 0) return null;
  const map = dec(mi);
  const sets: Gpo["sets"] = {};
  const re = /window\.GPOConfigs\.options\[(\d+)\]\s*=/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    try {
      const o = dec(m.index);
      const els: GpoEl[] = [];
      for (const e of flat(o.elements)) {
        const kind = kindOf(e.label || "");
        if (!kind || !Array.isArray(e.option_values) || !e.option_values.length) continue;
        if (els.some((x) => x.kind === kind)) continue; // first Size / first Color only
        els.push({
          eid: e.id, kind,
          values: e.option_values.map((v: any) => ({ v: String(v.value).trim(), price: Number(v.price || 0), ...(kind === "Color" && v.color1 ? { hex: String(v.color1).slice(0, 7) } : {}) })),
        });
      }
      if (els.length) sets[m[1]] = els;
    } catch { /* skip malformed set */ }
  }
  return { map, sets };
}

const cleanColor = (v: string) => v.replace(/^[A-Z]{0,2}\d+[.)]?\s+/, "").trim();
const cleanSize = (v: string) => v.replace(/\s*\(alter\)\s*/i, " ").replace(/\s+/g, " ").trim();
const norm = (s: string) => s.toLowerCase().replace(/^\d+\.\s*/, "").replace(/\(alter\)/g, "").replace(/[^a-z0-9]+/g, "");

/**
 * Build Size/Color choices for a product. Paid upcharges (e.g. 2XL+) are matched to RMF's hidden
 * add-on products ("option-set-<set>-<element>") so the RMF cart includes them and our cost covers them.
 */
export function buildChoices(productId: number, gpo: Gpo | null, addons: Map<string, any[]>, surcharge: (c: number) => number): Choice[] {
  if (!gpo) return [];
  const sids = (gpo.map[String(productId)] || "").split(",").filter(Boolean);
  const out: Choice[] = [];
  for (const sid of sids) {
    for (const el of gpo.sets[sid] || []) {
      if (out.some((c) => c.name === el.kind)) continue;
      const addVariants = addons.get(`option-set-${sid}-${el.eid}`) || [];
      const values: ChoiceValue[] = [];
      const seen = new Set<string>();
      for (const val of el.values) {
        const label = el.kind === "Color" ? cleanColor(val.v) : cleanSize(val.v);
        if (!label || seen.has(label.toLowerCase())) continue;
        seen.add(label.toLowerCase());
        const av = addVariants.find((x) => norm(String(x.title).split(" - ").pop() || "") === norm(val.v));
        const addCost = av ? Number(av.price) : val.price;
        values.push({ v: label, ...(val.hex ? { hex: val.hex } : {}), addCost, addPrice: addCost > 0 && el.kind !== "Color" ? surcharge(addCost) : 0, ...(av && addCost > 0 ? { addon: av.id } : {}) });
      }
      if (values.length) out.push({ name: el.kind, values });
    }
  }
  // Color first, then Size
  return out.sort((a, b) => (a.name === "Color" ? -1 : 1) - (b.name === "Color" ? -1 : 1));
}

// ---------------- Description cleanup ----------------
const BAN = /customi[sz]|embroider|monogram|logo|digital print|heat transfer|screen print|customer notes?|contact us|\balter|tailor|rmf|wholesale|bulk order|dropship|drop ship|\$\s?\d|whatsapp|call us|email us|special request|free cap|matching cap/i;

const decode = (s: string) => s
  .replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, " ")
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&rsquo;|&lsquo;/g, "'")
  .replace(/&rdquo;|&ldquo;/g, '"').replace(/&ndash;/g, "–").replace(/&mdash;/g, "—").replace(/&[a-z]+;/g, " ")
  .replace(/\s+/g, " ").trim();

export type Details = { intro: string[]; features: string[]; charts: { title?: string; head: string[]; rows: string[][] }[]; care: string[] };

export function parseBody(html: string): Details {
  const h = html || "";
  const cut = h.search(/<h\d[^>]*>\s*(<[^>]+>\s*)*size\s*(guide|chart)|<table/i);
  const desc = cut >= 0 ? h.slice(0, cut) : h;
  const intro: string[] = [], features: string[] = [], care: string[] = [];
  for (const m of desc.matchAll(/<(p|li|h\d)[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const tag = m[1].toLowerCase();
    const t = decode(m[2]);
    if (!t || t.length < 3 || BAN.test(t)) continue;
    if (tag.startsWith("h")) continue; // section headings re-rendered by us
    if (tag === "li") { if (features.length < 12) features.push(t.replace(/[.;]$/, "")); }
    else if (/wash|dry|iron|bleach|care/i.test(t) && t.length < 200) care.push(t);
    else if (intro.length < 3) intro.push(t);
  }
  if (!intro.length && !features.length) {
    const t = decode(desc);
    if (t && !BAN.test(t)) intro.push(t.slice(0, 600));
  }
  const charts: Details["charts"] = [];
  for (const tm of h.matchAll(/<table[\s\S]*?<\/table>/gi)) {
    const rows = [...tm[0].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)]
      .map((r) => [...r[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((c) => decode(c[1]).replace(/\s*\(\s*alter\s*\)/gi, "").trim()))
      .filter((r) => r.some((c) => c));
    if (rows.length < 2 || rows[0].length < 2 || rows[0].length > 8) continue;
    if (rows.some((r) => r.some((c) => BAN.test(c)))) continue;
    charts.push({ head: rows[0], rows: rows.slice(1, 40) });
    if (charts.length >= 3) break;
  }
  return { intro, features, charts, care: care.slice(0, 4) };
}
