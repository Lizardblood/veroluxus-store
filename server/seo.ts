/** The search engine: sitemap, robots, product feed, llms.txt, change detection with IndexNow, self-audit and visit counts.
 *  Runs by itself after every live catalog sync (every 6 hours). */
import { FREE_META, deptMeta, kitMeta, kitPath, kitsOn, offersOn } from "@shared/digital";
import { flushVisits } from "./visits";
import crypto from "node:crypto";
import type { Express, Request } from "express";
import { sqlite, getSetting, setSetting } from "./db";
import { afterLiveSync, catalogVersion, logoPlacements } from "./catalog";
import { configData, filterSql, productData, verification } from "./storefront";
import { resolvePage } from "./pages";
import { COLLECTIONS, SITE_NAME, SITE_ORIGIN, STATIC_META, HOME_META, productMeta, productPath, shopMeta, sizeName, plainTitle } from "@shared/seo";
import { GUIDES, guideMeta } from "@shared/guides";
import { offDutyLive, offDutySold, offDutyReturns } from "./offduty";
import { OFF_DUTY, returnsText } from "@shared/offduty";

const HOST = new URL(SITE_ORIGIN).host;
const live = () => process.env.STAGING !== "1" && !!process.env.RENDER && process.env.NODE_ENV === "production";
const sha = (v: unknown) => crypto.createHash("sha1").update(typeof v === "string" ? v : JSON.stringify(v)).digest("hex").slice(0, 12);
const x = (s: string) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
const load = <T,>(k: string, d: T): T => { try { return JSON.parse(getSetting(k, "")) as T; } catch { return d; } };

// ---------- Every page we want found ----------
type Entry = { path: string; hash: string; images?: string[]; title: string; description: string; kind: "page" | "collection" | "guide" | "product"; text: number };
let memo: { v: number; list: Entry[] } | null = null;
const PAGE_REV = "4"; // raise when page copy or layout changes in a way search engines should re-read
export function entries(): Entry[] {
  if (memo?.v === catalogVersion) return memo.list;
  const list: Entry[] = [], c0 = configData();
  const total = (sqlite.prepare("SELECT GROUP_CONCAT(id) g FROM (SELECT id FROM products WHERE available=1 ORDER BY id)").get() as any).g;
  list.push({ path: "/", hash: sha([PAGE_REV, HOME_META, total]), title: HOME_META.title, description: HOME_META.description, kind: "page", text: 999 });
  const shop = shopMeta({}); list.push({ path: "/shop", hash: sha([PAGE_REV, shop, total]), title: shop.title, description: shop.description, kind: "page", text: 999 });
  for (const c of COLLECTIONS) {
    const { w, args } = filterSql(c.base);
    const ids = (sqlite.prepare(`SELECT id FROM products WHERE ${w} ORDER BY id`).all(args) as any[]).map((r) => r.id);
    if (!ids.length) continue;
    const m = shopMeta({}, c);
    list.push({ path: `/collections/${c.slug}`, hash: sha([PAGE_REV, c, ids]), title: m.title, description: m.description, kind: "collection", text: 999 });
  }
  list.push({ path: "/guides", hash: sha(GUIDES), title: STATIC_META["/guides"].title, description: STATIC_META["/guides"].description, kind: "page", text: 999 });
  for (const g of GUIDES) list.push({ path: `/guides/${g.slug}`, hash: sha(g), title: guideMeta(g).title, description: g.description, kind: "guide", text: 999 });
  for (const p of ["/policies", "/contact", "/returns", "/terms", "/privacy"]) list.push({ path: p, hash: sha([PAGE_REV, STATIC_META[p]]), title: STATIC_META[p].title, description: STATIC_META[p].description, kind: "page", text: 999 });
  const dp = c0.digital;
  if (dp?.live) {
    for (const m of [deptMeta(dp.on), FREE_META]) list.push({ path: m.path, hash: sha([PAGE_REV, m, dp.on]), title: m.title, description: m.description, kind: "page", text: 999 });
    for (const k of kitsOn(dp.on)) { const m = kitMeta(k, dp.on); list.push({ path: m.path, hash: sha([PAGE_REV, k, offersOn(k, dp.on)]), images: k.shots.map((s) => SITE_ORIGIN + s.src), title: m.title, description: m.description, kind: "page", text: 999 }); }
  }
  for (const { id } of sqlite.prepare("SELECT id FROM products WHERE available=1 ORDER BY id").all() as any[]) {
    const p = productData(id)!; const m = productMeta(p);
    const { related, trending, isNew, ...stable } = p;
    list.push({ path: productPath(p), hash: sha([PAGE_REV, stable]), images: p.images, title: m.title, description: m.description, kind: "product", text: p.body.length });
  }
  memo = { v: catalogVersion, list };
  return list;
}

