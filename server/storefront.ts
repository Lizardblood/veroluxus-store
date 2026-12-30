/** Read-only storefront data, used by both the JSON API and the server-rendered pages. Supplier costs never leave here. */
import { sqlite, getSetting } from "./db";
import { pricing } from "./catalog";
import { pixelId } from "./meta";
import { prettyText, sizeRange, LOGO_COPY_PRODUCT } from "@shared/seo";
import { productReviews, latestReviews } from "./community";
import { offDutyLive, offDutySold, offDutyReturns, offDutyInfo } from "./offduty";
import { OFF_DUTY, isOffDuty } from "@shared/offduty";
import { HOODIE_COPY } from "@shared/hoodies";
import { digitalState } from "./digital";

/** Owner switch: the stitched-logo wording shows only once the supplier has confirmed the embroidery. */
export const logoCopyOn = () => getSetting("logo_copy", "") === "1";

export function card(p: any) {
  const im = JSON.parse(p.images);
  return {
    id: p.id, handle: p.handle, title: p.title, category: p.category, audience: p.audience, fabric: p.fabric,
    image: im[0], image2: im[1] || null, price: p.min_price,
    available: !!p.available, trending: p.rmf_rank != null && p.rmf_rank <= 24, isNew: !!p.is_new,
  };
}

// Trending = supplier best-seller rank + our own paid sales in the last 30 days (weighted heavier) + new-arrival boost
export function trendingIds(limit: number) {
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const sales = new Map<number, number>();
  for (const o of sqlite.prepare("SELECT items FROM orders WHERE status NOT IN ('pending_payment','cancelled') AND created_at > ?").all(since) as any[]) {
    for (const l of JSON.parse(o.items)) sales.set(l.productId, (sales.get(l.productId) || 0) + l.qty);
  }
  const rows = sqlite.prepare("SELECT id, rmf_rank, is_new FROM products WHERE available=1 AND img_ok=1").all() as any[];
  return rows
    .map((r) => ({ id: r.id, score: (r.rmf_rank ? 60 - r.rmf_rank : 0) + (sales.get(r.id) || 0) * 15 + (r.is_new ? 8 : 0) }))
    .filter((r) => r.score > 0).sort((a, b) => b.score - a.score).slice(0, limit).map((r) => r.id);
}

export function configData() {
  const p = pricing();
  return { storeName: process.env.STORE_NAME || "Veroluxus Scrubs", livepayments: !!process.env.STRIPE_SECRET_KEY, freeShipOver: p.freeShipOver, shippingFee: p.shippingFee, metaPixelId: pixelId() || null, ...(offDutySold() ? { offDuty: { live: offDutyLive(), returns: offDutyReturns() } } : {}), ...(digitalState().live ? { digital: digitalState() } : {}) };
}

export function homeData() {
  const byId = (id: number) => sqlite.prepare("SELECT * FROM products WHERE id=?").get(id);
  const trending = trendingIds(12).map(byId).filter(Boolean).map(card);
  const fresh = (sqlite.prepare("SELECT * FROM products WHERE available=1 AND is_new=1 AND img_ok=1 ORDER BY rmf_created DESC LIMIT 8").all() as any[]).map(card);
  const cats = sqlite.prepare("SELECT category, COUNT(*) n, MIN(min_price) from_price, (SELECT images FROM products p2 WHERE p2.category=p.category AND p2.available=1 ORDER BY COALESCE(rmf_rank,999) LIMIT 1) img FROM products p WHERE available=1 GROUP BY category ORDER BY n DESC").all() as any[];
  const total = (sqlite.prepare("SELECT COUNT(*) c FROM products WHERE available=1").get() as any).c;
  const reviews = latestReviews();
  const offDuty = offDutyLive() ? (sqlite.prepare("SELECT * FROM products WHERE available=1 AND category=? ORDER BY id").all(OFF_DUTY) as any[]).map(card) : [];
  return { ...(reviews.length ? { reviews } : {}), ...(offDuty.length ? { offDuty } : {}), trending, fresh, total, categories: cats.map((c) => ({ name: c.category, count: c.n, from: c.from_price, image: c.img ? JSON.parse(c.img)[0] : null })) };
}

export function filterSql(p: Record<string, string>) {
  const where = ["available=1"]; const args: any = {};
  if (p.q) { where.push("(title LIKE @q OR product_type LIKE @q)"); args.q = `%${p.q.slice(0, 100)}%`; }
  for (const k of ["category", "audience", "fabric"]) if (p[k]) { where.push(`${k}=@${k}`); args[k] = p[k]; }
  if (p.plus) where.push(`choices LIKE '%"1_X%'`); // offered in 10X or larger
  return { w: where.join(" AND "), args };
}

