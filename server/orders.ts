import { sqlite } from "./db";
import { persistOrder } from "./persist";
import { prettySize, showTitle, CARE_EMAIL } from "@shared/seo";
import { emitOrder } from "./ember";
import { RMF, DROPSHIP_VARIANT, EXTRA_SERVICE_VARIANT, liveVariant, pricing, logoCostFor, logoPlacements } from "./catalog";
import { offDutyLine } from "./offduty";
import { isTap, hasTap, isDigital, isPrint, rmfLines, partsOf, partLines, tapCost } from "./parts";
import { digitalLine, printShipping, printCost, digitalPaid, downloadLink } from "./digital";
import { sendToPrinters } from "./print";
import { DISCLAIMER, DIGITAL_REFUND, PRINT_REFUND, ALL, inAll, isDept, isDigitalItem } from "@shared/digital";
import { isOffDuty, returnsText } from "@shared/offduty";

export const STORE_NAME = process.env.STORE_NAME || "Veroluxus Scrubs";

const SITE = (process.env.SITE_URL || "https://www.veroluxus.com").replace(/\/$/, "");
const now = () => new Date().toISOString();
export function parseOrder(o: any) {
  if (!o) return o;
  return { ...o, items: JSON.parse(o.items || "[]"), issues: JSON.parse(o.issues || "[]"), log: JSON.parse(o.log || "[]"), parts: o.parts ? JSON.parse(o.parts) : null };
}
export function getOrder(id: number) {
  return parseOrder(sqlite.prepare("SELECT * FROM orders WHERE id=?").get(id));
}
export function getOrderByNumber(n: string) {
  return parseOrder(sqlite.prepare("SELECT * FROM orders WHERE number=?").get(n));
}
export function addLog(id: number, msg: string) {
  const o = getOrder(id);
  const log = [...o.log, { at: now(), msg }];
  sqlite.prepare("UPDATE orders SET log=?, updated_at=? WHERE id=?").run(JSON.stringify(log), now(), id);
  persistOrder(id);
}
export function updateOrder(id: number, fields: Record<string, any>, msg?: string) {
  const keys = Object.keys(fields);
  if (keys.length) {
    sqlite.prepare(`UPDATE orders SET ${keys.map((k) => `${k}=@${k}`).join(",")}, updated_at=@u WHERE id=@id`).run({ ...fields, u: now(), id });
  }
  if (msg) addLog(id, msg); else persistOrder(id);
  return getOrder(id);
}