// ---------- Change detection + IndexNow ----------
type Seen = Record<string, [string, string]>; // path -> [content hash, date it last changed]
type Status = { at: string; pages: number; changed: number; removed: number; submitted: number; pinged?: string; result: string; skipped?: string };
let seenMemo: Seen | null = null;
const seen = () => (seenMemo ??= load<Seen>("seo_pages", {}));
export const indexNowKey = () => { let k = getSetting("indexnow_key", ""); if (!k) { k = crypto.randomBytes(16).toString("hex"); setSetting("indexnow_key", k); } return k; };

async function submit(paths: string[]) {
  const key = indexNowKey();
  const r = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST", headers: { "Content-Type": "application/json; charset=utf-8" }, signal: AbortSignal.timeout(20_000),
    body: JSON.stringify({ host: HOST, key, keyLocation: `${SITE_ORIGIN}/${key}.txt`, urlList: paths.slice(0, 9000).map((p) => encodeURI(SITE_ORIGIN + p)) }),
  });
  if (!r.ok) throw new Error(`IndexNow answered ${r.status}`);
  return r.status;
}

let running = false;
export async function runSeo(manual = false): Promise<Status> {
  const prevStatus = load<Status | null>("seo_status", null);
  if (running) return prevStatus!;
  running = true;
  try {
    const now = new Date().toISOString(), today = now.slice(0, 10);
    const list = entries(), before = seen(), next: Seen = {};
    const changed: string[] = [];
    for (const e of list) {
      const b = before[e.path];
      if (b && b[0] === e.hash) next[e.path] = b; else { next[e.path] = [e.hash, today]; changed.push(e.path); }
    }
    const removed = Object.keys(before).filter((p) => !next[p]);
    const base = { at: now, pages: list.length, changed: changed.length, removed: removed.length, pinged: prevStatus?.pinged };
    // A sudden drop means a bad supplier read, not real removals. Keep the old state and try again next sync.
    if (Object.keys(before).length > 50 && removed.length > Object.keys(before).length * 0.3) {
      const s: Status = { ...base, submitted: 0, result: "skipped", skipped: `${removed.length} pages vanished at once; waiting for the next sync` };
      setSetting("seo_status", JSON.stringify(s)); return s;
    }
    const pending = Array.from(new Set([...load<string[]>("seo_pending", []), ...changed, ...removed]));
    let submitted = 0, result = "up to date", pinged = prevStatus?.pinged;
    if (pending.length && live()) {
      try { await submit(pending); submitted = pending.length; pinged = now; result = "sent"; setSetting("seo_pending", "[]"); }
      catch (e: any) { result = `retrying next sync: ${e.message}`; setSetting("seo_pending", JSON.stringify(pending)); }
    } else if (pending.length) { result = "not sent (preview copy)"; }
    seenMemo = next; setSetting("seo_pages", JSON.stringify(next));
    const s: Status = { ...base, submitted, pinged, result };
    setSetting("seo_status", JSON.stringify(s));
    console.log(`[seo] ${manual ? "manual" : "auto"} ${JSON.stringify(s)}`);
    return s;
  } finally { running = false; }
}
afterLiveSync.push(() => { runSeo().catch((e) => console.error("[seo]", e.message)); });

// ---------- Self-audit ----------
export function audit() {
  const list = entries(); const by = new Map<string, string[]>();
  for (const e of list) by.set(e.title, [...(by.get(e.title) || []), e.path]);
  const dup = [...by.entries()].filter(([, p]) => p.length > 1);
  const pick = (f: (e: Entry) => boolean) => list.filter(f).map((e) => e.path);
  const broken = COLLECTIONS.flatMap((c) => [...c.related.filter((r) => !COLLECTIONS.some((y) => y.slug === r)), ...c.guides.filter((g) => !GUIDES.some((y) => y.slug === g))]).concat(GUIDES.flatMap((g) => g.collections.filter((r) => !COLLECTIONS.some((y) => y.slug === r))));
  const checks = [
    { name: "Pages with the same title", paths: dup.flatMap(([, p]) => p) },
    { name: "Descriptions too short or long", paths: pick((e) => e.description.length < 60 || e.description.length > 220) },
    { name: "Products without photos", paths: pick((e) => e.kind === "product" && !e.images?.length) },
    { name: "Products with little description", paths: pick((e) => e.kind === "product" && e.text < 120) },
    { name: "Broken internal links", paths: broken },
    { name: "Pages that don't load", paths: list.filter((e) => e.kind !== "product").filter((e) => resolvePage(e.path, "").status !== 200).map((e) => e.path) },
  ];
  return checks.map((c) => ({ name: c.name, count: c.paths.length, examples: c.paths.slice(0, 5) }));
}

