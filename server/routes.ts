import type { Express, Request, Response, NextFunction } from "express";
import type { Server } from "node:http";
import { z } from "zod";
import { sqlite, getSetting, setSetting } from "./db";
import { syncCatalog, startSyncSchedule, pricing, repriceAll } from "./catalog";
import { chat, listTickets, setTicketStatus, aiEnabled } from "./support";
import { pixelId, capiReady, capiPurchase } from "./meta";
import { priceCart, createOrder, getOrder, getOrderByNumber, updateOrder, onPaid, notify, sendEmail, cleanEmail, parseOrder, STORE_NAME, addLog, emailRmfDropship, POLICY_VERSION } from "./orders";

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "change-me";
const STRIPE_KEY = process.env.STRIPE_SECRET_KEY || "";
const SITE_URL = process.env.SITE_URL || "";

function card(p: any) {
  return {
    id: p.id, handle: p.handle, title: p.title, category: p.category, audience: p.audience, fabric: p.fabric,
    image: JSON.parse(p.images)[0], image2: JSON.parse(p.images)[1] || null, price: p.min_price,
    available: !!p.available, trending: p.rmf_rank != null && p.rmf_rank <= 24, isNew: !!p.is_new,
  };
}

// Trending = RMF best-seller rank + our own paid sales in the last 30 days (weighted heavier) + new-arrival boost
function trendingIds(limit: number) {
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

function admin(req: Request, res: Response, next: NextFunction) {
  if (req.headers["x-admin-key"] !== ADMIN_PASSWORD) return res.status(401).json({ message: "Unauthorized" });
  next();
}

const checkoutSchema = z.object({
  email: z.string().email(), name: z.string().min(2), phone: z.string().optional(),
  address1: z.string().min(3), address2: z.string().optional(), city: z.string().min(2),
  state: z.string().length(2), zip: z.string().regex(/^\d{5}(-\d{4})?$/),
  items: z.array(z.object({ productId: z.number(), variantId: z.number(), qty: z.number(), attrs: z.record(z.string(), z.string()).optional() })).min(1),
  acceptTerms: z.literal(true),
  fbp: z.string().max(200).optional(), fbc: z.string().max(300).optional(), adsOptOut: z.boolean().optional(),
});

/** After payment: server-side Purchase to Meta (deduped with the browser pixel by order number). */
async function paidWithCapi(orderId: number, s: any) {
  const o = await onPaid(orderId);
  const m = s?.metadata || {};
  if (m.ads_optout === "1") { addLog(o.id, "Customer opted out of targeted ads: Purchase not sent to Meta"); return o; }
  const r = await capiPurchase(o, { ip: m.ip, ua: m.ua, fbp: m.fbp, fbc: m.fbc });
  if (!r.skipped) addLog(o.id, r.ok ? "Meta Conversions API: Purchase sent" : `Meta Conversions API failed: ${r.error}`);
  return o;
}

async function stripe(path: string, params?: Record<string, string>) {
  const r = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: params ? "POST" : "GET",
    headers: { Authorization: `Bearer ${STRIPE_KEY}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: params ? new URLSearchParams(params).toString() : undefined,
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error?.message || "Stripe error");
  return j;
}

export async function registerRoutes(httpServer: Server, app: Express): Promise<Server> {
  startSyncSchedule();

  app.get("/api/health", (_q, r) => r.json({ ok: true }));
  app.get("/api/config", (_req, res) => {
    const p = pricing();
    res.json({ storeName: STORE_NAME, livepayments: !!STRIPE_KEY, freeShipOver: p.freeShipOver, shippingFee: p.shippingFee, metaPixelId: pixelId() || null });
  });

  app.get("/api/home", (_req, res) => {
    const ids = trendingIds(12);
    const byId = (id: number) => sqlite.prepare("SELECT * FROM products WHERE id=?").get(id);
    const trending = ids.map(byId).filter(Boolean).map(card);
    const fresh = (sqlite.prepare("SELECT * FROM products WHERE available=1 AND is_new=1 AND img_ok=1 ORDER BY rmf_created DESC LIMIT 8").all() as any[]).map(card);
    const cats = sqlite.prepare("SELECT category, COUNT(*) n, MIN(min_price) from_price, (SELECT images FROM products p2 WHERE p2.category=p.category AND p2.available=1 ORDER BY COALESCE(rmf_rank,999) LIMIT 1) img FROM products p WHERE available=1 GROUP BY category ORDER BY n DESC").all() as any[];
    const total = (sqlite.prepare("SELECT COUNT(*) c FROM products WHERE available=1").get() as any).c;
    res.json({ trending, fresh, total, categories: cats.map((c) => ({ name: c.category, count: c.n, from: c.from_price, image: c.img ? JSON.parse(c.img)[0] : null })) });
  });

  app.get("/api/products", (req, res) => {
    const { q, category, audience, fabric, sort = "trending", page = "1" } = req.query as Record<string, string>;
    const where = ["available=1"]; const args: any = {};
    if (q) { where.push("(title LIKE @q OR product_type LIKE @q)"); args.q = `%${q}%`; }
    if (category) { where.push("category=@category"); args.category = category; }
    if (audience) { where.push("audience=@audience"); args.audience = audience; }
    if (fabric) { where.push("fabric=@fabric"); args.fabric = fabric; }
    const order = sort === "price_asc" ? "min_price ASC" : sort === "price_desc" ? "min_price DESC" : sort === "new" ? "rmf_created DESC" : "img_ok DESC, COALESCE(rmf_rank, 999) ASC, is_new DESC, rmf_created DESC";
    const w = where.join(" AND ");
    const per = 24, pg = Math.max(1, Number(page));
    const total = (sqlite.prepare(`SELECT COUNT(*) c FROM products WHERE ${w}`).get(args) as any).c;
    const rows = sqlite.prepare(`SELECT * FROM products WHERE ${w} ORDER BY ${order} LIMIT ${per} OFFSET ${(pg - 1) * per}`).all(args) as any[];
    const facets = (col: string) => (sqlite.prepare(`SELECT ${col} v, COUNT(*) n FROM products WHERE available=1 GROUP BY ${col} ORDER BY n DESC`).all() as any[]);
    res.json({ items: rows.map(card), total, page: pg, pages: Math.ceil(total / per), facets: { category: facets("category"), audience: facets("audience"), fabric: facets("fabric") } });
  });

  app.get("/api/products/:id", (req, res) => {
    const p = sqlite.prepare("SELECT * FROM products WHERE id=?").get(Number(req.params.id)) as any;
    if (!p) return res.status(404).json({ message: "Not found" });
    const variants = JSON.parse(p.variants).map(({ cost, rawTitle, sku, ...v }: any) => v);
    const related = (sqlite.prepare("SELECT * FROM products WHERE category=? AND id<>? AND available=1 ORDER BY COALESCE(rmf_rank,999) LIMIT 4").all(p.category, p.id) as any[]).map(card);
    const choices = JSON.parse(p.choices || "[]").map((c: any) => ({ name: c.name, values: c.values.map(({ v, hex, addPrice }: any) => ({ v, hex, addPrice })) }));
    const details = p.details ? JSON.parse(p.details) : null;
    res.json({ ...card(p), body: p.body, images: JSON.parse(p.images), options: JSON.parse(p.options), variants, choices, details, related });
  });

  app.post("/api/quote", (req, res) => {
    try { const q = priceCart(req.body.items || []); res.json({ subtotal: q.subtotal, shipping: q.shipping, total: q.total }); }
    catch (e: any) { res.status(400).json({ message: e.message }); }
  });

  app.post("/api/checkout", async (req, res) => {
    const parsed = checkoutSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: req.body?.acceptTerms !== true ? "Please agree to the Terms of Use and Return Policy to continue." : "Please check your shipping details." });
    try {
      const priced = priceCart(parsed.data.items);
      const order = createOrder(parsed.data, priced, STRIPE_KEY ? "stripe" : "test");
      addLog(order.id, `Customer agreed to Terms of Use & Return Policy (${POLICY_VERSION}) from IP ${String(req.headers["x-forwarded-for"] || req.ip || "").split(",")[0].trim()}`);
      if (!STRIPE_KEY) return res.json({ orderId: order.id, number: order.number, mode: "test" });
      const base = SITE_URL || req.headers.origin || "";
      const params: Record<string, string> = {
        mode: "payment", customer_email: order.email, client_reference_id: String(order.id),
        success_url: `${base}/#/order/${order.number}?email=${encodeURIComponent(order.email)}&paid=1`,
        cancel_url: `${base}/#/checkout`, "metadata[order_id]": String(order.id),
        "metadata[ip]": String(req.headers["x-forwarded-for"] || req.ip || "").split(",")[0].trim().slice(0, 100),
        "metadata[ua]": String(req.headers["user-agent"] || "").slice(0, 450),
        ...(parsed.data.adsOptOut || req.headers["sec-gpc"] === "1" ? { "metadata[ads_optout]": "1" } : {}),
        ...(parsed.data.fbp ? { "metadata[fbp]": parsed.data.fbp } : {}), ...(parsed.data.fbc ? { "metadata[fbc]": parsed.data.fbc } : {}),
      };
      priced.lines.forEach((l, i) => {
        params[`line_items[${i}][quantity]`] = String(l.qty);
        params[`line_items[${i}][price_data][currency]`] = "usd";
        params[`line_items[${i}][price_data][unit_amount]`] = String(Math.round(l.price * 100));
        params[`line_items[${i}][price_data][product_data][name]`] = `${l.title} — ${l.variantTitle}`;
        params[`line_items[${i}][price_data][product_data][images][0]`] = l.image;
      });
      if (priced.shipping > 0) {
        const i = priced.lines.length;
        params[`line_items[${i}][quantity]`] = "1";
        params[`line_items[${i}][price_data][currency]`] = "usd";
        params[`line_items[${i}][price_data][unit_amount]`] = String(Math.round(priced.shipping * 100));
        params[`line_items[${i}][price_data][product_data][name]`] = "Shipping";
      }
      const s = await stripe("checkout/sessions", params);
      updateOrder(order.id, { stripe_session: s.id }, "Stripe checkout started");
      res.json({ orderId: order.id, number: order.number, mode: "stripe", url: s.url });
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  // Test-mode payment (only when Stripe isn't configured)
  app.post("/api/orders/:id/test-pay", async (req, res) => {
    if (STRIPE_KEY) return res.status(403).json({ message: "Live payments are on" });
    const o = getOrder(Number(req.params.id));
    if (!o || o.status !== "pending_payment") return res.status(400).json({ message: "Order not payable" });
    const done = await onPaid(o.id);
    res.json({ number: done.number });
  });

  // Stripe webhook (checkout.session.completed) — also verified by re-fetching the session from Stripe
  app.post("/api/stripe/webhook", async (req, res) => {
    try {
      const sessionId = req.body?.data?.object?.id;
      if (req.body?.type !== "checkout.session.completed" || !sessionId) return res.json({ ok: true });
      const s = await stripe(`checkout/sessions/${sessionId}`);
      const o = getOrder(Number(s.client_reference_id));
      if (s.payment_status === "paid" && o && o.status === "pending_payment") await paidWithCapi(o.id, s);
      res.json({ ok: true });
    } catch (e: any) { res.status(400).json({ message: e.message }); }
  });

  // Customer order tracking (order number + email)
  app.get("/api/track/:number", async (req, res) => {
    let o = getOrderByNumber(req.params.number);
    if (!o || o.email.toLowerCase() !== String(req.query.email || "").toLowerCase()) return res.status(404).json({ message: "We couldn't find that order. Check the number and email." });
    // Fallback if a webhook is missed: confirm the Stripe session directly
    if (o.status === "pending_payment" && o.stripe_session && STRIPE_KEY) {
      try { const s = await stripe(`checkout/sessions/${o.stripe_session}`); if (s.payment_status === "paid") o = await paidWithCapi(o.id, s); } catch {}
    }
    res.json({ number: o.number, status: o.status, items: o.items.map(({ cost, handle, baseCost, logo, addons, manualUpcharge, ...l }: any) => l), subtotal: o.subtotal, shipping: o.shipping, total: o.total, tracking: o.tracking, carrier: o.carrier, created_at: o.created_at, name: o.name, city: o.city, state: o.state, mode: o.payment_mode, id: o.id });
  });

  // ---------- Owner admin ----------
  app.post("/api/admin/login", (req, res) => req.body?.key === ADMIN_PASSWORD ? res.json({ ok: true }) : res.status(401).json({ message: "Wrong password" }));

  app.get("/api/admin/overview", admin, (_req, res) => {
    const orders = (sqlite.prepare("SELECT * FROM orders WHERE status <> 'pending_payment' ORDER BY id DESC LIMIT 200").all() as any[]).map(parseOrder);
    const paid = orders.filter((o) => o.status !== "cancelled");
    res.json({
      orders,
      stats: {
        toPlace: orders.filter((o) => o.status === "paid").length,
        inTransit: orders.filter((o) => o.status === "placed").length,
        revenue: paid.reduce((s, o) => s + o.total, 0),
        profit: paid.reduce((s, o) => s + o.total - o.est_cost, 0),
        products: (sqlite.prepare("SELECT COUNT(*) c FROM products WHERE available=1").get() as any).c,
      },
      lastSync: JSON.parse(getSetting("last_sync", "null")),
      lastSyncError: JSON.parse(getSetting("last_sync_error", "null")),
      pricing: pricing(),
      marketing: { metaPixelId: pixelId(), fromEnv: !!process.env.META_PIXEL_ID, capi: capiReady() },
      integrations: { meta: !!pixelId(), stripe: !!STRIPE_KEY, email: !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM), ownerEmail: !!process.env.OWNER_EMAIL },
    });
  });

  // ---------- Customer support chat ----------
  const hits = new Map<string, { n: number; t: number }>();
  app.post("/api/support/chat", async (req, res) => {
    const ip = String(req.headers["x-forwarded-for"] || req.ip || "").split(",")[0].trim();
    const h = hits.get(ip); const now = Date.now();
    if (h && now - h.t < 10 * 60_000) { if (++h.n > 60) return res.status(429).json({ text: "You're sending messages quickly — please wait a moment and try again.", mode: "basic" }); } else hits.set(ip, { n: 1, t: now });
    try { res.json(await chat(Array.isArray(req.body?.messages) ? req.body.messages : [], req.body?.form)); }
    catch (e: any) { console.error("[support]", e.message); res.json({ mode: "basic", text: "Sorry, something went wrong on our side. You can leave your details and our team will reply by email.", ask: "handoff" }); }
  });
  app.get("/api/admin/tickets", admin, (_req, res) => res.json({ tickets: listTickets(), ai: aiEnabled() }));
  app.post("/api/admin/tickets/:id", admin, (req, res) => { setTicketStatus(String(req.params.id), req.body?.status === "open" ? "open" : "closed"); res.json({ ok: true }); });

  app.post("/api/admin/test-email", admin, async (_req, res) => {
    const rawOwner = process.env.OWNER_EMAIL || "";
    const owner = cleanEmail(rawOwner);
    const from = process.env.EMAIL_FROM?.trim() || "";
    const status = { key: !!process.env.RESEND_API_KEY?.trim(), from: from.replace(/^.*<|>$/g, "").replace(/^(.).*@/, "$1***@"), owners: owner ? owner.split(",").map((e) => e.replace(/^(.).*@/, "$1***@")) : [] };
    if (!owner) return res.status(400).json({ ok: false, error: "OWNER_EMAIL missing", status });
    const r = await sendEmail({ to: owner, subject: "Veroluxus order alerts are on", text: "This is a test from your store. New orders, customer confirmations and shipping updates will now send automatically.\n\nOwner dashboard: " + (process.env.SITE_URL || "") + "/#/admin" });
    res.status(r.ok ? 200 : 502).json({ ...r, status });
  });

  app.post("/api/admin/sync", admin, async (_req, res) => {
    try { res.json(await syncCatalog()); } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/admin/marketing", admin, (req, res) => {
    const id = String(req.body?.metaPixelId || "").trim();
    if (id && !/^\d{8,20}$/.test(id)) return res.status(400).json({ message: "A Meta Pixel ID is 15–16 digits (Events Manager > Data sources)." });
    setSetting("meta_pixel_id", id);
    res.json({ metaPixelId: pixelId(), capi: capiReady() });
  });

  app.post("/api/admin/pricing", admin, (req, res) => {
    const s = z.object({ multiplier: z.number().min(1.1).max(6), minMargin: z.number().min(0).max(100), shippingFee: z.number().min(0).max(30), freeShipOver: z.number().min(0).max(500), logoCost: z.number().min(0).max(30).optional() }).safeParse(req.body);
    if (!s.success) return res.status(400).json({ message: "Invalid pricing" });
    if (s.data.logoCost != null) setSetting("logo_cost", String(s.data.logoCost));
    setSetting("markup_multiplier", String(s.data.multiplier)); setSetting("min_margin", String(s.data.minMargin));
    setSetting("shipping_fee", String(s.data.shippingFee)); setSetting("free_ship_over", String(s.data.freeShipOver));
    repriceAll();
    res.json(pricing());
  });

  app.post("/api/admin/orders/:id", admin, async (req, res) => {
    const id = Number(req.params.id);
    const { action, rmfOrder, tracking, carrier } = req.body || {};
    let o = getOrder(id);
    if (!o) return res.status(404).json({ message: "Not found" });
    if (action === "placed") {
      const num = String(rmfOrder || "").replace(/^#/, "").trim();
      if (!num) return res.status(400).json({ message: "Enter the RMF order number so RMF can match the drop-ship email" });
      o = updateOrder(id, { status: "placed", rmf_order: num }, `Placed with RMF (#${num})`);
      await emailRmfDropship(o);
      o = getOrder(id);
    }
    else if (action === "rmf_email") {
      if (!o.rmf_order) return res.status(400).json({ message: "No RMF order number on this order" });
      await emailRmfDropship(o);
      o = getOrder(id);
    }
    else if (action === "shipped") {
      if (!tracking) return res.status(400).json({ message: "Tracking number required" });
      o = updateOrder(id, { status: "shipped", tracking, carrier: carrier || "USPS" }, `Shipped: ${carrier || "USPS"} ${tracking}`);
      await notify("customer_shipped", o);
    }
    else if (action === "delivered") o = updateOrder(id, { status: "delivered" }, "Marked delivered");
    else if (action === "cancel") o = updateOrder(id, { status: "cancelled" }, "Cancelled — refund in Stripe if charged");
    else if (action === "recheck") o = await onPaid(id, false);
    res.json(o);
  });

  return httpServer;
}
