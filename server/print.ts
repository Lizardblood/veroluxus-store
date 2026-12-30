/** Printed kits (Lulu) and report-sheet pads (Printful): sends paid orders, then watches for tracking.
 *  Does nothing until the account keys exist in the server environment. Without them, and for badge cards, items wait in the
 *  order's part list to be bought by hand. A failure here never affects payment, downloads or the rest of the order. */
import crypto from "node:crypto";
import type { Express } from "express";
import { sqlite } from "./db";
import { getOrder, parseOrder, updateOrder, sendEmail, cleanEmails, careBcc } from "./orders";
import { isPrint, partsOf, partLines, type Part } from "./parts";
import { placePart, shipPart, deliverPart } from "./ember";
import { sendFile, signed, same } from "./digital";
import { CARE_EMAIL } from "@shared/seo";

const env = (k: string) => process.env[k]?.trim() || "";
const SITE = (process.env.SITE_URL || "https://www.veroluxus.com").replace(/\/$/, "");
/** LULU_ENV must say "live" before a real, billed print job can be created. */
const lulu = () => ({ id: env("LULU_CLIENT_KEY"), secret: env("LULU_CLIENT_SECRET"), live: env("LULU_ENV") === "live" });
const LULU = () => (lulu().live ? "https://api.lulu.com" : "https://api.sandbox.lulu.com");
export const luluReady = () => (!lulu().id || !lulu().secret ? "off" : lulu().live ? "live" : "sandbox");
export const printfulReady = () => (env("PRINTFUL_API_KEY") ? "live" : "off");
/** 8.5 x 11, full color, premium, coil, 80# coated white, matte cover. */
const LULU_SKU = () => env("LULU_KIT_SKU") || "0850X1100.FC.PRE.CO.080CW444.MXX";
const PRINTFUL_PAD = 19902;
const TITLES: Record<string, string> = { d1: "First 90 Days: Med-Surg Shift Kit", cna: "CNA / Healthcare Aide Shift Kit" };

/** Printers fetch the artwork from here. The link is signed and the files are readable by nobody else. */
export const artUrl = (f: string) => `${SITE}/api/print/art/${signed("art:" + f)}/${f}`;

