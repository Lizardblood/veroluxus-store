import { showTitle } from "@shared/seo";
import { useState } from "react";

type Part = { key: string; supplier: string; origin: string; status: string; order_id: string | null; tracking: string | null; carrier: string | null };
type Item = { title: string; options: string; qty: number; design?: string | null };
const LABEL: Record<string, string> = { paid: "To place", placed: "Placed", shipped: "Shipped", delivered: "Delivered" };
const input = "h-11 min-w-0 rounded-xl bg-[#2B1055] ring-1 ring-white/15 px-3.5 text-sm outline-none focus:ring-[#D4AF37]";
const gold = "gold-bg h-11 px-5 rounded-full font-semibold text-sm disabled:opacity-40 shrink-0";

function PartRow({ p, items, act, busy, cartUrl }: { p: Part; items: Item[]; act: (action: "placed" | "shipped" | "delivered", b: Record<string, string>) => void; busy: boolean; cartUrl?: string | null }) {
  const [num, setNum] = useState(""), [trk, setTrk] = useState(""), [c, setC] = useState("USPS");
  const name = p.supplier === "RMF" ? "RMF scrubs" : p.supplier === "Lulu" ? "Lulu, printed kits" : p.supplier === "Printful" ? "Printful, pads" : p.supplier === "ScrubPocket" ? "Scrub Pocket, badge cards" : `Tapstitch${p.origin === "INTL" ? ", international" : ", US"}`;
  return (
    <div className="py-4 border-t border-white/10 text-sm" data-testid={`part-${p.key}`}>
      <div className="flex justify-between gap-3"><b>{name}</b><span className="text-[#F0D278]">{LABEL[p.status]}</span></div>
      <ul className="mt-1.5 text-white/65 space-y-0.5">{items.map((l, i) => <li key={i}>{l.qty} × {showTitle(l.title)} <span className="text-white/50">({l.options}{l.design ? `, design ${l.design}` : ""})</span></li>)}</ul>
      {p.order_id && <p className="mt-1.5 text-white/60 break-all">Supplier order {p.order_id}</p>}
      {p.status === "paid" && (
        <form onSubmit={(e) => { e.preventDefault(); act("placed", { num: num.trim() }); }} className="mt-3 flex flex-col sm:flex-row gap-2">
          {p.supplier === "RMF" && cartUrl && <a href={cartUrl} target="_blank" rel="noreferrer" className={`${gold} inline-flex items-center justify-center`}>Open RMF cart</a>}
          <input required aria-label={`${name} order number`} value={num} onChange={(e) => setNum(e.target.value)} placeholder="Supplier order number" className={`${input} shrink-0 sm:shrink sm:flex-1`} />
          <button disabled={busy || !num.trim()} className="h-11 px-5 rounded-full ring-1 ring-white/20 hover:ring-[#D4AF37] disabled:opacity-40 shrink-0">Mark placed</button>
        </form>
      )}
      {p.status === "placed" && (
        <form onSubmit={(e) => { e.preventDefault(); act("shipped", { tracking: trk.trim(), carrier: c }); }} className="mt-3 flex flex-col sm:flex-row gap-2">
          <select aria-label="Carrier" value={c} onChange={(e) => setC(e.target.value)} className={`${input} shrink-0`}>{["USPS", "UPS", "FedEx", "DHL"].map((x) => <option key={x}>{x}</option>)}</select>
          <input required aria-label={`${name} tracking number`} value={trk} onChange={(e) => setTrk(e.target.value)} placeholder="Tracking number" className={`${input} shrink-0 sm:shrink sm:flex-1`} />
          <button disabled={busy || !trk.trim()} className={gold}>Mark shipped & email customer</button>
        </form>
      )}
      {p.tracking && <p className="mt-1.5 text-white/60 break-all">{p.carrier} {p.tracking}{p.status === "shipped" && <button disabled={busy} onClick={() => act("delivered", {})} className="ml-3 underline underline-offset-4">Mark delivered</button>}</p>}
    </div>
  );
}
/** Orders with Off-Duty items: one row per supplier package. */
export function OrderParts({ rows, ...rest }: { rows: { p: Part; items: Item[] }[]; act: (p: Part, action: "placed" | "shipped" | "delivered", b: Record<string, string>) => void; busy: boolean; cartUrl?: string | null }) {
  return <div className="mt-4">{rows.map(({ p, items }) => <PartRow key={p.key + p.status} p={p} items={items} busy={rest.busy} cartUrl={rest.cartUrl} act={(a, b) => rest.act(p, a, b)} />)}</div>;
}
