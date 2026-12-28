/**
 * Customer support assistant.
 * - With ANTHROPIC_API_KEY (or OPENAI_API_KEY): full AI agent with store tools (orders, products, policies, hand-off).
 * - Without a key, or if the AI call fails: built-in assistant that still answers the common questions
 *   and looks up orders/products from live store data.
 * Policies come from STORE_FACTS only, so the assistant never invents terms.
 */
import { sqlite, getSetting, setSetting } from "./db";
import { getOrderByNumber, sendEmail, cleanEmails, careBcc, supportReplyTo, STORE_NAME } from "./orders";
import { emit } from "./ember";
import { customerShipments } from "./orders";
import { hasTap } from "./parts";
import { offDutySold, offDutyReturns } from "./offduty";
import { returnsText } from "@shared/offduty";
import { pricing } from "./catalog";
import { nameTail, showTitle, prettySize, productPath, CARE_EMAIL } from "@shared/seo";
import { productData, logoCopyOn } from "./storefront";

const SITE = process.env.SITE_URL || "https://www.veroluxus.com";

export function storeFacts() {
  const pr = pricing();
  return {
    store: STORE_NAME,
    ...(offDutySold() ? { offDuty: `Off-Duty is our own line of printed hoodies, a crewneck and tees (category "Off-Duty"), with different delivery times and returns from scrubs. Each product page has its delivery estimate; quote it from get_product. The scrubs return policy below does not apply to them; theirs is, word for word: ${returnsText}` } : {}),
    shipping: `Ships from our US fulfillment partner. Orders go to fulfillment right after payment and usually arrive within 3–7 business days after dispatch. Exact ship dates are not guaranteed; the tracking email has the carrier estimate. Shipping is $${pr.shippingFee.toFixed(2)}, free on orders over $${pr.freeShipOver}. US addresses only. A tracking number is emailed as soon as the package ships.`,
    sizing: "Most styles run XXS to 14X in standard US scrub sizing; a few stop earlier. We write 2X, 3X and so on, which is the same as 2XL, 3XL. Most product pages have a size chart (body measurements, up to 12X). For 13X or 14X, collect chest and hip measurements with a hand-off so the team can confirm the fit. Unisex styles fit relaxed; women's styles are tailored through the waist. Between sizes, size up. Some extended sizes carry a small upcharge, shown on the size button.",
    orderTracking: `Customers can track any order at ${SITE}/track with their order number (starts with VX) and the email used at checkout.`,
    changes: "Cancellations get a full refund only if the order hasn't been sent to our fulfillment partner yet (orders go out quickly). After that, it can't be cancelled or changed and falls under the return policy once delivered. The team must confirm any change, so collect the request with a hand-off right away.",
    returns: `14-day Return & Refund Policy (full text ${SITE}/returns): request within 14 days of delivery. Items must be unworn, unwashed, with tags and original packaging, shipped within 7 days of getting the Return Authorization. Returns need a Return Authorization and address from the team first; unauthorized returns are refused. FINAL SALE (no return or exchange unless defective or wrong): extended sizes 4X and up (made to order), clearance/final sale items, patient gowns, disposables, aprons and opened hygiene items. Refunds go to the original payment within 5 business days after the return is received and inspected (bank may take 5–10 more days). Original shipping is non-refundable, the customer pays return shipping, and a $7.95 return processing fee is deducted from refunds (waived for exchanges and for defective or wrong items). Exchanges for a different size or color of the same style have no fee; the replacement ships after the original is received. Damaged, defective or wrong items: report within 7 days of delivery with photos for a free replacement or full refund. To start any return, exchange or damage claim, collect name, email, order number, item(s) and reason (and photos for damage) and use hand_off; the team replies within 1 business day with next steps. Never approve a refund or exception yourself.`,
    customization: logoCopyOn() ? "Some Veroluxus pieces come with our own stitched Veroluxus logo, noted on the product page. We do not offer custom embroidery, customer logos, printing or custom text." : "Veroluxus does not offer embroidery, logos, printing or custom text.",
    payment: "Secure checkout through Stripe. All major cards. Prices are in USD.",
    shopping: "Shoppers can simply describe what they want (role, style, color, fabric, fit, size, budget) and you find matches with search_products. Ask one short follow-up only if it truly helps, then recommend 2-4 specific products.",
    legal: `Terms of Use ${SITE}/terms and Privacy Policy ${SITE}/privacy. Products are general workwear, not PPE or certified protective gear.`,
    contact: `Email ${CARE_EMAIL} or use the contact form at ${SITE}/contact. The team replies by email within 1 business day (Mon–Fri).`,
  };
}