/** Price the cart from the server's catalog (never trust client prices). */
export function priceCart(items: { productId: number; variantId: number; qty: number; attrs?: Record<string, string> }[]) {
  const lines: any[] = [];
  if (items.some((i) => i.productId === 910001 && i.variantId === 3) && items.some((i) => i.productId === 910001 && i.variantId === 1)) throw new Error("The Med-Surg kit download is in your bag twice. Please remove one.");
  if (items.some((i) => i.productId === ALL.id) && items.some((i) => inAll(i.productId, i.variantId))) throw new Error("The All-Specialty Bundle already includes another download in your bag. Please remove one.");
  const physical = items.some((it) => !isDigitalItem(it.productId, it.variantId));
  for (const it of items) {
    if (isDept(it.productId)) { lines.push(digitalLine(it, physical)); continue; }
    const p = sqlite.prepare("SELECT * FROM products WHERE id=?").get(it.productId) as any;
    if (!p) throw new Error("A product in your cart is no longer available.");
    const v = JSON.parse(p.variants).find((x: any) => x.id === it.variantId);
    if (!v || !v.available) throw new Error(`${showTitle(p.title)} (${v?.options?.join(" / ") || "option"}) just sold out.`);
    const qty = Math.max(1, Math.min(50, Math.floor(it.qty)));
    // Sizes/colors configured at RMF outside Shopify variants: validate and add any size upcharge.
    const choices = JSON.parse(p.choices || "[]") as any[];
    const attrs: Record<string, string> = {};
    const addons: { id: number; qty: number }[] = [];
    let addPrice = 0, addCost = 0, manualUpcharge = false;
    for (const c of choices) {
      const pick = it.attrs?.[c.name];
      const val = c.values.find((x: any) => x.v === pick);
      if (!val) throw new Error(`Please choose a ${c.name.toLowerCase()} for ${showTitle(p.title)}.`);
      attrs[c.name] = val.v;
      addPrice += c.name === "Color" ? 0 : val.addPrice; addCost += val.addCost;
      if (val.addon) addons.push({ id: val.addon, qty }); else if (val.addCost > 0) manualUpcharge = true;
    }
    const vt = v.options.filter((x: string) => x !== "Default Title").join(" / ");
    const rawVariant = choices.length ? choices.map((c) => attrs[c.name]).join(" / ") : vt || "One size";
    lines.push({ productId: p.id, handle: p.handle, variantId: v.id, title: p.title, variantTitle: prettySize(rawVariant), rawVariant, attrs, addons, manualUpcharge, image: JSON.parse(p.images)[0], qty, price: round(v.price + addPrice), cost: round(v.cost + addCost + logoCostFor(p.category)), baseCost: v.cost, logo: logoPlacements(p.category), ...(isOffDuty(p.id) ? offDutyLine(p.id) : {}) });
  }
  const subtotal = round(lines.reduce((s, l) => s + l.price * l.qty, 0));
  const pr = pricing();
  // Clothing keeps its own shipping rule. Digital & Print items never count toward it: downloads ship free, printed items carry their stated charge.
  const wear = lines.filter((l) => !isDigital(l) && !isPrint(l)), worn = round(wear.reduce((s, l) => s + l.price * l.qty, 0));
  const wearShipping = !wear.length || worn >= pr.freeShipOver ? 0 : pr.shippingFee, printShip = printShipping(lines);
  const shipping = round(wearShipping + printShip);
  const scrubs = rmfLines({ items: lines }), goods = scrubs.reduce((s, l) => s + l.cost * l.qty, 0);
  // RMF costs: goods + $6.99 flat shipping (free over $199) + $2 dropship + neutral label max($1, 1%)
  const total = round(subtotal + shipping);
  // + Stripe card fee (2.9% + $0.30)
  const rmfCost = scrubs.length ? goods + (goods >= 199 ? 0 : 6.99) + 2 + Math.max(1, Math.ceil(goods * 0.01)) : 0;
  const estCost = round(rmfCost + tapCost(lines) + printCost(lines) + total * 0.029 + 0.3);
  return { lines, subtotal, shipping, total, estCost, wearShipping: wear.length ? wearShipping : null, printShipping: printShip };
}
const round = (n: number) => Math.round(n * 100) / 100;

export function createOrder(body: any, priced: ReturnType<typeof priceCart>, mode: string) {
  const number = "VX" + Date.now().toString(36).toUpperCase().slice(-6) + Math.floor(Math.random() * 90 + 10);
  const r = sqlite.prepare(`INSERT INTO orders (number,email,name,phone,address1,address2,city,state,zip,country,items,subtotal,shipping,total,est_cost,status,payment_mode,issues,log,created_at,updated_at)
    VALUES (@number,@email,@name,@phone,@address1,@address2,@city,@state,@zip,'US',@items,@subtotal,@shipping,@total,@est_cost,'pending_payment',@mode,'[]',@log,@at,@at)`).run({
    number, email: body.email, name: body.name, phone: body.phone || "", address1: body.address1 || "", address2: body.address2 || "", city: body.city || "", state: body.state || "", zip: body.zip || "",
    items: JSON.stringify(priced.lines), subtotal: priced.subtotal, shipping: priced.shipping, total: priced.total, est_cost: priced.estCost, mode,
    log: JSON.stringify([{ at: now(), msg: "Order created, awaiting payment" }]), at: now(),
  });
  persistOrder(Number(r.lastInsertRowid));
  return getOrder(Number(r.lastInsertRowid));
}

