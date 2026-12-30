import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ALL, BUMP, inAll, isDept, isDigitalItem, type DigitalState } from "@shared/digital";

export type CartLine = { key: string; productId: number; variantId: number; attrs?: Record<string, string>; title: string; variantTitle: string; image: string; price: number; qty: number; /** Display only: the picked color, for the bag thumbnail. */ hex?: string };
type Ctx = {
  lines: CartLine[]; open: boolean; setOpen: (b: boolean) => void;
  add: (l: CartLine, quiet?: boolean) => void; setQty: (key: string, qty: number) => void; clear: () => void;
  count: number; subtotal: number;
  /** Clothing only: the part of the bag the free-shipping offer applies to. */
  wear: number;
};
const BAG = "vx_bag";
const CartCtx = createContext<Ctx>(null as any);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [open, setOpen] = useState(false);
  // The bag is saved in this browser, so reloading or returning from payment doesn't empty it.
  const loaded = useRef(false);
  useEffect(() => { try { const s = JSON.parse(localStorage.getItem(BAG) || "[]"); if (Array.isArray(s) && s.length) setLines((p) => (p.length ? p : s.filter((l) => l?.key && l.productId && l.qty > 0 && typeof l.price === "number"))); } catch {} }, []);
  useEffect(() => { if (!loaded.current) { loaded.current = true; return; } try { localStorage.setItem(BAG, JSON.stringify(lines)); } catch {} }, [lines]);
  const add = (l: CartLine, quiet?: boolean) => {
    setLines((prev) => {
      // A download is bought once. The checkout add-on is the same kit, so the two never sit in the bag together.
      if (isDigitalItem(l.productId, l.variantId) && prev.some((p) => p.key === l.key || (l.productId === BUMP.id && p.productId === BUMP.id && isDigitalItem(p.productId, p.variantId)))) return prev;
      // The All-Specialty Bundle replaces the downloads it already contains.
      if (l.productId === ALL.id) return [...prev.filter((p) => !inAll(p.productId, p.variantId)), l];
      if (inAll(l.productId, l.variantId) && prev.some((p) => p.productId === ALL.id)) return prev;
      const ex = prev.find((p) => p.key === l.key);
      return ex ? prev.map((p) => (p.key === l.key ? { ...p, qty: Math.min(50, p.qty + l.qty) } : p)) : [...prev, l];
    });
    if (!quiet) setOpen(true);
  };
  /** The $19 add-on belongs to an order we ship, so it leaves with the last shipped item. */
  const tidy = (list: CartLine[]) => (list.some((p) => !isDigitalItem(p.productId, p.variantId)) ? list : list.filter((p) => !(p.productId === BUMP.id && p.variantId === BUMP.v)));
  const setQty = (key: string, qty: number) =>
    setLines((prev) => (qty <= 0 ? tidy(prev.filter((p) => p.key !== key)) : prev.map((p) => (p.key === key ? { ...p, qty: Math.min(50, qty) } : p))));
  const clear = () => setLines([]);
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const subtotal = Math.round(lines.reduce((s, l) => s + l.qty * l.price, 0) * 100) / 100;
  const wear = Math.round(lines.reduce((s, l) => s + (isDept(l.productId) ? 0 : l.qty * l.price), 0) * 100) / 100;
  return <CartCtx.Provider value={{ wear, lines, open, setOpen, add, setQty, clear, count, subtotal }}>{children}</CartCtx.Provider>;
}
export const useCart = () => useContext(CartCtx);
export const money = (n: number) => `$${n.toFixed(2)}`;

export type Card = { id: number; handle: string; title: string; category: string; audience: string; fabric: string; image: string; image2: string | null; price: number; available: boolean; trending: boolean; isNew: boolean };
export type Config = { storeName: string; livepayments: boolean; freeShipOver: number; shippingFee: number; metaPixelId?: string | null; offDuty?: { live: boolean; returns: string | null }; digital?: DigitalState };

/** Shopify CDN: request a sized rendition so images are crisp (2x) but light. */
export function img(src: string, w: number) {
  if (!src) return src;
  return src.includes("cdn.shopify.com") || src.includes("/media/") ? `${src}${src.includes("?") ? "&" : "?"}width=${w}` : src;
}
