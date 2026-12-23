/** Off-Duty: printed styles kept as private drafts until Ember confirms them against the supplier's drafts and the owner publishes.
 *  Only a published (or paused) style has a row in `products`, so an unfinished one can't be seen, searched or bought. */
import crypto from "node:crypto";
import sharp from "sharp";
import type { Express, Request, Response, NextFunction } from "express";
import express from "express";
import { z } from "zod";
import { sqlite, getSetting, setSetting } from "./db";
import { saveImage, loadImage } from "./persist";
import { bumpCatalog, pricing } from "./catalog";
import { shapeProduct } from "./storefront";
import { SITE_ORIGIN, productPath } from "@shared/seo";
import { OFF_DUTY, deliveryText, returnsShort, type Timing } from "@shared/offduty";

type Kind = "hoodie" | "crewneck" | "tee";
type Photo = { id: string; kind: "mockup" | "sample"; w: number; h: number };
type Draft = Timing & {
  id: number; kind: Kind; title: string; price: number; cost: number; costSource: "brief" | "assumed" | "Ember"; colors: { name: string; hex: string }[]; sizes: string[];
  fabric: string; intro: string; features: string[]; care: string[]; chart: { head: string[]; rows: string[][] } | null; design_ref: string; photos: Photo[];
  confirmed: string | null; state: "draft" | "live" | "paused"; published_at: string | null;
};
type Store = { items: Draft[]; shippingOk: string; returns: "" | "defects" | "exchange"; preview: string };

const SITE = (process.env.SITE_URL || SITE_ORIGIN).replace(/\/$/, "");
const iso = () => new Date().toISOString();
/** What the supplier charges to ship: [first item, each extra]. Estimates until Ember reports real ones. */
const SHIP: Record<Kind, [number, number]> = { hoodie: [10.3, 6.51], crewneck: [7.4, 6.51], tee: [5, 1.6] };
const MARK = "Small gold VL monogram on the front, large VL with gold rule and Est. Winter on the back";
function seed(): Draft[] {
  const base = (id: number, kind: Kind, title: string, price: number, cost: number, costSource: "brief" | "assumed", intro: string): Draft => ({
    id, kind, title, price, cost, costSource, colors: [], sizes: kind === "tee" ? ["S", "M", "L", "XL", "2XL", "3XL"] : ["S", "M", "L", "XL", "2XL"], fabric: "", intro,
    features: [kind === "tee" ? "Oversized fit" : kind === "hoodie" ? "Heavyweight hoodie" : "Crewneck sweatshirt", MARK, ...(kind === "hoodie" ? ["Heartbeat line on the sleeve that runs into the VL"] : [])],
    care: [], chart: null, design_ref: "", photos: [], confirmed: null, state: "draft", published_at: null,
    origin: kind === "crewneck" ? "INTL" : "US", make: [1, 2], ship: kind === "crewneck" ? [9, 14] : [3, 5],
  });
  return [
    base(900001, "hoodie", "Dressed for the Long Shift Hoodie", 69.99, 28.97, "brief", "The one you reach for on the drive home. Our first line, on a heavyweight hoodie made for everything after clock-out."),
    base(900002, "hoodie", "My Patience Is On Backorder Hoodie", 74.99, 28.97, "assumed", "Stock is low and there's no delivery date. A heavyweight hoodie for the day after the day you just had."),
    base(900003, "hoodie", "Survived the Call Light Olympics Hoodie", 74.99, 28.97, "assumed", "Every room, all at once, and you still made it out. A heavyweight hoodie for the ones who answered them all."),
    base(900004, "hoodie", "Day Shift Energy Hoodie", 74.99, 28.97, "assumed", "Up before the sun and somehow still kind about it. A heavyweight hoodie for the 7 a.m. crowd."),
    base(900005, "hoodie", "I Paused My Charting For This Hoodie", 74.99, 28.97, "assumed", "So it had better be good. A heavyweight hoodie for the rare hour when nobody needs a note signed."),
    base(900006, "crewneck", "Night Shift Crewneck", 54.99, 17.98, "brief", "For the ones who say good morning at bedtime. A crewneck sweatshirt for the quiet hours and the long sleep after."),
    base(900007, "tee", "Do Not Disturb. Recharging Tee", 39.99, 12.98, "brief", "Wear it on your day off and let the shirt do the talking. An oversized tee for doing nothing, properly."),
    base(900008, "tee", "I Survived Another 12 Tee", 39.99, 12.98, "assumed", "Twelve hours, give or take three. An oversized tee for the walk to the car and the day that follows."),
    base(900009, "tee", "Powered by Coffee & Chaos Tee", 39.99, 12.98, "assumed", "The two things every unit runs on. An oversized tee for people who have never finished a hot cup."),
    base(900010, "hoodie", "Scrubs Off. Snacks On. Hoodie", 75.99, 28.97, "assumed", "The best part of getting home, in the right order. A heavyweight hoodie for the couch, the blanket and whatever is left in the pantry."),
    base(900011, "hoodie", "Charting & Chilling Hoodie", 75.99, 28.97, "assumed", "One of these you do for work. A heavyweight hoodie for the other one."),
    base(900012, "hoodie", "7A To 7P. Handled. Hoodie", 75.99, 28.97, "assumed", "Twelve hours, start to finish, and you took care of it. A heavyweight hoodie for everything after seven."),
  ];
}
let memo: Store | null = null;
function data(): Store {
  if (memo) return memo;
  try { memo = JSON.parse(getSetting("offduty", "")) as Store; }
  catch { memo = { items: seed(), shippingOk: "", returns: "", preview: crypto.randomBytes(18).toString("base64url") }; void setSetting("offduty", JSON.stringify(memo)); }
  // Styles added to the list since this was saved join as hidden drafts; saved ones are never touched.
  const added = seed().filter((x) => !memo!.items.some((y) => y.id === x.id));
  if (added.length) { memo = { ...memo!, items: [...memo!.items, ...added] }; void setSetting("offduty", JSON.stringify(memo)); }
  return memo!;
}
function save(s: Store) { memo = s; void setSetting("offduty", JSON.stringify(s)); project(); }
const put = (d: Draft) => save({ ...data(), items: data().items.map((x) => (x.id === d.id ? d : x)) });
const find = (id: unknown) => data().items.find((x) => x.id === Number(id));
export const offDutyLive = () => !!sqlite.prepare("SELECT 1 FROM products WHERE category=? AND available=1 LIMIT 1").get(OFF_DUTY);
/** Sold now or before (paused): its terms must stay on the policy pages for people who already bought. */
export const offDutySold = () => data().items.some((d) => d.state !== "draft" || d.published_at);
export const offDutyReturns = () => data().returns || null;