// ---------- Visits from search engines and AI assistants (totals only, nothing about the visitor) ----------
const BOTS: [RegExp, string][] = [
  [/OAI-SearchBot/i, "ChatGPT search"], [/ChatGPT-User/i, "ChatGPT (live lookup)"], [/GPTBot/i, "OpenAI GPTBot"], [/PerplexityBot|Perplexity-User/i, "Perplexity"],
  [/Claude-SearchBot|Claude-User|ClaudeBot/i, "Claude"], [/Applebot/i, "Apple"], [/Googlebot|Storebot-Google|Google-InspectionTool/i, "Google"], [/bingbot/i, "Bing"],
  [/DuckDuckBot|DuckAssistBot/i, "DuckDuckGo"], [/YandexBot/i, "Yandex"], [/Amazonbot/i, "Amazon"], [/meta-externalagent|facebookexternalhit/i, "Meta"], [/Pinterestbot/i, "Pinterest"],
];
const REFS: [RegExp, string][] = [
  [/(^|\.)chatgpt\.com$|(^|\.)openai\.com$/, "ChatGPT"], [/(^|\.)perplexity\.ai$/, "Perplexity"], [/^gemini\.google\.com$/, "Gemini"], [/^copilot\.microsoft\.com$/, "Copilot"], [/(^|\.)claude\.ai$/, "Claude"],
  [/(^|\.)google\.[a-z.]+$/, "Google"], [/(^|\.)bing\.com$/, "Bing"], [/(^|\.)duckduckgo\.com$/, "DuckDuckGo"], [/(^|\.)yahoo\.com$/, "Yahoo"], [/(^|\.)ecosia\.org$/, "Ecosia"], [/(^|\.)search\.brave\.com$/, "Brave"],
];
type Day = { bots: Record<string, number>; refs: Record<string, number>; land: Record<string, number>; q: Record<string, [number, number]> };
let stats: Record<string, Day> | null = null, dirty = false;
const days = (): Record<string, Day> => (stats ??= load<Record<string, Day>>("seo_stats", {}));
const day = () => { const k = new Date().toISOString().slice(0, 10); const s = days(); if (!s[k]) { s[k] = { bots: {}, refs: {}, land: {}, q: {} }; for (const old of Object.keys(s).sort().slice(0, -60)) delete s[old]; } return s[k]; };
const inc = (o: Record<string, number>, k: string) => { if (o[k] || Object.keys(o).length < 200) { o[k] = (o[k] || 0) + 1; dirty = true; } };
export function flushStats() { if (dirty && stats) { dirty = false; return setSetting("seo_stats", JSON.stringify(stats)); } }

function noteVisit(req: Request) {
  const ua = String(req.headers["user-agent"] || "");
  const bot = BOTS.find(([re]) => re.test(ua));
  if (bot) return inc(day().bots, bot[1]);
  let src = "";
  try { const h = new URL(String(req.headers.referer || "")).hostname; src = REFS.find(([re]) => re.test(h))?.[1] || ""; } catch {}
  if (!src && typeof req.query.utm_source === "string") { const u = req.query.utm_source.toLowerCase(); src = REFS.find(([re, n]) => re.test(u) || n.toLowerCase() === u)?.[1] || ""; }
  if (src) { inc(day().refs, src); inc(day().land, req.path.slice(0, 120)); }
}
/** On-site searches show what shoppers want in their own words. Anything that could identify someone is dropped. */
export function noteSearch(q: string, found: number) {
  const t = q.toLowerCase().replace(/\s+/g, " ").trim();
  if (t.length < 3 || t.length > 40 || /@|\d{4,}/.test(t)) return;
  const d = day().q; if (!d[t] && Object.keys(d).length >= 200) return;
  const [n, z] = d[t] || [0, 0]; d[t] = [n + 1, z + (found ? 0 : 1)]; dirty = true;
}

