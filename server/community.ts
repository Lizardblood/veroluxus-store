/** Contact form, verified-buyer reviews and the email list. Nothing here is ever seeded with sample people. */
import type { Express, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { getSetting, setSetting } from "./db";
import { bumpCatalog } from "./catalog";
import { getOrderByNumber, sendEmail, cleanEmails, careBcc } from "./orders";
import { handOff } from "./support";

const load = <T,>(k: string): T[] => { try { return JSON.parse(getSetting(k, "[]")); } catch { return []; } };
type Review = { id: string; at: string; order: string; productId: number; product: string; name: string; rating: number; text: string; state: "pending" | "published" | "hidden" };
type Sub = { email: string; at: string };
const reviews = () => load<Review>("reviews");
const pub = (r: Review) => ({ id: r.id, at: r.at.slice(0, 10), product: r.product, productId: r.productId, name: r.name, rating: r.rating, text: r.text });
export const productReviews = (id: number) => reviews().filter((r) => r.state === "published" && r.productId === id).map(pub);
export const latestReviews = () => reviews().filter((r) => r.state === "published" && r.text).slice(0, 3).map(pub);
export const reviewedProducts = (order: string) => reviews().filter((r) => r.order === order).map((r) => r.productId);

function limiter(max: number, ms: number) {
  const hits = new Map<string, { n: number; t: number }>();
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = String(req.headers["x-forwarded-for"] || req.ip || "").split(",")[0].trim(), now = Date.now();
    if (hits.size > 5000) hits.clear();
    const h = hits.get(ip);
    if (!h || now - h.t > ms) hits.set(ip, { n: 1, t: now });
    else if (++h.n > max) return res.status(429).json({ message: "Too many tries. Please wait a few minutes." });
    next();
  };
}
const line = (max: number) => z.string().trim().max(max).transform((s) => s.replace(/[\r\n]+/g, " "));

export function communityRoutes(app: Express, admin: (q: Request, r: Response, n: NextFunction) => void) {
  app.post("/api/contact", limiter(5, 15 * 60_000), async (req, res) => {
    const p = z.object({ name: line(80), email: z.string().trim().email().max(200), order: line(20).optional(), topic: line(60).optional(), message: z.string().trim().min(5).max(4000), website: z.string().optional() }).safeParse(req.body);
    if (!p.success) return res.status(400).json({ message: "Please add your email and a short message." });
    if (p.data.website) return res.json({ ok: true }); // hidden field only bots fill in
    const r = await handOff({ ...p.data, order: p.data.order?.toUpperCase() || undefined, topic: p.data.topic || "Contact form" }, "Sent from the contact page.");
    if (!r.ok) return res.status(400).json({ message: r.note });
    res.json({ ok: true, ticket: r.ticket });
  });

  app.post("/api/subscribe", limiter(6, 15 * 60_000), (req, res) => {
    const p = z.object({ email: z.string().trim().email().max(200), website: z.string().optional() }).safeParse(req.body);
    if (!p.success) return res.status(400).json({ message: "Please enter a valid email address." });
    const list = load<Sub>("subscribers"), email = p.data.email.toLowerCase();
    if (!p.data.website && !list.some((s) => s.email === email)) setSetting("subscribers", JSON.stringify([{ email, at: new Date().toISOString() }, ...list]));
    res.json({ ok: true });
  });

  app.post("/api/reviews", limiter(20, 15 * 60_000), (req, res) => {
    const p = z.object({ number: z.string().max(20), email: z.string().max(200), productId: z.number(), rating: z.number().int().min(1).max(5), text: z.string().trim().max(1500).default("") }).safeParse(req.body);
    if (!p.success) return res.status(400).json({ message: "Please choose a star rating." });
    const { number, email, productId, rating, text } = p.data;
    const o = getOrderByNumber(number.toUpperCase());
    if (!o || o.email.toLowerCase() !== email.trim().toLowerCase()) return res.status(404).json({ message: "We couldn't find that order." });
    const l = o.items.find((i: any) => i.productId === productId);
    if (o.status !== "delivered" || o.payment_mode === "test" && process.env.STRIPE_SECRET_KEY || !l) return res.status(409).json({ message: "Reviews open once your order is delivered." });
    if (reviews().some((r) => r.order === o.number && r.productId === productId)) return res.status(409).json({ message: "You've already reviewed this item. Thank you." });
    setSetting("reviews", JSON.stringify([{ id: "R" + Date.now().toString(36).toUpperCase(), at: new Date().toISOString(), order: o.number, productId, product: l.title, name: o.name.trim().split(/\s+/)[0], rating, text, state: "pending" } satisfies Review, ...reviews()]));
    const owners = cleanEmails(process.env.OWNER_EMAIL);
    if (owners.length) void sendEmail({ to: owners.join(","), bcc: careBcc(owners), subject: `New ${rating}-star review: ${l.title}`, text: `${text || "(no comment)"}\n\nOrder ${o.number}\n\nPublish it from your owner dashboard.` });
    res.json({ ok: true });
  });

  const view = () => ({ reviews: reviews().slice(0, 200), subscribers: load<Sub>("subscribers") });
  app.get("/api/admin/community", admin, (_q, r) => { r.json(view()); });
  app.post("/api/admin/community", admin, (q, r) => {
    const { review, state, unsubscribe } = q.body || {};
    if (review && ["published", "hidden"].includes(state)) { setSetting("reviews", JSON.stringify(reviews().map((x) => (x.id === review ? { ...x, state } : x)))); bumpCatalog(); }
    if (unsubscribe) setSetting("subscribers", JSON.stringify(load<Sub>("subscribers").filter((s) => s.email !== String(unsubscribe).trim().toLowerCase())));
    r.json(view());
  });
  app.post("/api/admin/logo-copy", admin, (q, r) => { setSetting("logo_copy", q.body?.on === true ? "1" : ""); bumpCatalog(); r.json({ on: q.body?.on === true }); });
}