const photoUrl = (p: Photo) => `${SITE}/media/${p.id}.jpg`;
/** The draft in the shape every other product has. */
function row(d: Draft, available = true) {
  const chart = d.chart ? [d.chart] : [];
  return {
    id: d.id, handle: `off-duty-${d.id}`, title: d.title, body: [d.intro, ...d.features].join(" "), product_type: `${OFF_DUTY} ${d.kind}`, category: OFF_DUTY, audience: "Unisex", fabric: "Other",
    options: JSON.stringify([{ name: "Title", values: ["Default Title"] }]),
    variants: JSON.stringify([{ id: d.id * 10, sku: null, available, cost: d.cost, price: d.price, options: ["Default Title"], rawTitle: "Default Title" }]),
    images: JSON.stringify(d.photos.map(photoUrl)), min_price: d.price, min_cost: d.cost, available: available ? 1 : 0, rmf_rank: null, is_new: 0, rmf_created: d.published_at, synced_at: d.published_at, img_ok: 1,
    choices: JSON.stringify([{ name: "Color", values: d.colors.map((c) => ({ v: c.name, hex: c.hex, addPrice: 0, addCost: 0 })) }, { name: "Size", values: d.sizes.map((v) => ({ v, addPrice: 0, addCost: 0 })) }]),
    details: JSON.stringify({ intro: [d.intro], features: [...(d.fabric ? [d.fabric] : []), ...d.features], charts: chart, care: d.care }),
  };
}
const COLS = Object.keys(row(seed()[0]));
function project() {
  sqlite.transaction(() => {
    for (const d of data().items) {
      if (d.state === "draft") sqlite.prepare("DELETE FROM products WHERE id=?").run(d.id);
      else sqlite.prepare(`INSERT OR REPLACE INTO products (${COLS.join(",")}) VALUES (${COLS.map((c) => "@" + c).join(",")})`).run(row(d, d.state === "live"));
    }
  })();
  bumpCatalog();
}
/** What an order line needs beyond the ordinary price fields. */
export function offDutyLine(id: number) {
  const d = find(id); if (!d) return {};
  return { supplier: "Tapstitch", origin: d.origin, supplierShipping: SHIP[d.kind], designRef: d.design_ref || null, returnRule: data().returns, delivery: deliveryText(d) };
}
export const offDutyInfo = (id: number) => { const d = find(id); return d ? { delivery: deliveryText(d), returns: returnsShort(data().returns) } : undefined; };

