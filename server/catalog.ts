import { sqlite, getSetting, setSetting } from "./db";
import { parseGpo, buildChoices, parseBody, type Gpo } from "./rmfdata";
import { OD_MIN, OD_MAX } from "@shared/offduty"; // Off-Duty items have their own prices and stock; the RMF sync leaves them alone

export const RMF = "https://rmfscrubs.com";
export const DROPSHIP_VARIANT = 50594647933210; // "Drop Ship Service Charge Per Order" $2
export const EXTRA_SERVICE_VARIANT = 50729920692506; // "Extra payment for services" $1 (neutral-label fee)

/** Bumped whenever products or prices change, so rendered pages refresh. */
export let catalogVersion = 1;
export const bumpCatalog = () => { catalogVersion++; };
/** Called after every successful live sync (search-engine updates). */
export const afterLiveSync: (() => void)[] = [];

export function pricing() {
  return {
    multiplier: Number(getSetting("markup_multiplier", "2.8")),
    minMargin: Number(getSetting("min_margin", "14")),
    shippingFee: Number(getSetting("shipping_fee", "5.95")),
    freeShipOver: Number(getSetting("free_ship_over", "75")),
    logoCost: Number(getSetting("logo_cost", "3.39")),
  };
}

/** Stitched Veroluxus logo placements (RMF Embroidery, ~$3.39 per position):
 *  chest = VL logo on tops/jackets/coats/dresses/aprons; pants = smaller VL logo at wearer's left front thigh. Sets get both. */
const CHEST = new Set(["Tops", "Jackets", "Lab Coats", "Dresses", "Aprons & Chef", "Scrub Sets"]);
const PANTS = new Set(["Pants", "Scrub Sets"]);
export function logoPlacements(category?: string | null) {
  const out: string[] = [];
  if (category && CHEST.has(category)) out.push("Left Chest (Veroluxus VL logo, left-chest size)");
  if (category && PANTS.has(category)) out.push("Pants, Wearer Left front thigh (Veroluxus VL logo, pants size)");
  return out;
}
export const logoCostFor = (category?: string | null) => Math.round(logoPlacements(category).length * pricing().logoCost * 100) / 100;

/** Retail price: garment marked up as usual, plus the embroidery at 2x RMF's cost. Folded in silently, not itemized. */
export function retailPrice(cost: number, category?: string | null) {
  const p = pricing();
  const raw = Math.max(cost * p.multiplier, cost + p.minMargin) + 2 * logoCostFor(category);
  return Math.ceil(raw) - 0.01; // ends in .99
}

/** Customer-facing surcharge for RMF's paid size/color upcharges (2x RMF's add-on cost, whole dollars). */
export const surcharge = (c: number) => Math.ceil(c * 2);
const NEEDS_SIZE = new Set(["Tops", "Pants", "Scrub Sets", "Jackets", "Lab Coats", "Dresses", "Patient Wear"]);

function clean(s: string) {
  return s.replace(/^Only for USA Customers\s+(Clearance\s+)?/i, "").replace(/^Clearance\s+/i, "").replace(/\s+/g, " ").trim();
}
function cleanOpt(v: string | null) {
  return v ? v.replace(/^\d+\.\s*/, "").replace(/^[A-Z]{1,2}\d{1,2}\s+(?=[A-Za-z])/, "").replace(/\s*\(\s*alter\s*\)/gi, "").replace(/\s{2,}/g, " ").trim() : v;
}

const EXCLUDE = /gift card|service|website|catalog|catalogue|set up charge|shopify|payment|embroidery|heat transfer|alter |text line|select /i;