/** Prefilled RMF cart link: items + $2 dropship fee + neutral-label fee, customer ship-to and drop-ship note. */
export function buildRmfCartUrl(o: any): string | null {
  if (rmfLines(o).length < o.items.length) { const items = rmfLines(o); if (!items.length) return null; o = { ...o, items }; }
  const goods = o.items.reduce((s: number, l: any) => s + l.cost * l.qty, 0);
  const labelQty = Math.max(1, Math.ceil(goods * 0.01));
  const addonParts = o.items.flatMap((l: any) => (l.addons || []).map((a: any) => `${a.id}:${a.qty}`));
  const parts = [...o.items.map((l: any) => `${l.variantId}:${l.qty}`), ...addonParts, `${DROPSHIP_VARIANT}:1`, `${EXTRA_SERVICE_VARIANT}:${labelQty}`];
  const [first, ...rest] = o.name.trim().split(/\s+/);
  const q = new URLSearchParams({
    note: `Process order with Blank Labels, Drop Ship Order. Neutral label (no RMF branding). Ship to customer below. Ref ${o.number}` +
      (o.items.some((l: any) => l.attrs && Object.keys(l.attrs).length)
        ? `\nItems: ` + o.items.map((l: any) => `${l.qty}x ${l.title}` + (l.attrs && Object.keys(l.attrs).length ? ` (${Object.entries(l.attrs).map(([k, v]) => `${k}: ${v}`).join(", ")})` : "")).join("; ")
        : "") + (o.items.some((l: any) => l.logo?.length) ? `\nLogo embroidery (Veroluxus files on record): ` + o.items.filter((l: any) => l.logo?.length).map((l: any) => `${l.qty}x ${l.title}: ${l.logo.join(" + ")}`).join("; ") : ""),
    "checkout[shipping_address][first_name]": first || o.name,
    "checkout[shipping_address][last_name]": rest.join(" ") || ".",
    "checkout[shipping_address][address1]": o.address1,
    "checkout[shipping_address][address2]": o.address2 || "",
    "checkout[shipping_address][city]": o.city,
    "checkout[shipping_address][province]": o.state,
    "checkout[shipping_address][zip]": o.zip,
    "checkout[shipping_address][country]": "United States",
    "checkout[shipping_address][phone]": o.phone || "",
    ref: o.number,
  });
  return `${RMF}/cart/${parts.join(",")}?${q.toString()}`;
}

/** Packages in an order with Off-Duty items, as the customer may see them. */
export const customerShipments = (o: any) => partsOf(o).map((p) => ({ status: p.status, tracking: p.tracking, carrier: p.carrier, items: partLines(o, p.key).map((l) => ({ qty: l.qty, title: showTitle(l.title) })) }));

/** Runs automatically when payment clears: live stock/cost check at RMF, margin check, cart link, notifications. */
export async function onPaid(id: number, sendEmails = true) {
  let o = updateOrder(id, { status: "paid" }, "Payment confirmed");
  if (sendEmails) emitOrder("order.paid", o);
  const issues: string[] = [];
  let liveGoods = 0;
  const tap = hasTap(o);
  for (const l of rmfLines(o)) {
    try {
      const v = await liveVariant(l.handle, l.variantId);
      if (!v) issues.push(`${l.title} (${l.rawVariant || l.variantTitle}) no longer listed at RMF`);
      else {
        if (!v.available) issues.push(`${l.title} (${l.rawVariant || l.variantTitle}) is out of stock at RMF`);
        const base = l.baseCost ?? l.cost;
        if (v.cost > base + 0.01) issues.push(`${l.title}: RMF cost rose from $${base.toFixed(2)} to $${v.cost.toFixed(2)}`);
        liveGoods += (v.cost + (l.cost - base)) * l.qty;
        if (l.manualUpcharge) issues.push(`${l.title} (${l.rawVariant || l.variantTitle}): RMF charges a size upcharge for this size — confirm it was added at RMF checkout`);
      }
    } catch {
      issues.push(`Could not reach RMF to verify ${l.title}; check before placing`);
    }
  }
  const realCost = liveGoods ? liveGoods + (liveGoods >= 199 ? 0 : 6.99) + 2 + Math.max(1, Math.ceil(liveGoods * 0.01)) + o.total * 0.029 + 0.3 + tapCost(o.items) + printCost(o.items) : o.est_cost;
  if (realCost > o.total) issues.push(`Order would lose money: ${tap ? "supplier" : "RMF"} cost ~$${realCost.toFixed(2)} vs collected $${o.total.toFixed(2)}`);
  o = updateOrder(id, { rmf_cart_url: buildRmfCartUrl(o), issues: JSON.stringify(issues) },
    !hasTap(o) && !rmfLines(o).length ? "Nothing to ship: downloads only" : issues.length ? `Pre-check flagged ${issues.length} issue(s)` : !tap ? "Pre-check passed: stock and cost verified at RMF. Ready to place." : !o.items.some(isTap) ? `Pre-check done.${rmfLines(o).length ? " RMF items verified." : ""} Printed items are ready to order.` : rmfLines(o).length ? "Pre-check passed for the RMF items. Confirm Off-Duty stock at Tapstitch when placing." : "Pre-check done. Confirm Off-Duty stock at Tapstitch when placing.");
  const dept = o.items.some((l: any) => isDigital(l) || isPrint(l));
  if (dept && sendEmails) { digitalPaid(o); await sendToPrinters(o); o = getOrder(id); }
  if (!hasTap(o) && !rmfLines(o).length) o = updateOrder(id, { status: "delivered" }, "Complete: files delivered"); // downloads only
  if (sendEmails) { await notify("owner_new_order", o);
  await notify("customer_confirmation", o); }
  return o;
}

