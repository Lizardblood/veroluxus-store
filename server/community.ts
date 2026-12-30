/** Contact form, verified-buyer reviews and the email list. Nothing here is ever seeded with sample people. */
import type { Express, Request, Response, NextFunction } from "express";
import express from "express";
import crypto from "crypto";
import sharp from "sharp";
import { z } from "zod";
import { saveImage, loadImage } from "./persist";
import { productData } from "./storefront";
import { showTitle } from "@shared/seo";
import { getSetting, setSetting } from "./db";
import { bumpCatalog } from "./catalog";
import { getOrderByNumber, sendEmail, cleanEmails, careBcc } from "./orders";
import { handOff } from "./support";

const load = <T,>(k: string): T[] => { try { return JSON.parse(getSetting(k, "[]")); } catch { return []; } };
type Review = { id: string; at: string; order: string; productId: number; product: string; name: string; rating: number; text: string; state: "pending" | "published" | "hidden"; verified?: boolean; media?: Media[] };
/** Photos and videos customers sent in. Kept beside the Off-Duty photos in the database. */
type Media = { id: string; kind: "image" | "video"; type: string };
const VIDEO: Record<string, string> = { "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" };
/** Reviews left through an order page are verified by that order; ones the owner adds are verified only when their order number checks out. */
const isVerified = (r: Review) => r.verified ?? !!r.order;
const mediaUrl = (m: Media) => (m.kind === "image" ? `/media/${m.id}.jpg` : `/review-video/${m.id}.${VIDEO[m.type]}`);
type Sub = { email: string; at: string; tags?: string[] };
/** Adds someone to the email list, or adds a tag to someone already on it. */
export function addSubscriber(raw: string, tag: string) {
  const email = raw.trim().toLowerCase(), list = load<Sub>("subscribers"), have = list.find((s) => s.email === email);
  if (have?.tags?.includes(tag)) return;
  setSetting("subscribers", JSON.stringify(have ? list.map((s) => (s === have ? { ...s, tags: [...(s.tags || []), tag] } : s)) : [{ email, at: new Date().toISOString(), tags: [tag] }, ...list]));
}
const reviews = () => load<Review>("reviews");
const pub = (r: Review) => ({ id: r.id, at: r.at.slice(0, 10), product: r.product, productId: r.productId, name: r.name, rating: r.rating, text: r.text, verified: isVerified(r), media: (r.media || []).map((m) => ({ kind: m.kind, url: mediaUrl(m) })) });
export const productReviews = (id: number) => reviews().filter((r) => r.state === "published" && r.productId === id).map(pub);
export const latestReviews = () => reviews().filter((r) => r.state === "published" && r.text).slice(0, 3).map(pub);
export const reviewedProducts = (order: string) => reviews().filter((r) => r.order === order).map((r) => r.productId);