function classify(type: string, title: string) {
  const t = (type + " " + title).toLowerCase();
  let category = "More";
  if (/lab coat|labcoat/.test(t)) category = "Lab Coats";
  else if (/jacket/.test(t)) category = "Jackets";
  else if (/gown|drape/.test(t)) category = "Patient Wear";
  else if (/dress/.test(t)) category = "Dresses";
  else if (/set/.test(t)) category = "Scrub Sets";
  else if (/top|shirt/.test(t)) category = "Tops";
  else if (/pant|skirt|trouser/.test(t)) category = "Pants";
  else if (/apron|chef/.test(t)) category = "Aprons & Chef";
  const audience = /kid/.test(t) ? "Kids" : /women|ladies|female/.test(t) ? "Women" : "Unisex";
  const fabric = /microfib/.test(t) ? "Microfiber" : /stretch|spandex|interlock/.test(t) ? "Stretch" : /print/.test(t) ? "Printed" : /denim/.test(t) ? "Denim" : /poplin|cotton/.test(t) ? "Poplin" : "Other";
  return { category, audience, fabric };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function getJSON(url: string, tries = 5, wait = 4000, timeout = 30_000): Promise<any> {
  for (let i = 0; i < tries; i++) {
    const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 store-sync" }, signal: AbortSignal.timeout(timeout) });
    if (r.ok) return r.json();
    if (r.status !== 429 && r.status < 500) throw new Error(`${r.status} ${url}`);
    if (i < tries - 1) await sleep(wait * (i + 1));
  }
  throw new Error(`gave up ${url}`);
}

async function allProducts(path: string) {
  const out: any[] = [];
  for (let page = 1; page < 20; page++) {
    const d = await getJSON(`${RMF}${path}?limit=250&page=${page}`);
    if (!d.products?.length) break;
    out.push(...d.products);
    await sleep(1500);
  }
  return out;
}

let syncing = false;
import fs from "node:fs";
import path from "node:path";
function seed(name: string) {
  for (const dir of [path.resolve("seed"), path.resolve(process.cwd(), "..", "seed")]) {
    const f = path.join(dir, name + ".json");
    if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, "utf8"));
  }
  return [];
}
let gpoCache: Gpo | null = null;
function seedGpo(): Gpo | null { const g = seed("gpo") as any; return g && g.map ? g : null; }
export function loadSnapshot() {
  return ingest(seed("products"), seed("best"), seed("fresh"), "snapshot", gpoCache || seedGpo());
}
/** Sizes/colors live in RMF's Globo options config, embedded in every product page. */
async function fetchGpo(handle: string): Promise<Gpo | null> {
  try {
    const r = await fetch(`${RMF}/products/${handle}`, { headers: { "User-Agent": "Mozilla/5.0 store-sync" } });
    if (!r.ok) return null;
    const g = parseGpo(await r.text());
    return g && Object.keys(g.map).length > 100 ? g : null;
  } catch { return null; }
}
export async function syncCatalog() {
  if (syncing) return { skipped: true };
  syncing = true;
  try {
    const products = await allProducts("/products.json");
    const best = await allProducts("/collections/best-selling-products-2/products.json");
    const fresh = await allProducts("/collections/new-arrivals/products.json");
    const sample = products.find((p: any) => !p.handle.startsWith("option-set-") && p.options?.[0]?.name === "Title");
    const g = sample ? await fetchGpo(sample.handle) : null;
    if (g) gpoCache = g;
    const result = ingest(products, best, fresh, "live", gpoCache || seedGpo());
    afterLiveSync.forEach((f) => { try { f(); } catch (e: any) { console.error("[after-sync]", e.message); } });
    return result;
  } catch (e: any) {
    setSetting("last_sync_error", JSON.stringify({ at: new Date().toISOString(), error: e.message }));
    throw e;
  } finally {
    syncing = false;
  }
}
function ingest(products: any[], best: any[], fresh: any[], source: string, gpo: Gpo | null) {
  const started = Date.now();
  {
    const rank = new Map<number, number>(best.map((p: any, i: number) => [p.id, i + 1]));
    const freshIds = new Set(fresh.map((p: any) => p.id));
    const now = new Date().toISOString();
    const seen: number[] = [];
    const up = sqlite.prepare(`INSERT INTO products (id,handle,title,body,product_type,category,audience,fabric,options,variants,images,min_price,min_cost,available,rmf_rank,is_new,rmf_created,synced_at,img_ok,choices,details)
      VALUES (@id,@handle,@title,@body,@product_type,@category,@audience,@fabric,@options,@variants,@images,@min_price,@min_cost,@available,@rmf_rank,@is_new,@rmf_created,@synced_at,@img_ok,@choices,@details)
      ON CONFLICT(id) DO UPDATE SET choices=excluded.choices,details=excluded.details, handle=excluded.handle,title=excluded.title,body=excluded.body,product_type=excluded.product_type,category=excluded.category,audience=excluded.audience,fabric=excluded.fabric,options=excluded.options,variants=excluded.variants,images=excluded.images,min_price=excluded.min_price,min_cost=excluded.min_cost,available=excluded.available,rmf_rank=excluded.rmf_rank,is_new=excluded.is_new,rmf_created=excluded.rmf_created,synced_at=excluded.synced_at,img_ok=excluded.img_ok`);
    const tx = sqlite.transaction((rows: any[]) => rows.forEach((r) => up.run(r)));
    const rows: any[] = [];
    const addons = new Map<string, any[]>();
    for (const p of products) if (p.handle?.startsWith("option-set-")) addons.set(p.handle, p.variants);
    for (const p of products) {
      if (!p.product_type || EXCLUDE.test(p.product_type) || EXCLUDE.test(p.title)) continue;
      // Veroluxus does not sell customization services (embroidery, printing, patches, logos).
      if (/\bcustomi[sz]|\bcustom\b|embroider|\bpatch(es)?\b|\blogo|monogram|screen print|heat transfer|alteration/i.test(p.title)) continue;
      if (!p.images?.length) continue;
      const sharp = p.images.filter((i: any) => (i.width || 0) >= 500);
      const imgs = (sharp.length ? sharp : p.images).slice(0, 8).map((i: any) => i.src);
      const title = clean(p.title);
      const cls = classify(p.product_type, title);
      const variants = p.variants.map((v: any) => {
        const cost = Number(v.price);
        return {
          id: v.id, sku: v.sku, available: !!v.available, cost, price: retailPrice(cost, cls.category),
          options: [v.option1, v.option2, v.option3].filter((x) => x != null).map(cleanOpt),
          rawTitle: v.title,
        };
      }).filter((v: any) => v.cost > 0);
      if (!variants.length) continue;
      const avail = variants.filter((v: any) => v.available);
      const pool = avail.length ? avail : variants;
      const minCost = Math.min(...pool.map((v: any) => v.cost));
      const isDefault = p.options.length === 1 && p.options[0].values.length === 1 && /default title/i.test(p.options[0].values[0]);
      const choices = isDefault ? buildChoices(p.id, gpo, addons, surcharge) : [];
      // Apparel must offer a size; skip anything RMF hasn't configured sizes for.
      if (isDefault && NEEDS_SIZE.has(cls.category) && !choices.some((c) => c.name === "Size")) continue;
      const details = parseBody(p.body_html || "");
      rows.push({
        id: p.id, handle: p.handle, title,
        body: [...details.intro, ...details.features].join(" ").slice(0, 1500),
        choices: JSON.stringify(choices), details: JSON.stringify(details),
        product_type: p.product_type, ...cls,
        options: JSON.stringify(p.options.map((o: any) => ({ name: o.name.replace(/select/i, "").trim() || o.name, values: o.values.map(cleanOpt) }))),
        variants: JSON.stringify(variants),
        images: JSON.stringify(imgs), img_ok: sharp.length ? 1 : 0,
        min_price: retailPrice(minCost, cls.category), min_cost: minCost, available: avail.length ? 1 : 0,
        rmf_rank: rank.get(p.id) ?? null, is_new: freshIds.has(p.id) ? 1 : 0,
        rmf_created: p.created_at, synced_at: now,
      });
    }
    // One listing per style: RMF lists some items twice (clearance copies, "-copy" handles, same title/photo).
    const kept = dedupe(rows);
    for (const r of kept) seen.push(r.id);
    tx(kept);
    // Anything RMF removed is marked unavailable (kept for order history)
    if (seen.length > 100) sqlite.prepare(`UPDATE products SET available=0 WHERE synced_at <> ? AND id NOT BETWEEN ${OD_MIN} AND ${OD_MAX}`).run(now);
    const result = { at: now, count: kept.length, duplicatesRemoved: rows.length - kept.length, bestSellers: best.length, ms: Date.now() - started, source };
    setSetting("last_sync", JSON.stringify(result));
    bumpCatalog();
    return result;
  }
}

