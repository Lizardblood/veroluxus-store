/** Preview copy of the store. On only when STAGING=1: hidden from search engines, never talks to IndexNow, and borrows the
 *  public Off-Duty listings from the live shop because their drafts live in the production database, which staging never touches. */
import type { Express } from "express";
import { sqlite } from "./db";
import { bumpCatalog } from "./catalog";
import { OFF_DUTY } from "@shared/offduty";

export const STAGING = process.env.STAGING === "1";
export function stagingHeaders(app: Express) { if (STAGING) app.use((_q, r, n) => { r.setHeader("X-Robots-Tag", "noindex, nofollow"); n(); }); }
export async function stagingOffDuty() {
  if (!STAGING) return;
  for (let id = 900001; id <= 900012; id++) try {
    const p: any = await (await fetch(`https://www.veroluxus.com/api/products/${id}`, { signal: AbortSignal.timeout(20_000) })).json();
    if (!p?.id) continue;
    const row: Record<string, unknown> = {
      id, handle: p.handle, title: p.title, body: p.body, product_type: OFF_DUTY, category: OFF_DUTY, audience: p.audience, fabric: p.fabric, options: JSON.stringify(p.options), variants: JSON.stringify(p.variants.map((v: any) => ({ cost: 0, sku: null, rawTitle: "Default Title", ...v }))),
      images: JSON.stringify(p.images), min_price: p.price, min_cost: 0, available: p.available ? 1 : 0, rmf_rank: null, is_new: 0, rmf_created: null, synced_at: new Date().toISOString(), img_ok: 1, choices: JSON.stringify(p.choices.map((c: any) => ({ ...c, values: c.values.map((v: any) => ({ addPrice: 0, addCost: 0, ...v })) }))), details: JSON.stringify(p.details),
    };
    const k = Object.keys(row); sqlite.prepare(`INSERT OR REPLACE INTO products (${k.join(",")}) VALUES (${k.map((c) => "@" + c).join(",")})`).run(row);
  } catch (e: any) { console.error("[staging] off-duty", id, e.message); }
  bumpCatalog();
}
