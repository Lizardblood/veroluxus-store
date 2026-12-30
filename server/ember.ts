/** Ember (the owner's AI operations assistant): signed event webhook, a scoped access key and a small API.
 *  Everything here sits beside the store. A failure in this file must never affect checkout, emails or the dashboard. */
import crypto from "node:crypto";
import type { Express, Request, Response, NextFunction } from "express";
import { sqlite, getSetting, setSetting } from "./db";
import { parseOrder, getOrder, getOrderByNumber, updateOrder, addLog, notify, buildRmfCartUrl } from "./orders";
import { listTickets, setTicketStatus } from "./support";
import { productData } from "./storefront";
import { type Part, partsOf, partLines, hasTap, isTap, isPrint, rmfLines, orderStage } from "./parts";
import { SITE_ORIGIN, CARE_EMAIL, productPath } from "@shared/seo";

const sha = (s: string) => crypto.createHash("sha256").update(s).digest("hex");
const load = <T,>(k: string, d: T): T => { try { return JSON.parse(getSetting(k, "")) as T; } catch { return d; } };
const iso = () => new Date().toISOString();

/** What Ember may see of an order. Cost and profit fields stay out; `supplierView` adds what it needs to buy one. */
export function emberOrder(o: any) {
  return {
    id: o.id, number: o.number, status: o.status, created_at: o.created_at, updated_at: o.updated_at, preview: o.payment_mode === "test",
    items: o.items.map((l: any) => ({ product_id: l.productId, variant_id: l.variantId, product: l.title, options: l.variantTitle, color: l.attrs?.Color || null, size: l.attrs?.Size || null, qty: l.qty, unit_price: l.price, line_total: Math.round(l.price * l.qty * 100) / 100, supplier: l.supplier || "RMF" })),
    totals: { subtotal: o.subtotal, shipping: o.shipping, total: o.total, refunded: refundedTotal(o), currency: "USD" },
    customer: { name: o.name, email: o.email, phone: o.phone || null },
    shipping_address: { name: o.name, address1: o.address1, address2: o.address2 || null, city: o.city, state: o.state, zip: o.zip, country: o.country || "US" },
    tracking: o.tracking ? { carrier: o.carrier, number: o.tracking } : null,
    ...(hasTap(o) ? { shipments: partsOf(o).map((p) => ({ supplier: p.supplier, origin: p.origin, status: p.status, supplier_order_id: p.order_id, tracking: p.tracking ? { carrier: p.carrier, number: p.tracking } : null, items: partLines(o, p.key).map((l) => ({ product: l.title, options: l.variantTitle, qty: l.qty })) })) } : {}),
  };
}
const refundedTotal = (o: any) => o.log.reduce((m: number, l: any) => Math.max(m, Number(/^Refunded so far: \$([\d.]+)/.exec(l.msg)?.[1] || 0)), 0);

// ---------- Events ----------
export type EventType = "order.created" | "order.paid" | "order.placed" | "order.shipped" | "order.refunded" | "customer.message";
type Ev = { id: string; type: string; at: string; body: string; state: "recorded" | "pending" | "delivered" | "failed"; tries: number; next: number; note?: string };
type Hook = { url: string; secret: string; on: boolean };
const KEEP = 300;
const WAIT_MIN = [1, 5, 30, 120, 360, 720, 1440];
const events = () => load<Ev[]>("ember_events", []);
const hook = () => load<Hook>("ember_webhook", { url: "", secret: "", on: false });
const hookReady = (h = hook()) => h.on && !!h.url && !!h.secret;
function saveEvents(list: Ev[]) {
  // Oldest finished events go first, so an undelivered one is never dropped to make room.
  let over = list.length - KEEP;
  setSetting("ember_events", JSON.stringify(over > 0 ? list.filter((e) => !(over > 0 && e.state !== "pending" && over--)) : list));
}

/** Record an event and send it if a webhook is connected. `once` makes repeats (webhook plus fallback) a single event. */
export function emit(type: EventType, once: string, data: Record<string, unknown>) {
  try {
    const id = "evt_" + sha(`${type}|${once}`).slice(0, 24);
    const list = events();
    if (list.some((e) => e.id === id)) return;
    const at = iso(), ready = hookReady();
    list.push({ id, type, at, body: JSON.stringify({ id, type, created_at: at, data }), state: ready ? "pending" : "recorded", tries: 0, next: 0 });
    saveEvents(list);
    if (ready) setImmediate(() => void flush());
  } catch (e: any) { console.error("[ember] event not recorded:", type, e.message); }
}
export const emitOrder = (type: EventType, o: any, once = o.number, extra: Record<string, unknown> = {}) => emit(type, once, { order: emberOrder(o), ...extra });