const titleKey = (t: string) => t.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const imageKey = (src?: string) => (src || "").split("?")[0].split("/").pop()!.replace(/_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?=\.)/i, "").toLowerCase();
/** Keep the best listing in each duplicate group: in stock, regular (non-clearance/copy), best seller, most photos, most options. */
function dedupe(rows: any[]) {
  const score = (r: any) => (r.available ? 1000 : 0) + (/^only-for-usa|clearance|-copy(-\d+)?$/.test(r.handle) ? 0 : 400)
    + (r.rmf_rank != null ? 200 - Math.min(r.rmf_rank, 199) : 0) + JSON.parse(r.images).length * 5 + JSON.parse(r.choices).length + (r.img_ok ? 3 : 0);
  const parent = new Map<number, number>();
  const find = (x: number): number => (parent.get(x) === x ? x : find(parent.get(x)!));
  rows.forEach((r) => parent.set(r.id, r.id));
  const union = (a: number, b: number) => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(rb, ra); };
  for (const keyOf of [(r: any) => r.category + "|" + titleKey(r.title), (r: any) => { const k = imageKey(JSON.parse(r.images)[0]); return k ? `${r.category}|${k}|${r.min_cost.toFixed(2)}` : "|"; }]) {
    const first = new Map<string, number>();
    for (const r of rows) { const k = keyOf(r); if (k.endsWith("|")) continue; first.has(k) ? union(first.get(k)!, r.id) : first.set(k, r.id); }
  }
  const groups = new Map<number, any[]>();
  for (const r of rows) { const g = find(r.id); groups.set(g, [...(groups.get(g) || []), r]); }
  return Array.from(groups.values()).map((g) => {
    const best = g.reduce((a, b) => (score(b) > score(a) ? b : a));
    const ranks = g.map((r) => r.rmf_rank).filter((x) => x != null);
    return { ...best, rmf_rank: ranks.length ? Math.min(...ranks) : null, is_new: g.some((r) => r.is_new) ? 1 : 0 };
  });
}