// ---------------- Tools ----------------
const STATUS_TEXT: Record<string, string> = {
  pending_payment: "awaiting payment (not yet completed)",
  paid: "confirmed and being prepared",
  placed: "in production/fulfillment with our warehouse",
  shipped: "shipped",
  delivered: "delivered",
  cancelled: "cancelled",
};

function lookupOrder(number: string, email: string): any {
  const o = getOrderByNumber(String(number || "").trim().toUpperCase());
  if (!o || o.email.toLowerCase() !== String(email || "").trim().toLowerCase()) return { found: false, note: "No order matches that number and email." };
  return {
    found: true, number: o.number, status: STATUS_TEXT[o.status] || o.status, placedOn: o.created_at.slice(0, 10),
    items: o.items.map((l: any) => `${l.qty} × ${showTitle(l.title)} (${l.variantTitle})`), total: `$${o.total.toFixed(2)}`,
    carrier: o.carrier || null, tracking: o.tracking || null, ...(hasTap(o) ? { shipments: customerShipments(o) } : {}), trackPage: `${SITE}/track`,
  };
}

function searchProducts(query: string, opts: { category?: string; maxPrice?: number } = {}) {
  const words = String(query || "").toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w));
  const rows = sqlite.prepare("SELECT id,title,category,fabric,audience,min_price,images,choices,rmf_rank FROM products WHERE available=1 AND img_ok=1").all() as any[];
  const scored = rows.map((r) => {
    const hay = `${r.title} ${r.category} ${r.fabric} ${r.audience}`.toLowerCase();
    const colors = (JSON.parse(r.choices || "[]").find((c: any) => c.name === "Color")?.values || []).map((v: any) => v.v.toLowerCase()).join(" ");
    let s = 0; for (const w of words) { const ww = w.replace(/s$/, ""); if (hay.includes(ww)) s += 2; else if (colors.includes(ww)) s += 1.5; }
    if (opts.category && r.category.toLowerCase() === opts.category.toLowerCase()) s += 3;
    if (opts.maxPrice && r.min_price > opts.maxPrice) s = -1;
    if (r.rmf_rank) s += 0.5;
    return { r, s };
  }).filter((x) => x.s > (words.length ? 1 : 0)).sort((a, b) => b.s - a.s || (a.r.rmf_rank ?? 999) - (b.r.rmf_rank ?? 999))
    .filter((x, i, arr) => arr.findIndex((y) => y.r.title === x.r.title) === i).slice(0, 4);
  return scored.map(({ r }) => {
    const ch = JSON.parse(r.choices || "[]");
    return { id: r.id, title: showTitle(r.title), ...(nameTail(r.title) ? { spec: nameTail(r.title) } : {}), price: r.min_price, category: r.category, image: JSON.parse(r.images)[0], url: `${SITE}${productPath(r)}`,
      colors: ch.find((c: any) => c.name === "Color")?.values.length || 0, sizes: (ch.find((c: any) => c.name === "Size")?.values || []).map((v: any) => prettySize(v.v)) };
  });
}
const STOP = new Set(["the", "and", "for", "with", "you", "have", "any", "show", "want", "need", "looking", "some", "scrub", "scrubs", "do", "can", "what", "are", "your"]);

function getProduct(id: number): any {
  const p = sqlite.prepare("SELECT * FROM products WHERE id=?").get(Number(id)) as any;
  if (!p) return { found: false };
  const ch = JSON.parse(p.choices || "[]");
  const clean = productData(p.id)!;
  const d = clean.details;
  return {
    found: true, id: p.id, title: showTitle(p.title), price: p.min_price, available: !!p.available, url: `${SITE}${productPath(p)}`,
    colors: ch.find((c: any) => c.name === "Color")?.values.map((v: any) => v.v) || [],
    sizes: (ch.find((c: any) => c.name === "Size")?.values || []).map((v: any) => v.addPrice ? `${prettySize(v.v)} (+$${v.addPrice})` : prettySize(v.v)),
    features: d?.features?.slice(0, 10) || [], ...(clean.offDuty || {}), description: d?.intro?.join(" ").slice(0, 600) || clean.body.slice(0, 600),
    sizeChart: d?.charts?.[0] ? { head: d.charts[0].head, rows: d.charts[0].rows.slice(0, 20) } : null,
  };
}