async function call(url: string, init: RequestInit): Promise<any> {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(25_000) }), t = await r.text();
  let j: any = {}; try { j = JSON.parse(t); } catch {}
  if (!r.ok) throw new Error(`${r.status} ${String(j?.detail || j?.error?.message || j?.message || t).slice(0, 300)}`);
  return j;
}
let tok = { v: "", exp: 0 };
async function luluCall(path: string, body?: unknown) {
  const { id, secret } = lulu();
  if (tok.exp < Date.now()) {
    const j = await call(`${LULU()}/auth/realms/glasstree/protocol/openid-connect/token`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}` }, body: "grant_type=client_credentials" });
    tok = { v: j.access_token, exp: Date.now() + Math.max(60, (j.expires_in || 3600) - 120) * 1000 };
  }
  return call(LULU() + path, { method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${tok.v}`, "Content-Type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
}
const printful = (path: string, body?: unknown) => call(`https://api.printful.com${path}`, { method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${env("PRINTFUL_API_KEY")}`, "Content-Type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });

async function submit(o: any, p: Part): Promise<string> {
  const items = partLines(o, p.key);
  if (p.supplier === "Lulu") {
    const j = await luluCall("/print-jobs/", {
      contact_email: cleanEmails(env("OWNER_EMAIL"))[0] || CARE_EMAIL, external_id: o.number, production_delay: 60, shipping_level: "GROUND",
      line_items: items.map((l, i) => ({ external_id: `${o.number}-${i + 1}`, title: TITLES[l.sku], quantity: l.qty, printable_normalization: { pod_package_id: LULU_SKU(), interior: { source_url: artUrl(`${l.sku}-print.pdf`) }, cover: { source_url: artUrl(`${l.sku}-cover.pdf`) } } })),
      shipping_address: { name: o.name, street1: o.address1, street2: o.address2 || "", city: o.city, state_code: o.state, postcode: o.zip, country_code: "US", email: o.email, ...(o.phone ? { phone_number: o.phone } : {}) },
    });
    return String(j.id);
  }
  const j = await printful("/orders?confirm=1", {
    external_id: o.number, shipping: "STANDARD", recipient: { name: o.name, address1: o.address1, address2: o.address2 || "", city: o.city, state_code: o.state, country_code: "US", zip: o.zip, email: o.email, phone: o.phone || "" },
    items: items.map((l) => ({ variant_id: PRINTFUL_PAD, quantity: l.qty, name: l.title, files: [{ type: "default", url: artUrl("pad-art-printful.png") }] })),
  });
  return String(j.result.id);
}
const auto = (p: Part, o: any) => {
  // Preview orders may only ever reach Lulu's free test system. Printful has none, so preview pads always wait by hand.
  if (p.supplier === "Lulu") return luluReady() !== "off" && (luluReady() === "live") === (o.payment_mode !== "test");
  return p.supplier === "Printful" && printfulReady() !== "off" && o.payment_mode !== "test";
};
const tell = async (o: any, msg: string) => {
  updateOrder(o.id, { issues: JSON.stringify([...getOrder(o.id).issues, msg]) }, msg);
  const owners = cleanEmails(env("OWNER_EMAIL")); if (owners.length) await sendEmail({ to: owners.join(","), bcc: careBcc(owners), subject: `Order ${o.number}: a printed item needs attention`, text: `${msg}\n\nOpen the order: ${SITE}/admin` });
};
const working = new Set<string>();
async function sendPart(o: any, p: Part) {
  const lock = `${o.id}|${p.key}`; if (working.has(lock)) return; working.add(lock);
  try { const num = await submit(o, p); placePart(getOrder(o.id), p.key, "the store", num); }
  catch (e: any) { await tell(o, `${p.supplier} did not take the printed items automatically (${e.message}). Check ${p.supplier} for this order number before trying again, so it isn't printed twice.`); }
  finally { working.delete(lock); }
}
/** Right after payment. */
export async function sendToPrinters(o: any) {
  if (!o.items.some(isPrint)) return;
  for (const p of partsOf(o)) if (p.status === "paid" && auto(p, o)) await sendPart(getOrder(o.id), p);
}
/** Owner button. */
export async function retryPrint(id: number): Promise<any> {
  const o = getOrder(id); if (!o || !["paid", "placed", "shipped"].includes(o.status)) return { error: "Only a paid order can be sent to the printer." };
  const todo = partsOf(o).filter((p) => p.status === "paid" && auto(p, o));
  if (!todo.length) return { error: "Nothing here can be sent automatically. Order it by hand, then mark it placed." };
  for (const p of todo) await sendPart(getOrder(id), p);
  const now = getOrder(id);
  return partsOf(now).some((p) => p.status === "paid" && auto(p, now)) ? { error: "The printer still did not take it. The reason is on the order." } : now;
}

// ---------- Tracking ----------
const carrier = (s: string) => ["USPS", "UPS", "FedEx", "DHL"].find((c) => s.toLowerCase().includes(c.toLowerCase())) || s || "USPS";
async function check(o: any, p: Part) {
  if (p.supplier === "Lulu") {
    const j = await luluCall(`/print-jobs/${encodeURIComponent(p.order_id!)}/`), st = j.status?.name, m = j.line_items?.map((l: any) => l.status?.messages || l).find((x: any) => x?.tracking_id) || {};
    if (["REJECTED", "CANCELED", "ERROR"].includes(st) && !o.issues.some((i: string) => i.includes(p.order_id!))) await tell(o, `Lulu job ${p.order_id} is ${st.toLowerCase()}: ${String(j.status?.message || "no reason given").slice(0, 200)}`);
    if (["SHIPPED", "DELIVERED"].includes(st) && p.status === "placed" && m.tracking_id) await shipPart(getOrder(o.id), p.key, "the store", String(m.tracking_id), carrier(String(m.carrier_name || "")));
    if (st === "DELIVERED" && partsOf(getOrder(o.id)).find((x) => x.key === p.key)?.status === "shipped") deliverPart(getOrder(o.id), p.key, "the store");
  } else {
    const j = (await printful(`/orders/${encodeURIComponent(p.order_id!)}`)).result, s = j.shipments?.find((x: any) => x.tracking_number);
    if (["failed", "canceled", "onhold"].includes(j.status) && !o.issues.some((i: string) => i.includes(p.order_id!))) await tell(o, `Printful order ${p.order_id} is ${j.status}. Open Printful to see why.`);
    if (s && p.status === "placed") await shipPart(getOrder(o.id), p.key, "the store", String(s.tracking_number), carrier(String(s.carrier || "")));
  }
}
let polling = false;
async function poll() {
  if (polling || (luluReady() === "off" && printfulReady() === "off")) return;
  polling = true;
  try {
    for (const row of sqlite.prepare("SELECT * FROM orders WHERE status IN ('paid','placed','shipped') AND parts IS NOT NULL").all() as any[]) {
      const o = parseOrder(row); if (!o.items.some(isPrint)) continue;
      for (const p of partsOf(o)) if (["placed", "shipped"].includes(p.status) && /^\d+$/.test(p.order_id || "") && auto(p, o)) try { await check(o, p); } catch (e: any) { console.error("[print] status", o.number, p.supplier, e.message); }
    }
  } finally { polling = false; }
}

export function printRoutes(app: Express) {
  setInterval(() => void poll(), 20 * 60_000).unref(); setTimeout(() => void poll(), 60_000).unref();
  const ART = /^((d1|cna)-(print|cover)\.pdf|pad-art-printful\.png|pad-print\.pdf|p3-card-(vitals|labs|sbar)\.pdf)$/;
  app.get("/api/print/art/:sig/:file", (q, r) => {
    const f = String(q.params.file); if (!ART.test(f) || !same(String(q.params.sig), signed("art:" + f))) return r.status(404).type("text").send("Not found");
    sendFile(r, f, f);
  });
  // Both messages only say "look now": the status itself is always read back from the printer.
  app.post("/api/print/lulu", (q, r) => {
    const mac = crypto.createHmac("sha256", lulu().secret || crypto.randomBytes(16)).update((q.rawBody as Buffer) || "").digest("hex");
    if (!same(String(q.headers["lulu-hmac-sha256"] || ""), mac)) return r.status(401).json({ message: "Bad signature" });
    r.json({ ok: true }); void poll();
  });
  app.post("/api/print/printful/:sig", (q, r) => { if (!same(String(q.params.sig), signed("printful-hook"))) return r.status(404).json({ message: "Not found" }); r.json({ ok: true }); void poll(); });
}