// Reprice all products after a pricing change without refetching
export function repriceAll() {
  const rows = sqlite.prepare(`SELECT id, variants, category FROM products WHERE id NOT BETWEEN ${OD_MIN} AND ${OD_MAX}`).all() as any[];
  const upd = sqlite.prepare("UPDATE products SET variants=?, min_price=? WHERE id=?");
  sqlite.transaction(() => {
    for (const r of rows) {
      const vs = JSON.parse(r.variants).map((v: any) => ({ ...v, price: retailPrice(v.cost, r.category) }));
      const pool = vs.filter((v: any) => v.available).length ? vs.filter((v: any) => v.available) : vs;
      upd.run(JSON.stringify(vs), Math.min(...pool.map((v: any) => v.price)), r.id);
    }
  })();
  bumpCatalog();
}

// Live check of one product at RMF before fulfillment (stock + cost drift)
export async function liveVariant(handle: string, variantId: number) {
  // Quick check while a customer waits. If the supplier is busy the order goes through and is flagged for review.
  const p = await getJSON(`${RMF}/products/${handle}.js`, 2, 1000, 4000);
  const v = p.variants.find((x: any) => x.id === variantId);
  if (!v) return null;
  return { available: !!v.available, cost: v.price / 100 };
}

export function startSyncSchedule() {
  const hours = Number(process.env.SYNC_HOURS || 6);
  const count = (sqlite.prepare("SELECT COUNT(*) c FROM products").get() as any).c;
  if (!count) { const r = loadSnapshot(); console.log("loaded catalog snapshot", r.count); }
  setTimeout(() => syncCatalog().then((r) => console.log("live sync", JSON.stringify(r))).catch((e) => console.error("live sync failed", e.message)), 30_000);
  setInterval(() => syncCatalog().catch((e) => console.error("sync failed", e.message)), hours * 3600_000);
}