type Ticket = { id: string; at: string; name: string; email: string; order?: string; topic: string; message: string; transcript: string; status: "open" | "closed" };
export function listTickets(): Ticket[] { try { return JSON.parse(getSetting("support_tickets", "[]")); } catch { return []; } }
export function setTicketStatus(id: string, status: "open" | "closed") {
  const t = listTickets().map((x) => (x.id === id ? { ...x, status } : x)); setSetting("support_tickets", JSON.stringify(t));
}
export async function handOff(a: { name?: string; email: string; order?: string; topic?: string; message: string }, transcript: string) {
  const email = cleanEmails(a.email)[0];
  if (!email) return { ok: false, note: "A valid email is required so the team can reply." };
  const t: Ticket = { id: "T" + Date.now().toString(36).toUpperCase(), at: new Date().toISOString(), name: a.name || "", email, order: a.order, topic: a.topic || "General", message: a.message, transcript: transcript.slice(-6000), status: "open" };
  setSetting("support_tickets", JSON.stringify([t, ...listTickets()].slice(0, 500)));
  emit("customer.message", t.id, { message: { id: t.id, topic: t.topic, order_number: t.order || null, message: t.message, transcript: t.transcript }, customer: { name: t.name || null, email: t.email } });
  const owners = cleanEmails(process.env.OWNER_EMAIL);
  if (!owners.length) owners.push(CARE_EMAIL);
  {
    await sendEmail({ to: owners.join(","), bcc: careBcc(owners), replyTo: email, subject: `Support ${t.id}: ${t.topic}${t.order ? ` (${t.order})` : ""} — ${t.name || email}`,
      text: `${t.message}\n\nCustomer: ${t.name} <${email}>${t.order ? `\nOrder: ${t.order}` : ""}\n\nReply to this email to answer the customer directly.\n\n--- Chat transcript ---\n${t.transcript}` });
  }
  await sendEmail({ to: email, replyTo: supportReplyTo(), subject: `${STORE_NAME}: we received your message (${t.id})`,
    text: `Hi${t.name ? " " + t.name.split(" ")[0] : ""},\n\nThanks for reaching out. Our team has your message and will reply to this email within 1 business day.\n\nYour message:\n${t.message}\n\nReference: ${t.id}` });
  return { ok: true, ticket: t.id, note: "Team notified; customer gets an email confirmation and a reply within 1 business day." };
}

// ---------------- AI agent ----------------
type Msg = { role: "user" | "assistant"; content: string };
export type Reply = { text: string; products?: any[]; order?: any; ticket?: string; mode: "ai" | "basic"; ask?: "handoff" };

const SYSTEM = () => `You are the customer care assistant for ${STORE_NAME} (premium medical scrubs, veroluxus.com). Be warm, concise and polished — like a luxury boutique concierge. Plain text, short paragraphs, no markdown headings or tables; use "-" bullets sparingly. Keep replies under 90 words unless a size chart is requested.

Rules:
- Only state facts from STORE FACTS or tool results. Never invent policies, discounts, delivery dates, stock or prices.
- Never mention suppliers, RMF, dropshipping, warehouses' names or internal processes. Say "our fulfillment team".
- For order questions you need the order number (starts with VX) AND the checkout email; then call lookup_order. Never reveal order details without both matching.
- For product questions call search_products or get_product and recommend specific items. Products you return are shown to the customer as cards, so do not paste URLs for them.
- For returns, exchanges, damaged/wrong items, cancellations, address changes, billing problems, complaints, or anything you cannot resolve: collect name, email, order number (if any) and a clear description, then call hand_off. Confirm the team will reply by email within 1 business day.
- If the customer is upset, acknowledge briefly and move to a solution.
- ${logoCopyOn() ? "We do not offer custom embroidery, customer logos or custom printing. Some pieces carry our own Veroluxus logo; the product page says which." : "We do not offer embroidery, logos or custom printing."}

STORE FACTS:
${JSON.stringify(storeFacts(), null, 1)}`;