/** paid -> placed, by the owner or Ember. Records it; never contacts the supplier. */
export function placeOrder(o: any, by: "owner" | "Ember", supplierOrder = "", note = "") {
  const placed = updateOrder(o.id, { status: "placed", rmf_order: supplierOrder || null }, `Placed with supplier${supplierOrder ? ` (#${supplierOrder})` : ""} by ${by}`);
  if (note) addLog(o.id, `${by} note: ${note}`);
  emitOrder("order.placed", placed, placed.number, { placed: { by, supplier: "RMF", supplier_order_id: supplierOrder || null } });
  return getOrder(o.id);
}

// Orders with Off-Duty items: every supplier's part moves on its own, and the order follows the slowest one.
type Moved = { order?: any; error?: string; unchanged?: boolean };
function movePart(o: any, key: string, ch: Partial<Part>, msg: string) {
  const parts = partsOf(o).map((p) => (p.key === key ? { ...p, ...ch } : p)), rmf = parts.find((p) => p.key === "RMF");
  const last = ch.tracking ? { tracking: ch.tracking, carrier: ch.carrier } : {};
  return updateOrder(o.id, { parts: JSON.stringify(parts), status: orderStage(parts), rmf_order: rmf ? rmf.order_id : null, ...last }, msg);
}
const partName = (p: Part) => (p.supplier === "Tapstitch" ? `Tapstitch${p.origin === "INTL" ? " international" : ""}` : p.supplier);
const open = (o: any) => !["pending_payment", "cancelled"].includes(o.status);
export function placePart(o: any, key: string, by: "owner" | "Ember" | "the store", num = "", note = ""): Moved {
  const p = partsOf(o).find((x) => x.key === key)!;
  if (!open(o)) return { error: `Only a paid order can be marked placed. This one is ${o.status}.` };
  if (p.status !== "paid") {
    if (num && p.order_id && num !== p.order_id) return { error: `Already placed as supplier order ${p.order_id}. Check with Dejuin: this may be a duplicate purchase.` };
    if (num && !p.order_id) return { order: movePart(o, key, { order_id: num }, `Placed with supplier: ${partName(p)} order number #${num} added by ${by}`) };
    return { order: o, unchanged: true };
  }
  const done = movePart(o, key, { status: "placed", order_id: num || null }, `Placed with supplier: ${partName(p)}${num ? ` #${num}` : ""} by ${by}`);
  if (note) addLog(o.id, `${by} note: ${note}`);
  emitOrder("order.placed", done, `${o.number}|${key}`, { placed: { by, supplier: p.supplier, origin: p.origin, supplier_order_id: num || null } });
  return { order: getOrder(o.id) };
}
export async function shipPart(o: any, key: string, by: "owner" | "Ember" | "the store", tracking: string, carrier: string): Promise<Moved> {
  const p = partsOf(o).find((x) => x.key === key)!;
  if (p.status === "shipped" && p.tracking === tracking && p.carrier === carrier) return { order: o, unchanged: true };
  if (!open(o) || (p.status !== "placed" && p.status !== "shipped")) return { error: `Only a part that has been placed can be shipped. This one is ${open(o) ? p.status : o.status}.` };
  const done = movePart(o, key, { status: "shipped", tracking, carrier }, `Shipped: ${carrier} ${tracking} (by ${by})`), all = partsOf(done);
  emitOrder("order.shipped", done, `${o.number}|${carrier}|${tracking}`);
  await notify("customer_shipped", { ...done, tracking, carrier, shipment: { items: partLines(done, key).map((l) => `${l.qty} × ${l.title} (${l.variantTitle})`).join("\n"), partial: all.length > 1, more: all.some((x) => x.status === "paid" || x.status === "placed") } });
  return { order: getOrder(o.id) };
}
export function deliverPart(o: any, key: string, by: "owner" | "Ember" | "the store"): Moved {
  const p = partsOf(o).find((x) => x.key === key)!;
  if (p.status === "delivered") return { order: o, unchanged: true };
  if (!open(o) || p.status !== "shipped") return { error: `Only a shipped part can be marked delivered. This one is ${open(o) ? p.status : o.status}.` };
  return { order: movePart(o, key, { status: "delivered" }, `Marked delivered: ${partLines(o, key).map((l) => l.title).join(", ")} (by ${by})`) };
}
/** The part a request means. Both fields are optional when they aren't needed to tell parts apart. */
function pickPart(o: any, b: any): Part | string {
  const all = partsOf(o), s = String(b?.supplier ?? "").trim().toUpperCase(), g = String(b?.origin ?? "").trim().toUpperCase();
  const hit = all.filter((p) => (!s || p.supplier.toUpperCase() === s) && (!g || p.origin === g));
  return hit.length === 1 ? hit[0] : `Say which part: ${all.map((p) => `{"supplier":"${p.supplier}"${p.supplier === "Tapstitch" ? `,"origin":"${p.origin}"` : ""}}`).join(" or ")}`;
}
const tapViews = (o: any) => partsOf(o).filter((p) => p.supplier === "Tapstitch").map((p) => ({
  supplier: "Tapstitch", origin: p.origin, status: p.status, order_id: p.order_id,
  items: partLines(o, p.key).map((l) => ({ product: l.title, design_ref: l.designRef, color: l.attrs.Color, size: l.attrs.Size, qty: l.qty, expected_cost: l.cost })),
}));
/** Printed kits, pads and badge cards. `automatic` parts are sent to the printer by the store; the rest are ordered by hand. */
const printViews = (o: any) => partsOf(o).filter((p) => p.supplier !== "RMF" && p.supplier !== "Tapstitch").map((p) => ({ supplier: p.supplier, status: p.status, order_id: p.order_id, automatic: p.supplier !== "ScrubPocket" && p.status !== "paid", items: partLines(o, p.key).map((l) => ({ product: l.title, art: l.sku, qty: l.qty })) }));
const supplierView = (o: any) => !rmfLines(o).length ? null : ["pending_payment", "cancelled"].includes(o.status) ? null : {
  supplier: "RMF", order_id: o.rmf_order || null, cart_url: o.rmf_cart_url || buildRmfCartUrl(o),
  embroidery: o.items.filter((l: any) => l.logo?.length).map((l: any) => ({ product: l.title, qty: l.qty, positions: l.logo })),
  checks_done: o.log.some((l: any) => /^Pre-check/.test(l.msg)), warnings: o.issues,
};

export const sign = (secret: string, t: number, body: string) => `t=${t},v1=${crypto.createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}`;
async function send(h: Hook, e: { id: string; type: string; body: string }) {
  const t = Math.floor(Date.now() / 1000);
  const r = await fetch(h.url, {
    method: "POST", redirect: "manual", signal: AbortSignal.timeout(10_000), body: e.body,
    headers: { "Content-Type": "application/json", "User-Agent": "Veroluxus-Webhook/1", "X-Veroluxus-Event": e.type, "X-Veroluxus-Event-Id": e.id, "X-Veroluxus-Signature": sign(h.secret, t, e.body) },
  });
  if (!r.ok) throw new Error(`answered ${r.status}`);
}
let busy = false;
export async function flush() {
  if (busy) return;
  busy = true;
  try {
    for (;;) {
      const h = hook();
      const e = hookReady(h) ? events().find((x) => x.state === "pending" && x.next <= Date.now()) : undefined;
      if (!e) break;
      let ch: Partial<Ev>;
      try { await send(h, e); ch = { state: "delivered", tries: e.tries + 1, note: undefined }; }
      catch (err: any) {
        const wait = WAIT_MIN[e.tries];
        ch = { state: wait ? "pending" : "failed", tries: e.tries + 1, next: Date.now() + (wait || 0) * 60_000, note: String(err.message).slice(0, 120) };
      }
      saveEvents(events().map((x) => (x.id === e.id ? { ...x, ...ch } : x))); // re-read: more may have arrived while sending
    }
  } catch (e: any) { console.error("[ember] delivery:", e.message); }
  finally { busy = false; }
}

// ---------- Refunds (Stripe is the source of truth; refunds stay the owner's decision) ----------
type StripeGet = (path: string) => Promise<any>;
let refundStatus = { at: "", error: "" };
let chain: Promise<unknown> = Promise.resolve();
export function recordRefund(stripe: StripeGet, chargeId: string) {
  const run = chain.catch(() => {}).then(async () => {
    const c = await stripe(`charges/${encodeURIComponent(chargeId)}`);
    const total = (c.amount_refunded || 0) / 100;
    if (!total || !c.payment_intent) return;
    const s = (await stripe(`checkout/sessions?payment_intent=${encodeURIComponent(c.payment_intent)}&limit=1`)).data?.[0];
    const o = s && getOrder(Number(s.client_reference_id));
    if (!o || o.stripe_session !== s.id) return;
    const before = refundedTotal(o);
    if (total <= before) return;
    const amount = Math.round((total - before) * 100) / 100;
    addLog(o.id, `Refunded so far: $${total.toFixed(2)} of $${o.total.toFixed(2)}`);
    const now = getOrder(o.id);
    emitOrder("order.refunded", now, `${o.number}|${total}`, { refund: { amount, total_refunded: total, full: total >= o.total } });
    await notify("customer_refunded", { ...now, refund_amount: amount });
  });
  chain = run;
  return run;
}
async function checkRefunds(stripe: StripeGet) {
  try {
    let since = Number(getSetting("refund_since", "0"));
    if (!since) { since = Math.floor(Date.now() / 1000); setSetting("refund_since", String(since)); }
    const from = Math.max(since, Math.floor(Date.now() / 1000) - 7 * 86400);
    const list = (await stripe(`refunds?limit=100&created[gte]=${from}`)).data || [];
    for (const id of new Set<string>(list.map((r: any) => r.charge).filter(Boolean))) await recordRefund(stripe, id);
    refundStatus = { at: iso(), error: "" };
  } catch (e: any) { refundStatus = { at: iso(), error: e.message }; console.error("[ember] refund check:", e.message); }
}

// ---------- Access key ----------
type Key = { hash: string; hint: string; at: string };
const keyOf = () => load<Key | null>("ember_key", null);
let lastUsed = "";
const hits = { n: 0, t: 0 };
function ember(req: Request, res: Response, next: NextFunction) {
  const k = keyOf(), given = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "").trim();
  if (!k || !given || !crypto.timingSafeEqual(Buffer.from(sha(given)), Buffer.from(k.hash))) return res.status(401).json({ message: "Invalid or missing access key" });
  if (Date.now() - hits.t > 60_000) { hits.n = 0; hits.t = Date.now(); }
  if (++hits.n > 240) return res.status(429).set("Retry-After", "60").json({ message: "Too many requests. Limit is 240 a minute." });
  lastUsed = iso();
  res.setHeader("Cache-Control", "no-store");
  next();
}

const CARRIERS = ["USPS", "UPS", "FedEx", "DHL"];
const int = (v: unknown, d: number, max: number) => Math.min(max, Math.max(1, Math.floor(Number(v)) || d));
const validHook = (raw: string) => {
  try {
    const u = new URL(raw);
    return u.protocol === "https:" && !u.username && u.hostname.includes(".") && !/^[\d.]+$|^\[|\.(local|internal)$/i.test(u.hostname);
  } catch { return false; }
};

export function emberRoutes(app: Express, admin: (q: Request, r: Response, n: NextFunction) => void, stripe: StripeGet | null) {
  setInterval(() => void flush(), 30_000).unref();
  if (stripe) { setTimeout(() => void checkRefunds(stripe), 15_000).unref(); setInterval(() => void checkRefunds(stripe), 5 * 60_000).unref(); }

  // ----- Ember's API -----
  const A = "/api/ember/v1";
  app.use("/api/ember", ember);
  app.get(`${A}/me`, (_q, r) => r.json({ name: "Ember", email: CARE_EMAIL, can: ["read orders", "read customers", "read products", "read events", "read messages", "mark placed", "mark shipped", "mark delivered", "add order notes", "open or close messages", "edit Off-Duty drafts and photos", "confirm Off-Duty details", "pause Off-Duty items"], owner_only: ["cancellations", "refunds", "pricing", "settings", "publishing reviews", "publishing Off-Duty items"] }));
  app.get(`${A}/orders`, (q, r) => {
    const where: string[] = [], args: any = {};
    if (q.query.status) { where.push("status=@status"); args.status = String(q.query.status); }
    if (q.query.email) { where.push("LOWER(email)=@email"); args.email = String(q.query.email).toLowerCase(); }
    if (q.query.updated_since) {
      const d = new Date(String(q.query.updated_since)); if (isNaN(+d)) return r.status(400).json({ message: "updated_since must be an ISO date" });
      where.push("updated_at>=@since"); args.since = d.toISOString();
    }
    if (q.query.before_id) { where.push("id<@before"); args.before = Number(q.query.before_id) || 0; }
    const limit = int(q.query.limit, 50, 100);
    const rows = sqlite.prepare(`SELECT * FROM orders ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY id DESC LIMIT ${limit + 1}`).all(args) as any[];
    const page = rows.slice(0, limit);
    r.json({ orders: page.map(parseOrder).map(emberOrder), next_before_id: rows.length > limit ? page[page.length - 1].id : null });
  });
  const find = (q: Request, r: Response) => { const o = getOrderByNumber(String(q.params.number).toUpperCase()); if (!o) r.status(404).json({ message: "Order not found" }); return o; };
  const detail = (o: any) => ({ order: { ...emberOrder(o), supplier_order: supplierView(o), ...(hasTap(o) && open(o) ? { ...(o.items.some(isTap) || !o.items.some(isPrint) ? { tapstitch_orders: tapViews(o) } : {}), ...(o.items.some(isPrint) ? { print_orders: printViews(o) } : {}), checks_done: o.log.some((l: any) => /^Pre-check/.test(l.msg)), warnings: o.issues } : {}), activity: o.log.filter((l: any) => /^(Ember note|Placed with supplier)/.test(l.msg) || !/RMF|Pre-check|cost| from IP /i.test(l.msg)) } });
  app.get(`${A}/orders/:number`, (q, r) => { const o = find(q, r); if (o) r.json(detail(o)); });
  /** Ember has bought this order from the supplier. Safe to repeat; a missing supplier order number can be added by repeating. */
  app.post(`${A}/orders/:number/placed`, (q, r) => {
    const o = find(q, r); if (!o) return;
    const num = String(q.body?.supplier_order_id ?? "").replace(/^#/, "").trim(), note = String(q.body?.note ?? "").trim().slice(0, 1000);
    const bad = num && !/^[A-Za-z0-9][A-Za-z0-9 _-]{0,59}$/.test(num);
    if (hasTap(o) && !bad) {
      const p = q.body?.supplier ? pickPart(o, q.body) : "supplier is required"; if (typeof p === "string") return r.status(400).json({ message: p });
      const x = placePart(o, p.key, "Ember", num, note); if (x.error) return r.status(409).json({ message: x.error });
      return r.json({ ...detail(x.order), ...(x.unchanged ? { unchanged: true } : {}) });
    }
    if (!hasTap(o) && String(q.body?.supplier ?? "").trim().toUpperCase() !== "RMF") return r.status(400).json({ message: "supplier must be RMF" });
    if (num && !/^[A-Za-z0-9][A-Za-z0-9 _-]{0,59}$/.test(num)) return r.status(400).json({ message: "supplier_order_id can use letters, numbers, spaces and dashes, up to 60 characters" });
    if (o.status === "paid") return r.json(detail(placeOrder(o, "Ember", num, note)));
    if (!["placed", "shipped", "delivered"].includes(o.status)) return r.status(409).json({ message: `Only a paid order can be marked placed. This one is ${o.status}.` });
    if (num && o.rmf_order && num !== o.rmf_order) return r.status(409).json({ message: `Already placed as supplier order ${o.rmf_order}. Check with Dejuin: this may be a duplicate purchase.` });
    if (num && !o.rmf_order) return r.json(detail(updateOrder(o.id, { rmf_order: num }, `Placed with supplier: order number #${num} added by Ember`)));
    r.json({ ...detail(o), unchanged: true });
  });
  app.post(`${A}/orders/:number/ship`, async (q, r) => {
    let o = find(q, r); if (!o) return;
    const tracking = String(q.body?.tracking || "").trim().toUpperCase(), carrier = CARRIERS.find((c) => c.toLowerCase() === String(q.body?.carrier || "").trim().toLowerCase());
    if (!/^[A-Z0-9][A-Z0-9 -]{6,38}[A-Z0-9]$/.test(tracking)) return r.status(400).json({ message: "A valid tracking number is required" });
    if (!carrier) return r.status(400).json({ message: `carrier must be one of ${CARRIERS.join(", ")}` });
    if (hasTap(o)) {
      const p = pickPart(o, q.body); if (typeof p === "string") return r.status(400).json({ message: p });
      const x = await shipPart(o, p.key, "Ember", tracking, carrier); if (x.error) return r.status(409).json({ message: x.error });
      return r.json({ ...detail(x.order), ...(x.unchanged ? { unchanged: true } : {}) });
    }
    if (o.status === "shipped" && o.tracking === tracking && o.carrier === carrier) return r.json({ ...detail(o), unchanged: true }); // safe to retry
    if (o.status !== "placed" && o.status !== "shipped") return r.status(409).json({ message: `Only an order that has been placed can be shipped. This one is ${o.status}.` });
    o = updateOrder(o.id, { status: "shipped", tracking, carrier }, `Shipped: ${carrier} ${tracking} (by Ember)`);
    emitOrder("order.shipped", o, `${o.number}|${carrier}|${tracking}`);
    await notify("customer_shipped", o);
    r.json(detail(getOrder(o.id)));
  });
  app.post(`${A}/orders/:number/deliver`, (q, r) => {
    let o = find(q, r); if (!o) return;
    if (hasTap(o)) {
      const p = pickPart(o, q.body); if (typeof p === "string") return r.status(400).json({ message: p });
      const x = deliverPart(o, p.key, "Ember"); if (x.error) return r.status(409).json({ message: x.error });
      return r.json({ ...detail(x.order), ...(x.unchanged ? { unchanged: true } : {}) });
    }
    if (o.status !== "delivered") {
      if (o.status !== "shipped") return r.status(409).json({ message: `Only a shipped order can be marked delivered. This one is ${o.status}.` });
      o = updateOrder(o.id, { status: "delivered" }, "Marked delivered (by Ember)");
    }
    r.json(detail(o));
  });
  app.post(`${A}/orders/:number/note`, (q, r) => {
    const o = find(q, r); if (!o) return;
    const note = String(q.body?.note || "").trim().slice(0, 1000);
    if (!note) return r.status(400).json({ message: "note is required" });
    addLog(o.id, `Ember note: ${note}`);
    r.json({ ok: true });
  });
  app.get(`${A}/customers`, (_q, r) => {
    const by = new Map<string, any>();
    for (const o of sqlite.prepare("SELECT * FROM orders WHERE status NOT IN ('pending_payment','cancelled') ORDER BY id DESC LIMIT 5000").all() as any[]) {
      const k = o.email.toLowerCase(), c = by.get(k) || { email: k, name: o.name, phone: o.phone || null, city: o.city, state: o.state, orders: 0, total_spent: 0, last_order: o.number, last_order_at: o.created_at };
      c.orders++; c.total_spent = Math.round((c.total_spent + o.total) * 100) / 100; by.set(k, c);
    }
    r.json({ customers: [...by.values()] });
  });
  const product = (id: number, full = false) => {
    const p = productData(id); if (!p) return null;
    const pick = (n: string) => p.choices.find((c: any) => c.name === n)?.values.map((v: any) => (v.addPrice ? { name: v.v, extra: v.addPrice } : { name: v.v })) || [];
    return { id: p.id, title: p.title, url: SITE_ORIGIN + productPath(p), category: p.category, fabric: p.fabric, audience: p.audience, price: p.price, in_stock: p.available, colors: pick("Color"), sizes: pick("Size"), variants: p.variants.map((v: any) => ({ id: v.id, title: v.title, price: v.price, in_stock: !!v.available })), ...(full ? { description: p.body, images: p.images, details: p.details } : {}) };
  };
  app.get(`${A}/products`, (q, r) => {
    const limit = int(q.query.limit, 50, 100), after = Number(q.query.after_id) || 0, s = String(q.query.q || "").slice(0, 100);
    const ids = (sqlite.prepare(`SELECT id FROM products WHERE id>? ${s ? "AND title LIKE ?" : ""} ${q.query.in_stock === "1" ? "AND available=1" : ""} ORDER BY id LIMIT ${limit + 1}`).all(...(s ? [after, `%${s}%`] : [after])) as any[]).map((x) => x.id);
    r.json({ products: ids.slice(0, limit).map((id) => product(id)), next_after_id: ids.length > limit ? ids[limit - 1] : null, stock_checked_at: load<any>("last_sync", null)?.at || null });
  });
  app.get(`${A}/products/:id`, (q, r) => { const p = product(Number(q.params.id), true); p ? r.json({ product: p }) : r.status(404).json({ message: "Product not found" }); });
  app.get(`${A}/messages`, (q, r) => { const s = String(q.query.status || ""); r.json({ messages: listTickets().filter((t) => !s || t.status === s) }); });
  app.post(`${A}/messages/:id`, (q, r) => {
    const status = q.body?.status;
    if (status !== "open" && status !== "closed") return r.status(400).json({ message: "status must be open or closed" });
    if (!listTickets().some((t) => t.id === q.params.id)) return r.status(404).json({ message: "Message not found" });
    setTicketStatus(String(q.params.id), status); r.json({ ok: true });
  });
  /** Pull version of the webhook: everything recorded after the last event Ember has handled. */
  app.get(`${A}/events`, (q, r) => {
    const list = events(), after = String(q.query.after || ""), i = after ? list.findIndex((e) => e.id === after) : -1;
    const page = list.slice(i + 1, i + 1 + int(q.query.limit, 100, 100));
    r.json({ events: page.map((e) => JSON.parse(e.body)), next_after: page.length ? page[page.length - 1].id : after || null, reset: !!after && i < 0 });
  });

  // ----- Owner's controls -----
  const view = () => {
    const h = hook(), k = keyOf(), list = events();
    return {
      inbox: CARE_EMAIL, key: k && { hint: k.hint, at: k.at, lastUsed: lastUsed || null }, webhook: { url: h.url, on: h.on, secret: !!h.secret }, logoCopy: getSetting("logo_copy", "") === "1",
      refunds: stripe ? refundStatus : { at: "", error: "Card payments are not connected" },
      counts: { pending: list.filter((e) => e.state === "pending").length, failed: list.filter((e) => e.state === "failed").length },
      events: list.slice(-8).reverse().map(({ body, ...e }) => ({ ...e, ref: JSON.parse(body).data?.order?.number || JSON.parse(body).data?.message?.id || "" })),
    };
  };
  app.get("/api/admin/ember", admin, (_q, r) => { r.json(view()); });
  app.post("/api/admin/ember", admin, async (q, r) => {
    const { action, url } = q.body || {};
    r.setHeader("Cache-Control", "no-store");
    if (action === "new_key") {
      const key = "vxe_" + crypto.randomBytes(32).toString("base64url");
      setSetting("ember_key", JSON.stringify({ hash: sha(key), hint: key.slice(-4), at: iso() })); lastUsed = "";
      return r.json({ ...view(), shown: { label: "Access key", value: key } });
    }
    if (action === "revoke_key") { setSetting("ember_key", "null"); lastUsed = ""; }
    else if (action === "new_secret") {
      const secret = "whsec_" + crypto.randomBytes(32).toString("base64url");
      setSetting("ember_webhook", JSON.stringify({ ...hook(), secret }));
      return r.json({ ...view(), shown: { label: "Webhook signing secret", value: secret } });
    }
    else if (action === "webhook") {
      const u = String(url || "").trim();
      if (u && !validHook(u)) return r.status(400).json({ message: "Use a public https:// address" });
      if (u && !hook().secret) return r.status(400).json({ message: "Create the signing secret first" });
      setSetting("ember_webhook", JSON.stringify({ ...hook(), url: u, on: !!u }));
      if (u) void flush();
    }
    else if (action === "test") {
      const h = hook(); if (!hookReady(h)) return r.status(400).json({ message: "Save a webhook address first" });
      const id = "evt_test_" + crypto.randomBytes(6).toString("hex");
      try { await send(h, { id, type: "ping", body: JSON.stringify({ id, type: "ping", created_at: iso(), data: {} }) }); }
      catch (e: any) { return r.status(502).json({ message: `Ember's endpoint: ${e.message}` }); }
    }
    else if (action === "retry") { saveEvents(events().map((e) => (e.state === "failed" ? { ...e, state: "pending", tries: 0, next: 0 } : e))); void flush(); }
    else return r.status(400).json({ message: "Unknown action" });
    r.json(view());
  });
}