export function limiter(max: number, ms: number) {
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
    setSetting("reviews", JSON.stringify([{ id: "R" + Date.now().toString(36).toUpperCase(), at: new Date().toISOString(), order: o.number, productId, product: showTitle(l.title), name: o.name.trim().split(/\s+/)[0], rating, text, state: "pending" } satisfies Review, ...reviews()]));
    const owners = cleanEmails(process.env.OWNER_EMAIL);
    if (owners.length) void sendEmail({ to: owners.join(","), bcc: careBcc(owners), subject: `New ${rating}-star review: ${showTitle(l.title)}`, text: `${text || "(no comment)"}\n\nOrder ${o.number}\n\nPublish it from your owner dashboard.` });
    res.json({ ok: true });
  });

  const view = () => ({ reviews: reviews().slice(0, 200).map((r) => ({ ...r, verified: isVerified(r), media: (r.media || []).map((m) => ({ ...m, url: mediaUrl(m) })) })), subscribers: load<Sub>("subscribers") });
  app.get("/api/admin/community", admin, (_q, r) => { r.json(view()); });
  app.post("/api/admin/community", admin, (q, r) => {
    const { review, state, unsubscribe } = q.body || {};
    if (review && ["published", "hidden"].includes(state)) { setSetting("reviews", JSON.stringify(reviews().map((x) => (x.id === review ? { ...x, state } : x)))); bumpCatalog(); }
    if (unsubscribe) setSetting("subscribers", JSON.stringify(load<Sub>("subscribers").filter((s) => s.email !== String(unsubscribe).trim().toLowerCase())));
    r.json(view());
  });
  // Reviews customers sent the store directly, as quotes, photos or short videos. They start as pending like any other.
  const file = express.raw({ type: ["image/*", "video/*"], limit: "60mb" });
  app.post("/api/admin/review-media", admin, file, async (q, r) => {
    const type = String(q.headers["content-type"] || "").split(";")[0].toLowerCase(), id = crypto.randomBytes(12).toString("hex");
    if (!Buffer.isBuffer(q.body) || !q.body.length) return r.status(415).json({ message: "Choose a photo or a video." });
    try {
      if (type.startsWith("image/")) {
        const jpg = await sharp(q.body, { limitInputPixels: 80_000_000 }).rotate().resize(2400, 2400, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).toColorspace("srgb").jpeg({ quality: 90 }).toBuffer().catch(() => null);
        if (!jpg) return r.status(422).json({ message: "That photo couldn't be read. Use JPEG, PNG or WebP." });
        await saveImage(id, jpg); return r.json({ id, kind: "image", type: "image/jpeg" });
      }
      const box = q.body.subarray(4, 8).toString("latin1"), webm = q.body.readUInt32BE(0) === 0x1a45dfa3;
      if (!VIDEO[type] || !(type === "video/webm" ? webm : box === "ftyp" || box === "moov" || box === "wide" || box === "mdat")) return r.status(415).json({ message: "Use an MP4, MOV or WebM video." });
      await saveImage(id, q.body); r.json({ id, kind: "video", type });
    } catch (e: any) { console.error("[reviews] media not saved:", e.message); r.status(502).json({ message: "The file couldn't be saved. Try again." }); }
  });
  app.post("/api/admin/reviews", admin, (q, r) => {
    const p = z.object({ productId: z.number(), name: line(60).refine((s) => s.length > 0), rating: z.number().int().min(1).max(5), text: z.string().trim().max(1500).default(""), order: line(20).default(""), real: z.literal(true),
      media: z.array(z.object({ id: z.string().regex(/^[0-9a-f]{24}$/), kind: z.enum(["image", "video"]), type: z.string().max(40) })).max(4).default([]) }).safeParse(q.body);
    if (!p.success) return r.status(400).json({ message: "Pick the product, the customer's name and star rating, and confirm it's a real customer's review." });
    const { real: _, ...d } = p.data, item = productData(d.productId);
    if (!item) return r.status(404).json({ message: "Product not found." });
    if (!d.text && !d.media.length) return r.status(400).json({ message: "Add the customer's words, a photo or a video." });
    const o = d.order ? getOrderByNumber(d.order.toUpperCase()) : null;
    if (d.order && (!o || ["pending_payment", "cancelled"].includes(o.status) || !o.items.some((i: any) => i.productId === d.productId))) return r.status(400).json({ message: "That order number doesn't include this product. Leave it blank to add the review without the verified badge." });
    setSetting("reviews", JSON.stringify([{ ...d, id: "R" + Date.now().toString(36).toUpperCase(), at: new Date().toISOString(), order: o?.number || "", product: showTitle(item.title), verified: !!o, state: "pending" } satisfies Review, ...reviews()]));
    r.json(view());
  });
  app.get("/review-video/:file", async (q, r) => {
    const m = /^([0-9a-f]{24})\.(mp4|webm|mov)$/.exec(String(q.params.file)); const b = m && await loadImage(m[1]).catch(() => null);
    if (!m || !b) return r.status(404).type("text").send("Not found");
    const type = m[2] === "webm" ? "video/webm" : "video/mp4", range = /^bytes=(\d*)-(\d*)$/.exec(String(q.headers.range || ""));
    r.set({ "Content-Type": type, "Accept-Ranges": "bytes", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" });
    if (!range || (!range[1] && !range[2])) return r.send(b);
    const from = range[1] ? +range[1] : Math.max(0, b.length - +range[2]), to = Math.min(b.length - 1, range[1] && range[2] ? +range[2] : b.length - 1);
    if (from > to) return r.status(416).set("Content-Range", `bytes */${b.length}`).end();
    r.status(206).set({ "Content-Range": `bytes ${from}-${to}/${b.length}`, "Content-Length": String(to - from + 1) }).end(b.subarray(from, to + 1));
  });
  app.post("/api/admin/logo-copy", admin, (q, r) => { setSetting("logo_copy", q.body?.on === true ? "1" : ""); bumpCatalog(); r.json({ on: q.body?.on === true }); });
}