export function seoOverview() {
  const sum = (k: "bots" | "refs" | "land") => { const o: Record<string, number> = {}; for (const d of Object.values(days())) for (const [n, c] of Object.entries(d[k])) o[n] = (o[n] || 0) + c; return Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 15); };
  const qs: Record<string, [number, number]> = {}; for (const d of Object.values(days())) for (const [t, [n, z]] of Object.entries(d.q)) { const c = qs[t] || [0, 0]; qs[t] = [c[0] + n, c[1] + z]; }
  const kinds: Record<string, number> = {}; for (const e of entries()) kinds[e.kind] = (kinds[e.kind] || 0) + 1;
  return {
    status: load<Status | null>("seo_status", null), kinds, audit: audit(), bots: sum("bots"), refs: sum("refs"), landing: sum("land"),
    searches: Object.entries(qs).sort((a, b) => b[1][0] - a[1][0]).slice(0, 20).map(([term, [n, none]]) => ({ term, n, none })),
    verification: verification(), sitemap: `${SITE_ORIGIN}/sitemap.xml`, feed: `${SITE_ORIGIN}/feeds/google.xml`, since: Object.keys(days()).sort()[0] || null,
  };
}
export function setVerification(b: any): string | null {
  for (const [k, key] of [["google", "google_verify"], ["bing", "bing_verify"]] as const) {
    if (typeof b[k] !== "string") continue;
    const v = (b[k].match(/content=["']([^"']+)["']/)?.[1] || b[k]).trim(); // accept the whole tag or just the code
    if (v && !/^[\w-]{10,100}$/.test(v)) return `That ${k === "google" ? "Google" : "Bing"} code doesn't look right. Paste the HTML tag they give you.`;
    setSetting(key, v);
  }
  return null;
}