// ---------- Readiness ----------
const shipKey = () => { const p = pricing(); return `${p.shippingFee}|${p.freeShipOver}`; };
function detailGaps(d: Draft) {
  const g: string[] = [];
  if (!d.colors.length) g.push("colors");
  if (d.costSource === "assumed") g.push("actual cost");
  if (!d.fabric) g.push("fabric and weight");
  if (!d.care.length) g.push("care instructions");
  if (!d.chart) g.push("size chart"); else if (d.sizes.some((s) => !d.chart!.rows.some((r) => r[0].toUpperCase() === s))) g.push("size chart rows for every size");
  if (!d.design_ref) g.push("Tapstitch design reference");
  if (d.photos.length < 2) g.push("photos of front and back");
  return g;
}
const nameHold = (d: Draft) => (/olympi/i.test(d.title) ? "The name uses “Olympics”, a protected trademark. Rename it and change the print." : "");
function blockers(d: Draft) {
  const s = data(), g = detailGaps(d);
  return [
    nameHold(d), g.length ? `Ember still needs to add: ${g.join(", ")}` : !d.confirmed ? "Ember hasn't confirmed it matches the Tapstitch draft" : "",
    s.shippingOk !== shipKey() ? "Approve shipping" : "", !s.returns ? "Choose the size-exchange policy" : "",
  ].filter(Boolean);
}
const previewUrl = (d: Draft) => `${SITE}/preview/${d.id}?k=${data().preview}`;
/** One item, delivered, paid by card. Shipping income is included when the item is under the free-shipping line. */
function profit(d: Draft) {
  const p = pricing(), total = d.price + (d.price >= p.freeShipOver ? 0 : p.shippingFee);
  return Math.round((total - d.cost - SHIP[d.kind][0] - total * 0.029 - 0.3) * 100) / 100;
}
const emberView = (d: Draft) => ({
  id: d.id, type: d.kind, title: d.title, price: d.price, cost: d.cost, cost_source: d.costSource, state: d.state, origin: d.origin, production_days: d.make, shipping_days: d.ship, colors: d.colors, sizes: d.sizes, fabric: d.fabric,
  intro: d.intro, features: d.features, care: d.care, size_chart: d.chart, design_ref: d.design_ref, photos: d.photos.map((p) => ({ ...p, url: photoUrl(p) })), missing: detailGaps(d), confirmed_at: d.confirmed, on_hold: nameHold(d) || null,
  preview_url: previewUrl(d), page_url: d.state === "live" ? SITE_ORIGIN + productPath(d) : null,
});