const TOOLS = [
  { name: "lookup_order", description: "Look up an order's status, items and tracking. Requires order number and checkout email.", input_schema: { type: "object", properties: { number: { type: "string" }, email: { type: "string" } }, required: ["number", "email"] } },
  { name: "search_products", description: "Search the live catalog. Returns up to 4 products shown to the customer as cards.", input_schema: { type: "object", properties: { query: { type: "string" }, category: { type: "string", enum: ["Scrub Sets", "Tops", "Pants", "Jackets", "Lab Coats", "Dresses", "Patient Wear", "Aprons & Chef", "More", "Off-Duty"] }, maxPrice: { type: "number" } }, required: ["query"] } },
  { name: "get_product", description: "Full details of one product: colors, sizes (with upcharges), features, size chart.", input_schema: { type: "object", properties: { id: { type: "number" } }, required: ["id"] } },
  { name: "hand_off", description: "Send the case to the human team by email. Use for returns, exchanges, problems, changes, or anything unresolved.", input_schema: { type: "object", properties: { name: { type: "string" }, email: { type: "string" }, order: { type: "string" }, topic: { type: "string" }, message: { type: "string", description: "Clear summary of what the customer needs" } }, required: ["email", "message"] } },
];

async function runTool(name: string, input: any, transcript: string, out: Reply) {
  if (name === "lookup_order") { const r = lookupOrder(input.number, input.email); if (r.found) out.order = r; return r; }
  if (name === "search_products") { const r = searchProducts(input.query, input); out.products = r; return r.map(({ image, url, ...x }) => x); }
  if (name === "get_product") { const r = getProduct(input.id); if (r.found) out.products = [{ id: r.id, title: r.title, price: r.price, image: JSON.parse((sqlite.prepare("SELECT images FROM products WHERE id=?").get(r.id) as any).images)[0], url: r.url }]; return r; }
  if (name === "hand_off") { const r = await handOff(input, transcript); if (r.ok) out.ticket = r.ticket; return r; }
  return { error: "unknown tool" };
}

async function anthropic(history: Msg[], out: Reply): Promise<string> {
  const key = process.env.ANTHROPIC_API_KEY!.trim();
  const model = process.env.AI_MODEL || "claude-sonnet-5-5";
  const transcript = history.map((m) => `${m.role === "user" ? "Customer" : "Assistant"}: ${m.content}`).join("\n");
  const msgs: any[] = history.map((m) => ({ role: m.role, content: m.content }));
  for (let step = 0; step < 6; step++) {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST", headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model, max_tokens: 1200, system: SYSTEM(), tools: TOOLS, messages: msgs }),
    });
    const j: any = await r.json();
    if (!r.ok) throw new Error(`anthropic ${r.status} ${j?.error?.message || ""}`);
    msgs.push({ role: "assistant", content: j.content });
    const uses = j.content.filter((c: any) => c.type === "tool_use");
    if (!uses.length) return j.content.filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n").trim();
    const results = [];
    for (const u of uses) results.push({ type: "tool_result", tool_use_id: u.id, content: JSON.stringify(await runTool(u.name, u.input, transcript, out)) });
    msgs.push({ role: "user", content: results });
  }
  return "Let me connect you with our team so nothing gets missed.";
}