export function productsData(p: Record<string, string>) {
  const sort = p.sort || "trending";
  const order = sort === "price_asc" ? "min_price ASC, id" : sort === "price_desc" ? "min_price DESC, id" : sort === "new" ? "rmf_created DESC, id" : "img_ok DESC, COALESCE(rmf_rank, 999) ASC, is_new DESC, rmf_created DESC, id";
  const { w, args } = filterSql(p);
  const per = 24, pg = Math.min(500, Math.max(1, Math.floor(Number(p.page)) || 1));
  const total = (sqlite.prepare(`SELECT COUNT(*) c FROM products WHERE ${w}`).get(args) as any).c;
  const rows = sqlite.prepare(`SELECT * FROM products WHERE ${w} ORDER BY ${order} LIMIT ${per} OFFSET ${(pg - 1) * per}`).all(args) as any[];
  const facets = (col: string) => sqlite.prepare(`SELECT ${col} v, COUNT(*) n FROM products WHERE available=1 GROUP BY ${col} ORDER BY n DESC`).all() as any[];
  return { items: rows.map(card), total, page: pg, pages: Math.ceil(total / per), facets: { category: facets("category"), audience: facets("audience"), fabric: facets("fabric") } };
}

/** The supplier's charts repeat two typos (6X chest 52–65, 5X hip 50–63). Neighbouring rows show the right numbers. */
function fixChart(c: { head: string[]; rows: string[][] }, range: string) {
  return {
    head: c.head,
    rows: c.rows.map((r) => {
      const size = prettyText(r[0]).trim();
      return r.map((cell, i) => {
        let v = prettyText(cell, range);
        if (/^6X$/i.test(size) && /chest/i.test(c.head[i] || "")) v = v.replace(/^52(?=\W*[-–]\W*65)/, "62");
        if (/^5X$/i.test(size) && /hip/i.test(c.head[i] || "")) v = v.replace(/^50(?=\W*[-–]\W*63)/, "60");
        return v;
      });
    }),
  };
}

export function productData(id: number) {
  const p = sqlite.prepare("SELECT * FROM products WHERE id=?").get(id) as any;
  return p ? shapeProduct(p) : null;
}
export function shapeProduct(p: any) {
  const variants = JSON.parse(p.variants).map(({ cost, rawTitle, sku, ...v }: any) => v);
  const related = (sqlite.prepare("SELECT * FROM products WHERE category=? AND id<>? AND available=1 ORDER BY (fabric=?) DESC, (audience=?) DESC, COALESCE(rmf_rank,999), id LIMIT 4").all(p.category, p.id, p.fabric, p.audience) as any[]).map(card);
  const choices = JSON.parse(p.choices || "[]").map((c: any) => ({ name: c.name, values: c.values.map(({ v, hex, addPrice }: any) => ({ v, hex, addPrice: c.name === "Color" ? 0 : addPrice })) }));
  const range = sizeRange((choices.find((c: any) => c.name === "Size")?.values || []).map((v: any) => v.v));
  const d = p.details ? JSON.parse(p.details) : null;
  const colors = choices.find((c: any) => c.name === "Color")?.values.length || 0;
  // The supplier's text quotes a catalog-wide color count; show the number this product really offers.
  const t = (x: string) => { const s = prettyText(x, range); return colors ? s.replace(/\b[2-9]\d( (?:solid )?colou?rs)\b/gi, `${colors}$1`) : s; };
  const jogger = /jogger/i.test(p.title);
  const reviews = productReviews(p.id);
  const details = d ? { ...d, intro: d.intro.map(t), features: d.features.filter((f: string) => !(jogger && /straight[- ]leg/i.test(f))).map(t), care: d.care.map(t), charts: d.charts.map((c: any) => fixChart(c, range)) } : null;
  // The four lead hoodies carry their own supplied story, so the older one-line intro steps aside.
  const story = HOODIE_COPY[p.id]?.story; if (story && details) details.intro = [];
  return { ...card(p), ...(reviews.length ? { reviews } : {}), ...(p.id === LOGO_COPY_PRODUCT && logoCopyOn() ? { logoCopy: true } : {}), ...(isOffDuty(p.id) ? { offDuty: offDutyInfo(p.id) } : {}), body: story || (jogger ? t(p.body || "").replace(/[ ,]*straight[- ]leg(?: style)?/gi, "") : t(p.body || "")), images: JSON.parse(p.images) as string[], options: JSON.parse(p.options), variants, choices, details, related };
}

export const verification = () => ({ google: getSetting("google_verify", ""), bing: getSetting("bing_verify", "") });
