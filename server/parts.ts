import type { Maker } from "@shared/digital";
/** Orders with Off-Duty or Digital & Print items are fulfilled in parts: scrubs from RMF, printed garments from Tapstitch (US and international
 *  apart, because they travel in separate packages), printed kits, pads and cards from their own printers. Orders with scrubs only never use
 *  this file's part records. Downloads are never a part: there is nothing to ship. */
export type Part = { key: string; supplier: "RMF" | "Tapstitch" | Maker; origin: "US" | "INTL"; status: "paid" | "placed" | "shipped" | "delivered"; order_id: string | null; tracking: string | null; carrier: string | null };
export const isTap = (l: any) => l.supplier === "Tapstitch";
/** Digital & Print lines: `files` are downloads, `comps` are what a printer makes (a bundle has several). */
export const isDigital = (l: any) => l.supplier === "Digital";
export const isPrint = (l: any) => !!l.comps;
const isRmf = (l: any) => !isTap(l) && !isDigital(l) && !isPrint(l);
/** The order moves in parts: it holds something from a supplier other than RMF. */
export const hasTap = (o: any): boolean => o.items.some((l: any) => isTap(l) || isPrint(l));
export const rmfLines = (o: any): any[] => o.items.filter(isRmf);
const keysOf = (l: any): string[] => (isPrint(l) ? Array.from(new Set<string>(l.comps.map((c: any) => c.supplier))) : isDigital(l) ? [] : [isTap(l) ? `Tapstitch-${l.origin}` : "RMF"]);
/** What travels in one part. A bundle shows only the pieces that printer makes. */
export const partLines = (o: any, key: string): any[] => o.items.flatMap((l: any) => (!keysOf(l).includes(key) ? [] : isPrint(l) ? l.comps.filter((c: any) => c.supplier === key).map((c: any) => ({ ...l, title: c.title, variantTitle: "printed", rawVariant: c.sku, sku: c.sku, qty: c.qty * l.qty, price: 0 })) : [l]));
export function partsOf(o: any): Part[] {
  if (!hasTap(o)) return [];
  if (o.parts?.length) return o.parts;
  return Array.from(new Set<string>(o.items.flatMap(keysOf))).sort().map((key) => ({ key, supplier: key.startsWith("Tapstitch") ? "Tapstitch" : (key as Part["supplier"]), origin: key.endsWith("INTL") ? "INTL" : "US", status: "paid", order_id: null, tracking: null, carrier: null }));
}
const STAGE = ["paid", "placed", "shipped", "delivered"] as const;
/** The order moves on only when every part has. */
export const orderStage = (parts: Part[]) => STAGE[Math.min(...parts.map((p) => STAGE.indexOf(p.status)))];

/** Printed-item supplier shipping: the dearest first item per origin, then the extra-item rate for the rest. */
export function tapShipping(lines: any[]) {
  let sum = 0;
  for (const origin of ["US", "INTL"]) {
    const units = lines.filter((l) => isTap(l) && l.origin === origin).flatMap((l) => Array.from({ length: l.qty }, () => l.supplierShipping as [number, number])).sort((a, b) => b[0] - a[0]);
    units.forEach((u, i) => { sum += i ? u[1] : u[0]; });
  }
  return Math.round(sum * 100) / 100;
}
export const tapCost = (lines: any[]) => { const t = lines.filter(isTap); return t.length ? t.reduce((s, l) => s + l.cost * l.qty, 0) + tapShipping(t) : 0; };