export const POLICY_VERSION = "2026-12-28";
/** Where customer replies go (orders@ cannot receive mail): SUPPORT_EMAIL, else the first OWNER_EMAIL address. */
export const supportReplyTo = () => Array.from(new Set([cleanEmails(process.env.SUPPORT_EMAIL)[0] || cleanEmails(process.env.OWNER_EMAIL)[0], CARE_EMAIL].filter(Boolean)));
/** Hidden extra copy for the customer-care inbox, unless it already receives the message. */
export const careBcc = (already: string[] = []) => (already.some((e) => e.toLowerCase() === CARE_EMAIL) ? [] : [CARE_EMAIL]);

/** RMF's drop-ship procedure: after placing the order on rmfscrubs.com, email info@rmfscrubs.com so they ship
 *  it on our behalf with a neutral (no RMF) label. Never automatic: Ember orders from RMF, so this only goes out when the owner presses the dashboard button. */
export async function emailRmfDropship(o: any) {
  const to = cleanEmails(process.env.RMF_EMAIL || "info@rmfscrubs.com").join(",");
  const owner = cleanEmails(process.env.OWNER_EMAIL);
  const ship = [o.name, o.address1, o.address2, `${o.city}, ${o.state} ${o.zip}`, "United States", o.phone ? `Phone: ${o.phone}` : ""].filter(Boolean).join("\n");
  const mine = rmfLines(o);
  const items = mine.map((l: any) => {
    const a = [l.rawVariant || l.variantTitle, ...(l.attrs ? Object.entries(l.attrs).map(([k, v]) => `${k}: ${v}`) : [])].filter(Boolean).join(", ");
    return `- ${l.qty} x ${l.title} (${a})${l.sku ? ` SKU ${l.sku}` : ""}${l.logo?.length ? `\n    Embroidery: ${l.logo.join(" + ")}` : ""}`;
  }).join("\n");
  const subject = `Drop Ship Order #${o.rmf_order} - Process with Blank Labels (Neutral Label)`;
  const text = `Hello RMF Scrubs team,

We have placed order #${o.rmf_order} on rmfscrubs.com. This is a DROP SHIP order.

Please process order with Blank Labels, Drop Ship Order:
- Ship directly to our customer at the address below, on our behalf.
- Neutral label only: no RMF branding, invoice, pricing or promotional material in the package.
- The $2 drop-ship fee and neutral-label fee were added at checkout.${mine.some((l: any) => l.logo?.length) ? "\n- Please add our Veroluxus logo embroidery at the positions listed under each item (logo files on record with you)." : ""}

RMF order number: #${o.rmf_order}
Our reference: ${o.number}

Ship to:
${ship}

Items:
${items}

Please reply with the tracking number once it ships, or if anything is out of stock or needs our attention.

Thank you,
${STORE_NAME}`;
  const r = await sendEmail({ to, subject, text, replyTo: owner[0], cc: owner });
  addLog(o.id, r.ok ? `Drop-ship email sent to RMF (${to}) for RMF #${o.rmf_order}` : `RMF drop-ship email FAILED (${r.error}) — email ${to} manually`);
  return r;
}

