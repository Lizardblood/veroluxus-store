/** Meta Pixel + Conversions API. The browser pixel fires PageView/ViewContent/AddToCart/InitiateCheckout/Purchase;
 *  the server repeats Purchase through the Conversions API (same event_id, so Meta de-duplicates) when a token is set. */
import crypto from "node:crypto";
import { getSetting } from "./db";

export const pixelId = () => (process.env.META_PIXEL_ID || getSetting("meta_pixel_id", "")).trim();
export const capiReady = () => !!(pixelId() && process.env.META_CAPI_TOKEN?.trim());
const h = (v?: string | null) => (v ? crypto.createHash("sha256").update(v.trim().toLowerCase()).digest("hex") : undefined);

export async function capiPurchase(o: any, ctx: Record<string, string> = {}) {
  if (!capiReady()) return { ok: false, skipped: true };
  const [fn, ...rest] = String(o.name || "").trim().split(/\s+/);
  const phone = String(o.phone || "").replace(/\D/g, "");
  const user_data: Record<string, any> = {
    em: [h(o.email)], ph: phone ? [h(phone.length === 10 ? "1" + phone : phone)] : undefined,
    fn: [h(fn)], ln: rest.length ? [h(rest.join(" "))] : undefined,
    ct: [h(String(o.city || "").replace(/\s+/g, ""))], st: [h(o.state)], zp: [h(String(o.zip || "").slice(0, 5))], country: [h("us")],
    external_id: [h(o.email)],
    client_ip_address: ctx.ip || undefined, client_user_agent: ctx.ua || undefined, fbp: ctx.fbp || undefined, fbc: ctx.fbc || undefined,
  };
  Object.keys(user_data).forEach((k) => user_data[k] === undefined && delete user_data[k]);
  const items = o.items || [];
  const body = {
    data: [{
      event_name: "Purchase", event_time: Math.floor(Date.now() / 1000), event_id: o.number, action_source: "website",
      event_source_url: (process.env.SITE_URL || "https://www.veroluxus.com") + "/#/order/" + o.number, user_data,
      custom_data: {
        currency: "USD", value: Number(o.subtotal), order_id: o.number, content_type: "product", num_items: items.reduce((s: number, l: any) => s + l.qty, 0),
        content_ids: Array.from(new Set(items.map((l: any) => String(l.productId)))),
        contents: items.map((l: any) => ({ id: String(l.productId), quantity: l.qty, item_price: l.price })),
      },
    }],
    ...(process.env.META_TEST_EVENT_CODE ? { test_event_code: process.env.META_TEST_EVENT_CODE } : {}),
  };
  try {
    const r = await fetch(`https://graph.facebook.com/v21.0/${pixelId()}/events?access_token=${encodeURIComponent(process.env.META_CAPI_TOKEN!.trim())}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const j: any = await r.json().catch(() => ({}));
    return r.ok ? { ok: true } : { ok: false, error: j?.error?.message || String(r.status) };
  } catch (e: any) { return { ok: false, error: e.message }; }
}
