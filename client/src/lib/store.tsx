import { createContext, useContext, useState, type ReactNode } from "react";

export type CartLine = { productId: number; variantId: number; title: string; variantTitle: string; image: string; price: number; qty: number };
type Ctx = {
  lines: CartLine[]; open: boolean; setOpen: (b: boolean) => void;
  add: (l: CartLine) => void; setQty: (variantId: number, qty: number) => void; clear: () => void;
  count: number; subtotal: number;
};
const CartCtx = createContext<Ctx>(null as any);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [open, setOpen] = useState(false);
  const add = (l: CartLine) => {
    setLines((prev) => {
      const ex = prev.find((p) => p.variantId === l.variantId);
      return ex ? prev.map((p) => (p.variantId === l.variantId ? { ...p, qty: Math.min(50, p.qty + l.qty) } : p)) : [...prev, l];
    });
    setOpen(true);
  };
  const setQty = (variantId: number, qty: number) =>
    setLines((prev) => (qty <= 0 ? prev.filter((p) => p.variantId !== variantId) : prev.map((p) => (p.variantId === variantId ? { ...p, qty: Math.min(50, qty) } : p))));
  const clear = () => setLines([]);
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const subtotal = Math.round(lines.reduce((s, l) => s + l.qty * l.price, 0) * 100) / 100;
  return <CartCtx.Provider value={{ lines, open, setOpen, add, setQty, clear, count, subtotal }}>{children}</CartCtx.Provider>;
}
export const useCart = () => useContext(CartCtx);
export const money = (n: number) => `$${n.toFixed(2)}`;

export type Card = { id: number; handle: string; title: string; category: string; audience: string; fabric: string; image: string; image2: string | null; price: number; available: boolean; trending: boolean; isNew: boolean };
export type Config = { storeName: string; livepayments: boolean; freeShipOver: number; shippingFee: number };

/** Shopify CDN: request a sized rendition so images are crisp (2x) but light. */
export function img(src: string, w: number) {
  if (!src) return src;
  return src.includes("cdn.shopify.com") ? `${src}${src.includes("?") ? "&" : "?"}width=${w}` : src;
}