/** OpenAI-compatible Chat Completions (OpenAI direct, or OpenRouter). */
async function openaiCompat(p: { url: string; key: string; model: string; headers?: Record<string, string>; effort?: boolean }, history: Msg[], out: Reply): Promise<string> {
  const transcript = history.map((m) => `${m.role === "user" ? "Customer" : "Assistant"}: ${m.content}`).join("\n");
  const msgs: any[] = [{ role: "system", content: SYSTEM() }, ...history];
  const tools = TOOLS.map((t) => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.input_schema } }));
  for (let step = 0; step < 6; step++) {
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 45_000);
    const r = await fetch(p.url, {
      method: "POST", signal: ctl.signal,
      headers: { Authorization: `Bearer ${p.key}`, "Content-Type": "application/json", ...(p.headers || {}) },
      body: JSON.stringify({ model: p.model, messages: msgs, tools, max_tokens: 1500, ...(p.effort ? { reasoning_effort: "low" } : {}) }),
    }).finally(() => clearTimeout(timer));
    const j: any = await r.json();
    if (!r.ok) throw new Error(`${p.model} ${r.status} ${j?.error?.message || ""}`);
    const m = j.choices[0].message; msgs.push({ role: "assistant", content: m.content ?? "", ...(m.tool_calls ? { tool_calls: m.tool_calls } : {}) });
    if (!m.tool_calls?.length) return (m.content || "").trim();
    for (const c of m.tool_calls) {
      let args = {}; try { args = JSON.parse(c.function.arguments || "{}"); } catch {}
      msgs.push({ role: "tool", tool_call_id: c.id, content: JSON.stringify(await runTool(c.function.name, args, transcript, out)) });
    }
  }
  return "Let me connect you with our team so nothing gets missed.";
}

/** OpenAI Responses API (required for tools on current reasoning models). */
async function openaiResponses(key: string, model: string, history: Msg[], out: Reply): Promise<string> {
  const transcript = history.map((m) => `${m.role === "user" ? "Customer" : "Assistant"}: ${m.content}`).join("\n");
  const tools = TOOLS.map((t) => ({ type: "function", name: t.name, description: t.description, parameters: t.input_schema }));
  const input: any[] = history.map((m) => ({ role: m.role, content: m.content }));
  for (let step = 0; step < 6; step++) {
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 45_000);
    const r = await fetch("https://api.openai.com/v1/responses", {
      method: "POST", signal: ctl.signal,
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, instructions: SYSTEM(), input, tools, reasoning: { effort: "low" }, max_output_tokens: 2500, store: false, include: ["reasoning.encrypted_content"] }),
    }).finally(() => clearTimeout(timer));
    const j: any = await r.json();
    if (!r.ok) throw new Error(`${model} ${r.status} ${j?.error?.message || ""}`);
    const output: any[] = j.output || [];
    input.push(...output);
    const calls = output.filter((o) => o.type === "function_call");
    if (!calls.length) {
      const txt = j.output_text || output.filter((o) => o.type === "message").flatMap((o) => o.content || []).filter((c: any) => c.type === "output_text").map((c: any) => c.text).join("\n");
      return String(txt || "").trim();
    }
    for (const c of calls) {
      let args = {}; try { args = JSON.parse(c.arguments || "{}"); } catch {}
      input.push({ type: "function_call_output", call_id: c.call_id, output: JSON.stringify(await runTool(c.name, args, transcript, out)) });
    }
  }
  return "Let me connect you with our team so nothing gets missed.";
}

/** Configured AI providers in priority order; each is tried before falling back to built-in mode. */
function providers() {
  const list: { name: string; run: (h: Msg[], o: Reply) => Promise<string> }[] = [];
  const oa = process.env.OPENAI_API_KEY?.trim(), or = process.env.OPENROUTER_API_KEY?.trim(), an = process.env.ANTHROPIC_API_KEY?.trim();
  if (oa) list.push({ name: "openai", run: (h, o) => openaiResponses(oa, process.env.AI_MODEL || "gpt-6.2-sol", h, o) });
  if (an) list.push({ name: "anthropic", run: anthropic });
  if (or) list.push({ name: "openrouter", run: (h, o) => openaiCompat({ url: "https://openrouter.ai/api/v1/chat/completions", key: or, model: process.env.OPENROUTER_MODEL || "openai/gpt-6.2-sol", headers: { "HTTP-Referer": SITE, "X-Title": STORE_NAME } }, h, o) });
  return list;
}