// ---------- Editing ----------
const text = (max: number) => z.string().trim().min(1).max(max).refine((s) => !/tapstitch|\brmf\b|print[- ]on[- ]demand|dropship/i.test(s), "Customer-facing text can't name suppliers");
const days = z.tuple([z.number().int().min(1).max(60), z.number().int().min(1).max(60)]).refine(([a, b]) => a <= b, "Use [fewest, most]");
const SIZES = ["XS", "S", "M", "L", "XL", "2XL", "3XL"];
const unique = (a: string[]) => new Set(a.map((x) => x.toLowerCase())).size === a.length;
const patch = z.object({
  cost: z.number().positive().max(200), origin: z.enum(["US", "INTL"]), production_days: days, shipping_days: days,
  colors: z.array(z.object({ name: text(40), hex: z.string().regex(/^#[0-9a-f]{6}$/i, "Use a color like #1A1A1A") }).strict()).min(1).max(30).refine((c) => unique(c.map((x) => x.name)), "Each color once"),
  sizes: z.array(z.enum(SIZES as [string, ...string[]])).min(1).refine(unique, "Each size once"),
  fabric: text(160), intro: text(600), features: z.array(text(160)).min(1).max(10), care: z.array(text(160)).min(1).max(8),
  size_chart: z.object({ head: z.array(text(40)).min(2).max(8), rows: z.array(z.array(text(20))).min(1).max(10) }).strict().refine((c) => c.rows.every((r) => r.length === c.head.length), "Every row needs one value per column"),
  design_ref: z.string().trim().min(1).max(300), photos: z.array(z.string()).max(12),
}).partial().strict();
const fail = (r: Response, status: number, message: string, extra = {}) => { r.status(status).json({ message, ...extra }); };
const LOCKED = "This one is on sale. Pause it first, then edit, confirm, and ask Dejuin to publish it again.";

function edit(d: Draft, body: unknown, r: Response) {
  if (d.state === "live") return fail(r, 409, LOCKED);
  const p = patch.safeParse(body);
  if (!p.success) { const i = p.error.issues[0]; return fail(r, 400, `${i.path.join(".") || "body"}: ${i.message}`); }
  const { production_days, shipping_days, size_chart, photos, sizes, ...rest } = p.data;
  if (!Object.keys(p.data).length) return fail(r, 400, "Nothing to change");
  const keep = photos?.map((id) => d.photos.find((x) => x.id === id));
  if (keep?.some((x) => !x) || (photos && new Set(photos).size !== photos.length)) return fail(r, 400, "photos: list existing photo ids, each once, in display order");
  put({ ...d, ...rest, ...(rest.cost ? { costSource: "Ember" as const } : {}), ...(production_days ? { make: production_days } : {}), ...(shipping_days ? { ship: shipping_days } : {}), ...(size_chart ? { chart: size_chart } : {}),
    ...(sizes ? { sizes: SIZES.filter((s) => sizes.includes(s)) } : {}), ...(keep ? { photos: keep as Photo[] } : {}), confirmed: null });
  r.json({ item: emberView(find(d.id)!) });
}
async function upload(d: Draft, q: Request, r: Response) {
  if (d.state === "live") return fail(r, 409, LOCKED);
  if (d.photos.length >= 12) return fail(r, 409, "12 photos is the limit. Remove one first.");
  if (!Buffer.isBuffer(q.body) || !q.body.length) return fail(r, 415, "Send the image file itself as the body, with Content-Type image/jpeg, image/png or image/webp");
  let out: { data: Buffer; info: sharp.OutputInfo };
  try {
    const im = sharp(q.body, { limitInputPixels: 80_000_000 }), m = await im.metadata();
    if (!["jpeg", "png", "webp"].includes(m.format || "")) return fail(r, 415, "Use a JPEG, PNG or WebP image");
    if (Math.min(m.width || 0, m.height || 0) < 1200) return fail(r, 422, `This image is ${m.width} × ${m.height}. Photos need at least 1200 pixels on each side.`);
    out = await im.rotate().resize(2400, 2400, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).toColorspace("srgb").jpeg({ quality: 90, chromaSubsampling: "4:4:4" }).toBuffer({ resolveWithObject: true });
  } catch { return fail(r, 422, "That file couldn't be read as an image"); }
  const id = crypto.randomBytes(12).toString("hex");
  try { await saveImage(id, out.data); } catch (e: any) { console.error("[offduty] photo not saved:", e.message); return fail(r, 502, "The photo couldn't be saved. Try again."); }
  const now = find(d.id)!; // may have changed while the photo was processed
  if (now.state === "live") return fail(r, 409, LOCKED);
  put({ ...now, photos: [...now.photos, { id, kind: q.query.kind === "sample" ? "sample" : "mockup", w: out.info.width, h: out.info.height }], confirmed: null });
  r.status(201).json({ item: emberView(find(d.id)!) });
}
function confirm(d: Draft, r: Response) {
  if (d.state === "live") return r.json({ item: emberView(d), unchanged: true });
  const g = detailGaps(d); if (g.length) return fail(r, 409, `Still missing: ${g.join(", ")}`, { missing: g });
  put({ ...d, confirmed: iso() }); r.json({ item: emberView(find(d.id)!) });
}

const WIDTHS = [200, 400, 640, 800, 1200, 1600, 2400];
export function offDutyRoutes(app: Express, admin: (q: Request, r: Response, n: NextFunction) => void) {
  project();
  const raw = express.raw({ type: "image/*", limit: "25mb" });
  const item = (f: (d: Draft, q: Request, r: Response) => unknown) => (q: Request, r: Response) => { const d = find(q.params.id); if (!d) return fail(r, 404, "Off-Duty item not found"); return f(d, q, r); };

  app.get("/media/:file", async (q, r) => {
    const id = /^([0-9a-f]{24})\.jpg$/.exec(String(q.params.file))?.[1];
    if (!id) return r.status(404).type("text").send("Not found");
    const want = Number(q.query.width), w = want ? WIDTHS.find((x) => x >= want) || 2400 : 2400, key = w === 2400 ? id : `${id}@${w}`;
    try {
      let b = await loadImage(key);
      if (!b && key !== id) { const full = await loadImage(id); if (full) { b = await sharp(full).resize(w, undefined, { withoutEnlargement: true }).jpeg({ quality: 86, chromaSubsampling: "4:4:4" }).toBuffer(); await saveImage(key, b, false); } }
      if (!b) return r.status(404).type("text").send("Not found");
      r.set({ "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" }).send(b);
    } catch (e: any) { console.error("[offduty] photo:", e.message); r.status(503).set("Cache-Control", "no-store").type("text").send("Try again"); }
  });
  /** Private look at a draft. Needs the secret in the link; the page can't add to the bag. */
  app.get("/api/offduty/preview/:id", (q, r) => {
    const d = find(q.params.id), a = Buffer.from(String(q.query.k || "")), b = Buffer.from(data().preview);
    r.set({ "Cache-Control": "no-store", "X-Robots-Tag": "noindex" });
    if (!d || a.length !== b.length || !crypto.timingSafeEqual(a, b)) return fail(r, 404, "Not found");
    r.json({ ...shapeProduct(row(d)), related: [] });
  });

  // ----- Ember (the access key is checked for everything under /api/ember) -----
  const E = "/api/ember/v1/off-duty";
  app.get(E, (_q, r) => { r.json({ items: data().items.map(emberView) }); });
  app.get(`${E}/:id`, item((d, _q, r) => r.json({ item: emberView(d) })));
  app.patch(`${E}/:id`, item((d, q, r) => edit(d, q.body, r)));
  app.post(`${E}/:id/photos`, raw, item((d, q, r) => upload(d, q, r)));
  app.post(`${E}/:id/confirm`, item((d, _q, r) => confirm(d, r)));
  app.post(`${E}/:id/pause`, item((d, _q, r) => { if (d.state === "draft") return fail(r, 409, "This one isn't on sale"); put({ ...d, state: "paused" }); r.json({ item: emberView(find(d.id)!) }); }));

  // ----- Owner -----
  const view = () => ({
    shipping: { ...pricing(), approved: data().shippingOk === shipKey() }, returns: data().returns,
    items: data().items.map((d) => ({ id: d.id, title: d.title, price: d.price, cost: d.cost, costSource: d.costSource, state: d.state, image: d.photos[0] ? photoUrl(d.photos[0]) : null, blockers: blockers(d), profit: profit(d), preview: previewUrl(d) })),
  });
  app.get("/api/admin/offduty", admin, (_q, r) => { r.json(view()); });
  app.post("/api/admin/offduty/:id/photos", admin, raw, item((d, q, r) => upload(d, q, r)));
  app.post("/api/admin/offduty", admin, (q, r) => {
    const { action, id, title, price, value } = q.body || {}, d = find(id);
    if (action === "shipping") save({ ...data(), shippingOk: value === true ? shipKey() : "" });
    else if (action === "returns") { if (!["defects", "exchange"].includes(value)) return fail(r, 400, "Choose a policy"); save({ ...data(), returns: value }); }
    else if (!d) return fail(r, 404, "Off-Duty item not found");
    else if (action === "edit") {
      if (d.state === "live") return fail(r, 409, "Pause it before changing the name or price");
      const t = text(80).safeParse(title), p = z.number().min(5).max(500).safeParse(price);
      if (!t.success || !p.success) return fail(r, 400, "Enter a name and a price between $5 and $500");
      put({ ...d, title: t.data, price: Math.round(p.data * 100) / 100, ...(t.data !== d.title ? { confirmed: null } : {}) }); // a new name means new print art to check
    }
    else if (action === "publish") {
      const b = blockers(d); if (b.length) return fail(r, 409, b[0]);
      put({ ...d, state: "live", published_at: d.published_at || iso() });
    }
    else if (action === "pause") { if (d.state === "live") put({ ...d, state: "paused" }); }
    else if (action === "remove") put({ ...d, state: "draft" });
    else return fail(r, 400, "Unknown action");
    r.json(view());
  });
}