// ---------- Email (optional, via Resend) ----------
export async function notify(kind: string, o: any) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) return;
  const money = (n: number) => `$${n.toFixed(2)}`;
  const dl = o.items.filter(isDigital), pr = o.items.filter(isPrint);
  const lines = o.items.map((l: any) => `${l.qty} × ${kind.startsWith("customer") ? showTitle(l.title) : l.title} (${l.variantTitle}) ${money(l.price * l.qty)}`).join("\n");
  let to = o.email, subject = "", text = "";
  if (kind === "owner_new_order") {
    const owners = cleanEmails(process.env.OWNER_EMAIL);
    to = [...owners, ...careBcc(owners)].join(",");
    subject = `New order ${o.number} — ${money(o.total)}${o.issues.length ? " (needs review)" : ""}`;
    const logoNote = o.items.some((l: any) => l.logo?.length) ? `\n\nAt RMF, add Custom Logo Embroidery on each item:\n${o.items.filter((l: any) => l.logo?.length).map((l: any) => `- ${l.title}: ${l.logo.join(" + ")}`).join("\n")}` : "";
    const tl = o.items.filter(isTap);
    const tapNote = tl.length ? `\n\nPlace at Tapstitch:\n${tl.map((l: any) => `- ${l.qty} x ${l.title}: ${l.rawVariant}${l.origin === "INTL" ? " (international)" : ""}${l.designRef ? `, design ${l.designRef}` : ""}`).join("\n")}` : "";
    const auto = pr.length ? partsOf(o).filter((p) => p.status !== "paid" && p.supplier !== "RMF" && p.supplier !== "Tapstitch") : [], hand = pr.length ? partsOf(o).filter((p) => p.status === "paid" && p.supplier !== "RMF" && p.supplier !== "Tapstitch") : [];
    const printNote = (auto.length ? `\n\nSent to the printer automatically:\n${auto.flatMap((p) => partLines(o, p.key).map((l) => `- ${p.supplier}: ${l.qty} x ${l.title}`)).join("\n")}` : "") + (hand.length ? `\n\nOrder these printed items by hand:\n${hand.flatMap((p) => partLines(o, p.key).map((l) => `- ${p.supplier}: ${l.qty} x ${l.title}`)).join("\n")}` : "") + (dl.length ? `\n\nDownloads, already delivered: ${dl.map((l: any) => l.title).join(", ")}` : "");
    const only = !hasTap(o) && !rmfLines(o).length;
    text = only ? `Digital order. Nothing to buy or ship.\n\n${lines}\nTotal paid ${money(o.total)}\n\nCustomer: ${o.name} <${o.email}>` : auto.length || (pr.length && !rmfLines(o).length && !tapNote) ? `New order.\n\n${lines}\nTotal paid ${money(o.total)}${logoNote}\n\nShip to: ${o.name}, ${o.address1} ${o.address2}, ${o.city}, ${o.state} ${o.zip}${o.rmf_cart_url ? `\n\nPlace at RMF (prefilled cart): ${o.rmf_cart_url}` : ""}${tapNote}${printNote}\n\n${o.issues.join("\n")}` : `Order alert only. Nothing has been sent to ${tapNote ? "any supplier" : "RMF"}. Check that this order is still marked paid before buying it.\n\n${lines}\nTotal paid ${money(o.total)}${logoNote}\n\nShip to: ${o.name}, ${o.address1} ${o.address2}, ${o.city}, ${o.state} ${o.zip}${o.rmf_cart_url ? `\n\nPlace at RMF (prefilled cart): ${o.rmf_cart_url}` : ""}${tapNote}${printNote}\n\n${o.issues.join("\n")}`;
  } else if (kind === "customer_confirmation") {
    subject = `${STORE_NAME}: order ${o.number} confirmed`;
    const tl = o.items.filter(isTap), scrubs = tl.length < o.items.length;
    const when = !tl.length ? "We're preparing it now and will email tracking once it ships (usually 3–7 business days)."
      : `We're preparing it now and will email tracking as each package ships.\n${Array.from(new Set<string>(tl.map((l: any) => l.delivery))).map((d) => `\n${tl.filter((l: any) => l.delivery === d).map((l: any) => showTitle(l.title)).join(", ")}: ${d[0].toLowerCase() + d.slice(1)}.`).join("")}${scrubs ? "\nScrubs: usually ship in 3–7 business days." : ""}`;
    const std = `Unworn scrubs can be returned within 14 days of delivery: ${SITE}/returns`;
    const ret = !tl.length ? std : `${returnsText}${scrubs ? `\n\n${std}` : `\n\nFull policy: ${SITE}/returns`}`;
    if (dl.length || pr.length) {
      const wear = tl.length + rmfLines(o).length;
      const block = [
        dl.length ? `Your downloads are ready:\n${downloadLink(o)}\n\n${dl.map((l: any) => `- ${l.title}`).join("\n")}\n\nEach file can be downloaded 5 times over 30 days, and you can renew that from the same page.` : "",
        pr.length ? `${Array.from(new Set<string>(pr.map((l: any) => l.delivery))).map((d) => `${pr.filter((l: any) => l.delivery === d).map((l: any) => l.title).join(", ")}: ${d[0].toLowerCase() + d.slice(1)}`).join("\n")}\nWe'll email tracking as each package ships.` : "",
        wear ? when : "",
      ].filter(Boolean).join("\n\n");
      const rules = [dl.length ? DIGITAL_REFUND : "", pr.length ? PRINT_REFUND : "", wear ? ret : ""].filter(Boolean).join("\n\n");
      text = `Hi ${o.name.split(" ")[0]},\n\nThanks for your order.\n\n${block}\n\n${lines}\n${o.shipping ? `Shipping ${money(o.shipping)}\n` : ""}Total ${money(o.total)}\n\nOrder number ${o.number}. Find it anytime with this email at ${SITE}/track\n\nQuestions? Reply to this email or chat with us on our site.\n\n${rules}\n\n${DISCLAIMER}`;
    } else text = `Hi ${o.name.split(" ")[0]},\n\nThanks for your order. ${when}\n\n${lines}\nTotal ${money(o.total)}\n\nTrack anytime with order number ${o.number} and this email at ${SITE}/track\n\nQuestions? Reply to this email or chat with us on our site. ${ret}`;
  } else if (kind === "customer_shipped") {
    subject = `${STORE_NAME}: ${o.shipment?.partial ? "part of " : ""}order ${o.number} has shipped`;
    text = `Good news, your order is on the way.\n\nCarrier: ${o.carrier || "—"}\nTracking: ${o.tracking}\n\nOrder ${o.number}${o.shipment ? `\n\nIn this package:\n${o.shipment.items}${o.shipment.more ? "\n\nThe rest of your order ships separately, and we'll email its tracking too." : ""}` : ""}\n\nQuestions? Reply to this email or chat with us at ${SITE}`;
  } else if (kind === "customer_refunded") {
    subject = `${STORE_NAME}: refund for order ${o.number}`;
    text = `Hi ${o.name.split(" ")[0]},\n\nWe've issued a refund of ${money(o.refund_amount)} for order ${o.number}. It goes back to your original payment method, and your bank may take 5–10 business days to show it.\n\nQuestions? Reply to this email or chat with us at ${SITE}`;
  }
  const r = await sendEmail({ to, subject, text, ...(kind.startsWith("customer") ? { replyTo: supportReplyTo(), bcc: careBcc(cleanEmails(to)) } : {}) });
  addLog(o.id, r.ok ? `Email sent: ${kind}` : `Email failed: ${kind} (${r.error})`);
}