// ---------------- Built-in assistant (no AI key) ----------------
function basic(history: Msg[], form?: any): Reply {
  const q = (history[history.length - 1]?.content || "").toLowerCase();
  const f = storeFacts();
  const all = history.map((m) => m.content).join(" ");
  const num = all.match(/\bVX[A-Z0-9]{6,10}\b/i)?.[0];
  const email = cleanEmails(all)[0];
  if (form?.number && form?.email) {
    const r = lookupOrder(form.number, form.email);
    if (!r.found) return { mode: "basic", text: "I couldn't find an order with that number and email. Please double-check both (the number starts with VX and is in your confirmation email), or I can connect you with our team.", ask: "handoff" };
    return { mode: "basic", order: r, text: `Your order ${r.number} is ${r.status}.${r.tracking ? ` Tracking: ${r.carrier || ""} ${r.tracking}.` : " You'll get a tracking email as soon as it ships."} Anything else I can help with?` };
  }
  const has = (re: RegExp) => re.test(q);
  if (num && email) return basic(history, { number: num, email });
  if (has(/return|exchange|refund|damag|wrong|defect|cancel|change.*(order|address|size)|complain|broken|missing/)) return { mode: "basic", text: "Our team will take care of it personally. Unworn, unwashed items with tags can be returned or exchanged within 14 days of delivery (sizes 4X and up are final sale unless defective). Damaged or wrong items are replaced or refunded at no cost. Share a few details below and the team will reply by email within 1 business day with your return authorization and next steps.", ask: "handoff" };
  if (has(/track|where.*order|order status|my order|package|delivery status|shipped yet|vx[a-z0-9]{4}/)) return { mode: "basic", text: "Happy to check on your order. Please enter your order number (starts with VX) and the email you used at checkout.", ask: undefined, order: { needForm: true } };
  if (has(/ship|deliver|how long|arrive|timeline|when will|days/)) return { mode: "basic", text: f.shipping };
  if (has(/size|fit|chart|measure|xl|small|medium|large|petite|tall/)) return { mode: "basic", text: f.sizing };
  if (has(/embroider|logo|custom|print|monogram|name on/)) return { mode: "basic", text: logoCopyOn() ? "Some pieces come with our own stitched Veroluxus logo, noted on the product page. We don't offer custom embroidery, customer logos or printing. I'd be glad to help you find the right style." : "We don't offer embroidery, logos or custom printing — every piece ships clean and ready to wear. I'd be glad to help you find the right style." };
  if (has(/pay|card|stripe|secure|apple pay|klarna|afterpay/)) return { mode: "basic", text: f.payment };
  if (has(/human|person|agent|someone|contact|email|phone|talk|help me/)) return { mode: "basic", text: "Of course — leave your details and our team will reply by email within 1 business day.", ask: "handoff" };
  if (has(/hi|hello|hey|good (morning|afternoon|evening)/) && q.length < 25) return { mode: "basic", text: "Hello, and welcome to Veroluxus. I can track an order, help with sizing, recommend styles, or connect you with our team. What can I do for you?" };
  const products = searchProducts(q);
  if (products.length) return { mode: "basic", products, text: "Here are a few pieces that match. Tap one to see colors, sizes and the size chart." };
  return { mode: "basic", text: "I want to make sure you get the right answer. I can track an order, help with sizing and shipping, or find products — or our team can reply by email within 1 business day.", ask: "handoff" };
}

const aiDown: Record<string, number> = {};
export async function chat(history: Msg[], form?: any): Promise<Reply> {
  history = history.filter((m) => m && typeof m.content === "string" && m.content.trim()).slice(-16).map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: m.content.slice(0, 2000) }));
  if (form?.handoff) {
    const transcript = history.map((m) => `${m.role === "user" ? "Customer" : "Assistant"}: ${m.content}`).join("\n");
    const r = await handOff(form.handoff, transcript);
    return r.ok ? { mode: "basic", ticket: r.ticket, text: `Thank you — your message is with our team (ref ${r.ticket}). You'll get a confirmation email now and a personal reply within 1 business day.` }
      : { mode: "basic", text: r.note!, ask: "handoff" };
  }
  if (form?.number) return basic(history, form);
  if (!history.length) return { mode: "basic", text: "How can I help?" };
  for (const p of providers()) {
    if ((aiDown[p.name] || 0) > Date.now()) continue;
    const out: Reply = { mode: "ai", text: "" };
    try {
      out.text = await p.run(history, out);
      if (out.text) return out;
    } catch (e: any) {
      console.error(`[support] ${p.name} failed:`, e.message);
      aiDown[p.name] = Date.now() + 5 * 60_000;
      if (out.ticket) return { ...out, text: `Thank you — your request is with our team (ref ${out.ticket}). You'll get a reply by email within 1 business day.` };
    }
  }
  return basic(history);
}
export const aiEnabled = () => providers().map((p) => p.name).join(" + ");