// ---------- Machine-readable files ----------
function robots() {
  const block = "Allow: /\nDisallow: /admin\nDisallow: /staff\nDisallow: /api/\nDisallow: /checkout\nDisallow: /order/\nDisallow: /downloads\n";
  const named = ["Googlebot", "Bingbot", "OAI-SearchBot", "ChatGPT-User", "GPTBot", "PerplexityBot", "Perplexity-User", "ClaudeBot", "Claude-SearchBot", "Claude-User", "Google-Extended", "Applebot", "Applebot-Extended"];
  return `# Search engines and AI assistants are welcome.\nUser-agent: *\n${block}\n${named.map((n) => `User-agent: ${n}`).join("\n")}\n${block}\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`;
}
function sitemap() {
  const s = seen();
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n` +
    entries().map((e) => `<url><loc>${x(SITE_ORIGIN + e.path)}</loc>${s[e.path]?.[0] === e.hash ? `<lastmod>${s[e.path][1]}</lastmod>` : ""}${(e.images || []).slice(0, 8).map((i) => `<image:image><image:loc>${x(i)}</image:loc></image:image>`).join("")}</url>`).join("\n") + "\n</urlset>\n";
}
function llms() {
  const c = configData();
  const n = (sqlite.prepare("SELECT COUNT(*) c FROM products WHERE available=1").get() as any).c;
  return `# ${SITE_NAME}\n\n> US online store for medical scrubs, scrub sets, lab coats, scrub jackets, patient gowns and barber wear. ${n} styles, most in sizes XXS to 14X.\n\n` +
    `- Shipping: United States only. $${c.shippingFee.toFixed(2)}, free on orders over $${c.freeShipOver}.\n- Returns: within 14 days of delivery, unworn with tags. Sizes 4X and up are made to order and final sale.${offDutySold() ? ` Off-Duty printed pieces: ${returnsText}` : ""}\n- Prices are in US dollars. Products are general workwear, not certified protective equipment.\n\n` +
    `## Collections\n\n${COLLECTIONS.filter((k) => k.slug !== "off-duty" || offDutyLive()).map((k) => `- [${k.h1}](${SITE_ORIGIN}/collections/${k.slug}): ${k.description}`).join("\n")}\n\n## Guides\n\n${GUIDES.map((g) => `- [${g.h1}](${SITE_ORIGIN}/guides/${g.slug}): ${g.answer}`).join("\n")}\n\n` +
    (c.digital?.live ? `## Digital & Print\n\n${kitsOn(c.digital.on).map((k) => `- [${k.title}](${SITE_ORIGIN}${kitPath(k)}): ${k.short} ${offersOn(k, c.digital!.on).map((o) => `${o.label} $${o.price}`).join(", ")}.`).join("\n")}\n- [Free night-shift planner](${SITE_ORIGIN}${FREE_META.path})\n\n` : "") +
    `## Policies\n\n- [Shipping and sizing](${SITE_ORIGIN}/policies)\n- [Returns](${SITE_ORIGIN}/returns)\n\n## Data\n\n- [Sitemap](${SITE_ORIGIN}/sitemap.xml)\n- [Product feed](${SITE_ORIGIN}/feeds/google.xml)\n`;
}
const GCAT = (p: any) => (p.category === OFF_DUTY ? 212 : /cap|bouffant/i.test(p.title) && p.category === "More" ? 5602 : ["Scrub Sets", "Tops", "Pants"].includes(p.category) ? 2928 : p.category === "Lab Coats" ? 2292 : p.category === "Patient Wear" ? 1898 : /steth/i.test(p.title) ? 4364 : /gait/i.test(p.title) ? 503006 : /chef coat/i.test(p.title) ? 2396 : /aneroid/i.test(p.title) ? 2496 : 2306);
function feed() {
  const c = configData();
  const items = (sqlite.prepare("SELECT id FROM products WHERE available=1 AND img_ok=1 ORDER BY id").all() as any[]).map(({ id }) => {
    const p = productData(id)!; const v = (n: string) => p.choices.find((k: any) => k.name === n)?.values.map((q: any) => q.v) || [];
    const sizes = v("Size").map(sizeName).filter(Boolean), colors = v("Color");
    const intro = p.details?.intro?.join(" ");
    const desc = [intro || p.body, intro ? p.details?.features?.join(". ") : ""].filter(Boolean).join(" ").slice(0, 4500) || productMeta(p).description;
    const t = (k: string, val: string | number) => `<g:${k}>${x(String(val))}</g:${k}>`;
    return `<item>${t("id", p.id)}<title>${x(plainTitle(p.title).slice(0, 150))}</title><description>${x(desc)}</description><link>${x(SITE_ORIGIN + productPath(p))}</link>${t("image_link", p.images[0])}${p.images.slice(1, 8).map((i) => t("additional_image_link", i)).join("")}` +
      `${t("availability", "in_stock")}${t("price", `${p.price.toFixed(2)} USD`)}${t("condition", "new")}${t("identifier_exists", "no")}${logoPlacements(p.category).length || p.category === OFF_DUTY ? t("brand", "Veroluxus") : ""}${t("google_product_category", GCAT(p))}${t("product_type", p.category)}` +
      `${t("age_group", p.audience === "Kids" ? "kids" : "adult")}${t("gender", p.audience === "Women" ? "female" : "unisex")}${colors.length ? t("color", colors.slice(0, 3).join("/")) : p.fabric === "Printed" ? t("color", "Multicolor") : ""}${sizes.length ? t("size", sizes.length > 1 ? `${sizes[0]}-${sizes[sizes.length - 1]}`.slice(0, 100) : sizes[0].slice(0, 100)) : ""}` +
      `<g:shipping>${t("country", "US")}${t("price", `${(p.price >= c.freeShipOver ? 0 : c.shippingFee).toFixed(2)} USD`)}</g:shipping></item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0"><channel><title>${SITE_NAME}</title><link>${SITE_ORIGIN}</link><description>Medical scrubs, lab coats and uniforms</description>\n${items.join("\n")}\n</channel></rss>\n`;
}

const files = new Map<string, { v: string; t: number; body: string }>();
const cached = (k: string, make: () => string) => { const v = `${catalogVersion}:${getSetting("seo_status", "").slice(0, 40)}`; const h = files.get(k); if (h && h.v === v && Date.now() - h.t < 3600_000) return h.body; const body = make(); files.set(k, { v, t: Date.now(), body }); return body; };

export function seoRoutes(app: Express) {
  app.use((req, _res, next) => { if (req.method === "GET" && !req.path.startsWith("/api/") && !/\.[a-z0-9]{2,5}$/i.test(req.path)) { try { noteVisit(req); } catch {} } next(); });
  app.get("/robots.txt", (_q, r) => { r.type("text/plain").send(robots()); });
  app.get("/sitemap.xml", (_q, r) => { r.type("application/xml").send(cached("sitemap", sitemap)); });
  app.get("/llms.txt", (_q, r) => { r.type("text/plain; charset=utf-8").send(cached("llms", llms)); });
  app.get("/feeds/google.xml", (_q, r) => { r.type("application/xml").send(cached("feed", feed)); });
  app.get(/^\/([a-f0-9]{32})\.txt$/, (q, r, next) => { if ((q.params as any)[0] !== indexNowKey()) return next(); r.type("text/plain").send(indexNowKey()); });
  setInterval(flushStats, 5 * 60_000).unref();
  // Render sends SIGTERM on every deploy: save the counters first.
  process.once("SIGTERM", async () => { await Promise.allSettled([flushStats(), flushVisits()]); process.exit(0); });
}
