/** Veroluxus Digital & Print: what is on sale, bag pricing, protected files, download links and the free planner.
 *  Sits beside the scrubs store. Nothing here changes how scrubs or Off-Duty items are priced, shipped or bought. */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Express, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { getSetting, setSetting } from "./db";
import { bumpCatalog } from "./catalog";
import { STAGING } from "./staging";
import { addSubscriber, limiter, productReviews } from "./community";
import { addLog, getOrderByNumber, sendEmail, supportReplyTo } from "./orders";
import { isDigital } from "./parts";
import { artUrl, luluReady, printfulReady, printRoutes, retryPrint } from "./print";
import { KITS, kitById, kitBySlug, offerOf, fileInfo, DL_DAYS, DL_LIMIT, DISCLAIMER, type DigitalState } from "@shared/digital";

const SITE = (process.env.SITE_URL || "https://www.veroluxus.com").replace(/\/$/, "");
const load = <T,>(k: string, d: T): T => { try { return JSON.parse(getSetting(k, "")) as T; } catch { return d; } };

// ---------- Protected files: stored encrypted, because the code repository can be read by others ----------
const KEY = (() => { const k = Buffer.from(process.env.DIGITAL_FILE_KEY?.trim() || "", "base64"); return k.length === 32 ? k : null; })();
const DIR = path.resolve("digital-files");
const SAFE = /^[a-z0-9][a-z0-9-]*\.(pdf|txt|docx|xlsx|png)$/;
export function openFile(name: string): Buffer | null {
  if (!KEY || !SAFE.test(name)) return null;
  try {
    const b = fs.readFileSync(path.join(DIR, name + ".enc")), d = crypto.createDecipheriv("aes-256-gcm", KEY, b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]);
  } catch (e: any) { console.error("[digital] file not readable:", name, e.message); return null; }
}
const hasFile = (n: string) => !!KEY && fs.existsSync(path.join(DIR, n + ".enc"));
/** Unguessable link that the server can check without storing anything. */
export const signed = (what: string) => crypto.createHmac("sha256", KEY || "unset").update(what).digest("base64url").slice(0, 32);
export const same = (a: string, b: string) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const TYPES: Record<string, string> = { pdf: "application/pdf", txt: "text/plain; charset=utf-8", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", png: "image/png" };
export function sendFile(res: Response, name: string, as: string) {
  const b = openFile(name);
  if (!b) return res.status(503).type("text").send("This file isn't available right now. Please contact us and we'll send it.");
  res.set({ "Content-Type": TYPES[name.split(".").pop()!], "Content-Disposition": `attachment; filename="${as}"`, "Content-Length": String(b.length), "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex", "X-Content-Type-Options": "nosniff" });
  return res.send(b);
}

// ---------- What is on sale ----------
/** Owner switches. The live store starts with everything off; the preview copy starts with everything on so it can be tested. */
type Switches = { live?: boolean; on?: Record<string, boolean> };
const switches = () => load<Switches>("digital_switches", {});
/** Printed items stay off until the owner turns each one on, after the printer accounts are connected and the proof is approved. */
export const PRINT_KEYS = ["p1", "p4", "p2", "p3", "p3set", "b1"];
export function digitalState(): DigitalState {
  const s = switches(), on: Record<string, boolean> = {}, live = s.live ?? (STAGING || process.env.DIGITAL_LIVE === "1");
  for (const k of KITS) for (const o of k.offers) on[o.key] = live && (o.kind === "digital" ? o.files!.every(hasFile) : s.on?.[o.key] ?? STAGING);
  return { live, on };
}

type Item = { productId: number; variantId: number; qty: number };
const COST: Record<string, number> = { "Lulu:d1": 26.75, "Lulu:cna": 26.75, "Printful:pad": 11.71, ScrubPocket: 8 };
const compCost = (c: { supplier: string; sku: string; qty: number }) => (COST[`${c.supplier}:${c.sku}`] ?? COST[c.supplier]) * c.qty;
/** Prices one Digital & Print line from the shared catalog. `physical` is whether the bag also holds something we ship. */
export function digitalLine(it: Item, physical: boolean) {
  const hit = offerOf(it.productId, it.variantId), st = digitalState();
  if (!hit || !st.on[hit.offer.key]) throw new Error(`${hit?.kit.title || "An item in your bag"} isn't available right now. Please remove it to continue.`);
  const { kit, offer } = hit;
  if (offer.key === "bump" && !physical) throw new Error(`The $${offer.price} kit is an add-on to an order we ship. Please remove it, or add it from its own page.`);
  const qty = Math.max(1, Math.min(offer.max, Math.floor(it.qty) || 1)), comps = offer.comps?.map((c) => ({ ...c }));
  return {
    productId: kit.id, handle: kit.slug, variantId: offer.v, title: kit.title, variantTitle: offer.name, rawVariant: offer.name, attrs: {}, addons: [], image: `${SITE}/dp/${kit.hero}.webp`,
    qty, price: offer.price, cost: comps ? Math.round(comps.reduce((s, c) => s + compCost(c), 0) * 100) / 100 : 0,
    supplier: offer.kind === "digital" ? "Digital" : comps!.length === 1 || comps!.every((c) => c.supplier === comps![0].supplier) ? comps![0].supplier : "Print", origin: "US",
    ...(comps ? { comps, delivery: offer.make, shipEach: offer.ship } : { files: offer.files }),
  };
}
/** Printed items carry the delivery charge stated on their own page. Badge cards share one envelope. */
export function printShipping(lines: any[]) {
  let sum = 0, cards = 0;
  for (const l of lines) if (l.comps) { if (l.supplier === "ScrubPocket") cards = l.shipEach; else sum += l.shipEach * l.qty; }
  if (lines.some((l) => l.supplier === "Print")) cards = 0; // the bundle already paid for the card envelope
  return Math.round((sum + cards) * 100) / 100;
}
/** Our cost for printed items, shipping included. */
export const printCost = (lines: any[]) => lines.reduce((s, l) => s + (l.comps ? l.cost * l.qty : 0), 0) + printShipping(lines);

// ---------- Downloads ----------
type Dl = { t: string; exp: string; used: Record<string, number>; renewed: number };
const dlKey = (n: string) => `dl:${n}`;
const fresh = () => new Date(Date.now() + DL_DAYS * 864e5).toISOString();
const refundedAll = (o: any) => o.log.some((l: any) => { const m = /^Refunded so far: \$([\d.]+)/.exec(l.msg); return m && Number(m[1]) >= o.total; });
const canDownload = (o: any) => !["pending_payment", "cancelled"].includes(o.status) && o.items.some(isDigital) && !refundedAll(o);
function dlOf(o: any): Dl {
  const have = load<Dl | null>(dlKey(o.number), null);
  if (have) return have;
  const d: Dl = { t: crypto.randomBytes(24).toString("base64url"), exp: fresh(), used: {}, renewed: 0 };
  setSetting(dlKey(o.number), JSON.stringify(d));
  return d;
}
const RENEWALS = 3;
export function downloadsOf(o: any) {
  if (!canDownload(o)) return null;
  const d = dlOf(o), open = Date.parse(d.exp) > Date.now();
  return {
    number: o.number, token: d.t, expires: d.exp, open, limit: DL_LIMIT, canRenew: d.renewed < RENEWALS,
    kits: o.items.filter(isDigital).map((l: any) => ({ title: l.title, files: (l.files as string[]).map((f) => ({ file: f, ...fileInfo(f), ext: f.split(".").pop()!.toUpperCase(), left: open ? Math.max(0, DL_LIMIT - (d.used[f] || 0)) : 0 })) })),
  };
}
/** The link that goes in emails. The secret part follows the #, so browsers never send it to ad tools or server logs. */
export const downloadLink = (o: any) => (canDownload(o) ? `${SITE}/downloads#${o.number}.${dlOf(o).t}` : "");
const withToken = (q: Request) => { const o = getOrderByNumber(String(q.params.number).toUpperCase()); return o && canDownload(o) && same(String(q.params.token), dlOf(o).t) ? o : null; };

/** Runs once when an order with Digital & Print items is paid: buyers join the customer list. */
export function digitalPaid(o: any) {
  const digital = o.items.some(isDigital);
  if (digital) { dlOf(o); addLog(o.id, "Downloads ready: links on the order page and in the confirmation email"); }
  addSubscriber(o.email, digital ? "digital-customer" : "print-customer");
}

// ---------- Free planner ----------
const FREE = [{ id: "print", f: "flip-digital.pdf", as: "veroluxus-night-shift-flip-planner.pdf", name: "Printable PDF" }, { id: "fill", f: "flip-fill.pdf", as: "veroluxus-night-shift-flip-planner-fillable.pdf", name: "Fillable PDF" }];
const freeLinks = () => FREE.map((x) => ({ name: x.name, url: `/api/digital/free/${signed("free:" + x.id)}/${x.id}` }));
async function sendPlanner(email: string) {
  return sendEmail({
    to: email, replyTo: supportReplyTo(), subject: "Your Night-Shift Flip Planner",
    text: `Here's your planner, attached twice: one to print, one to type into.\n\nPrint it on Letter paper at Actual size. Start with the row that matches your next change of shift.\n\nIf the attachments don't show, use these links:\n${freeLinks().map((l) => `${l.name}: ${SITE}${l.url}`).join("\n")}\n\nThe planner is one page from our night-shift module, which is part of the First 90 Days kit: ${SITE}/digital/first-90-days-med-surg-shift-kit\n\nYou're on our email list because you asked for this planner. Reply "stop" any time and we'll take you off.\n\n${DISCLAIMER}`,
    attachments: FREE.map((x) => ({ filename: x.as, content: openFile(x.f)!.toString("base64") })),
  });
}

export function digitalRoutes(app: Express, admin: (q: Request, r: Response, n: NextFunction) => void) {
  printRoutes(app);
  app.get("/api/digital/kit/:slug", (q, r) => { const k = kitBySlug(String(q.params.slug)); if (!k || !digitalState().live) return r.status(404).json({ message: "Not found" }); r.json({ reviews: productReviews(k.id) }); });

  app.post("/api/digital/free", limiter(6, 15 * 60_000), async (q, r) => {
    const p = z.object({ email: z.string().trim().email().max(200), website: z.string().optional() }).safeParse(q.body);
    if (!p.success) return r.status(400).json({ message: "Please enter a valid email address." });
    if (!digitalState().live || !FREE.every((x) => hasFile(x.f))) return r.status(503).json({ message: "The planner isn't available right now. Please try again later." });
    if (p.data.website) return r.json({ ok: true, files: [] }); // hidden field only bots fill in
    addSubscriber(p.data.email, "digital-lead");
    const m = await sendPlanner(p.data.email.toLowerCase());
    if (!m.ok) console.error("[digital] planner email not sent:", m.error);
    r.json({ ok: true, emailed: m.ok, files: freeLinks() });
  });
  app.get("/api/digital/free/:sig/:id", limiter(40, 15 * 60_000), (q, r) => {
    const x = FREE.find((f) => f.id === q.params.id);
    if (!x || !same(String(q.params.sig), signed("free:" + x.id))) return r.status(404).type("text").send("Not found");
    sendFile(r, x.f, x.as);
  });

  const lim = limiter(60, 15 * 60_000);
  app.get("/api/downloads/:number/:token", lim, (q, r) => { const o = withToken(q); if (!o) return r.status(404).json({ message: "This download link isn't valid. Open Track order with your order number and email instead." }); r.set("Cache-Control", "no-store").json(downloadsOf(o)); });
  app.post("/api/downloads/:number/:token/renew", lim, (q, r) => {
    const o = withToken(q); if (!o) return r.status(404).json({ message: "This download link isn't valid." });
    const d = dlOf(o); if (d.renewed >= RENEWALS) return r.status(409).json({ message: "You've renewed this order a few times already. Contact us and we'll send your files." });
    setSetting(dlKey(o.number), JSON.stringify({ ...d, exp: fresh(), used: {}, renewed: d.renewed + 1 }));
    addLog(o.id, "Customer renewed their downloads"); r.json(downloadsOf(o));
  });
  app.get("/api/downloads/:number/:token/:file", lim, (q, r) => {
    if (q.method !== "GET") return r.status(405).end(); // a HEAD request must not use up a download
    const o = withToken(q), f = String(q.params.file), line = o?.items.filter(isDigital).find((l: any) => l.files.includes(f));
    if (!o || !line) return r.status(404).type("text").send("This download link isn't valid. Open Track order with your order number and email instead.");
    const d = dlOf(o);
    if (Date.parse(d.exp) < Date.now() || (d.used[f] || 0) >= DL_LIMIT) return r.status(410).type("text").send("This link has reached its limit. Go back to your downloads page and choose Renew.");
    if (!hasFile(f)) return sendFile(r, f, f);
    setSetting(dlKey(o.number), JSON.stringify({ ...d, used: { ...d.used, [f]: (d.used[f] || 0) + 1 } }));
    sendFile(r, f, `veroluxus-${kitById(line.productId)!.slug}-${f.slice(f.indexOf("-") + 1).replace("digital", "printable").replace("fill.", "fillable.")}`);
  });

  // ----- Owner -----
  const view = () => ({ state: digitalState(), saved: switches(), ready: { files: !!KEY && KITS.every((k) => k.offers.every((o) => (o.files || []).every(hasFile))), lulu: luluReady(), printful: printfulReady() }, cards: ["vitals", "labs", "sbar"].map((c) => ({ name: c, url: artUrl(`p3-card-${c}.pdf`) })), proof: ["d1-print", "d1-cover", "cna-print", "cna-cover", "pad-print"].map((c) => ({ name: c, url: artUrl(`${c}.pdf`) })) });
  app.get("/api/admin/digital", admin, (_q, r) => { r.json(view()); });
  app.post("/api/admin/digital", admin, (q, r) => {
    const s = switches(), { live, key, on } = q.body || {};
    if (typeof live === "boolean") s.live = live;
    if (PRINT_KEYS.includes(key) && typeof on === "boolean") s.on = { ...s.on, [key]: on };
    setSetting("digital_switches", JSON.stringify(s)); bumpCatalog(); r.json(view());
  });
  app.post("/api/admin/digital/renew", admin, (q, r) => {
    const o = getOrderByNumber(String(q.body?.number || "").trim().toUpperCase()); if (!o || !canDownload(o)) return r.status(404).json({ message: "No paid order with downloads has that number." });
    setSetting(dlKey(o.number), JSON.stringify({ ...dlOf(o), exp: fresh(), used: {}, renewed: 0 })); addLog(o.id, "Downloads renewed by owner"); r.json({ ok: true, link: downloadLink(o) });
  });
  app.post("/api/admin/digital/print", admin, async (q, r) => { const x = await retryPrint(Number(q.body?.id) || getOrderByNumber(String(q.body?.number || "").trim().toUpperCase())?.id); r.status(x.error ? 409 : 200).json(x.error ? { message: x.error } : x); });
}