/** Send through Resend; returns a readable error instead of failing silently. */
/** All valid addresses in a string (OWNER_EMAIL may hold several, comma separated). */
export function cleanEmails(raw?: string | null): string[] {
  return Array.from(new Set((raw || "").match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g) || []));
}
export const cleanEmail = (raw?: string | null) => cleanEmails(raw).join(",");
export async function sendEmail(m: { to: string; subject: string; text: string; html?: string; replyTo?: string | string[]; cc?: string[]; bcc?: string[]; attachments?: { filename: string; content: string }[] }) {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (!key || !from) return { ok: false, error: "RESEND_API_KEY or EMAIL_FROM missing" };
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: cleanEmails(m.to).length ? cleanEmails(m.to) : m.to, subject: m.subject, text: m.text, ...(m.html ? { html: m.html } : {}), ...(m.replyTo?.length ? { reply_to: m.replyTo } : {}), ...(m.cc?.length ? { cc: m.cc } : {}), ...(m.bcc?.length ? { bcc: m.bcc } : {}), ...(m.attachments?.length ? { attachments: m.attachments } : {}) }),
    });
    const body: any = await r.json().catch(() => ({}));
    if (!r.ok) { console.error("[email] resend error", r.status, body?.message); return { ok: false, error: `${r.status} ${body?.message || body?.name || "error"}` }; }
    return { ok: true, id: body.id };
  } catch (e: any) { return { ok: false, error: e.message }; }
}
