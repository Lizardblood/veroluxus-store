/** Orders with Off-Duty items are fulfilled in parts: scrubs from RMF, printed items from Tapstitch (US and international apart,
 *  because they travel in separate packages). Orders with scrubs only never use this file's part records. */
export type Part = { key: string; supplier: "RMF" | "Tapstitch"; origin: "US" | "INTL"; status: "paid" | "placed" | "shipped" | "delivered"; order_id: string | null; tracking: string | null; carrier: string | null };
export const isTap = (l: any) => l.supplier === "Tapstitch";
export const hasTap = (o: any): boolean => o.items.some(isTap);
export const rmfLines = (o: any): any[] => o.items.filter((l: any) => !isTap(l));
const keyOf = (l: any) => (isTap(l) ? `Tapstitch-${l.origin}` : "RMF");
export const partLines = (o: any, key: string): any[] => o.items.filter((l: any) => keyOf(l) === key);
export function partsOf(o: any): Part[] {
  if (!hasTap(o)) return [];
  if (o.parts?.length) return o.parts;
  return Array.from(new Set<string>(o.items.map(keyOf))).sort().map((key) => ({ key, supplier: key === "RMF" ? "RMF" : "Tapstitch", origin: key.endsWith("INTL") ? "INTL" : "US", status: "paid", order_id: null, tracking: null, carrier: null }));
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
