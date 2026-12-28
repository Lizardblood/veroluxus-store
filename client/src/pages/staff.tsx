import { markOwner } from "@/lib/visits";
import { OrderParts } from "@/components/order-parts";
/** Staff sign-in: orders, tracking and messages only. No costs, pricing, refunds or settings. */
import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Logo } from "@/components/brand";
import { useToast } from "@/hooks/use-toast";
import { money } from "@/lib/store";
import { CARE_EMAIL } from "@shared/seo";

const API_BASE = "__PORT_5000__".startsWith("__") ? "" : "__PORT_5000__";
async function call(key: string, path: string, body?: any) {
  const r = await fetch(`${API_BASE}/api/ember/v1${path}`, { method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.message || "Something went wrong");
  return j;
}
const LABEL: Record<string, string> = { pending_payment: "Awaiting payment", paid: "Paid, not placed yet", placed: "Placed, awaiting tracking", shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled" };
const input = "h-11 rounded-full bg-white/5 ring-1 ring-white/10 px-4 text-sm outline-none focus:ring-[#D4AF37] min-w-0";
const btn = "h-11 px-5 rounded-full text-sm font-semibold disabled:opacity-40";

export default function Staff() {
  const { toast } = useToast();
  const [key, setKey] = useState(""), [f, setF] = useState({ email: "", key: "" });
  const fail = (e: any) => toast({ title: e.message, variant: "destructive" });
  const login = useMutation({
    mutationFn: async () => { if (f.email.trim().toLowerCase() !== CARE_EMAIL) throw new Error("Wrong email or access key"); await call(f.key.trim(), "/me"); },
    onSuccess: () => { markOwner(); setKey(f.key.trim()); }, onError: () => fail(new Error("Wrong email or access key")),
  });
  const orders = useQuery<any>({ queryKey: ["staff-orders", key], enabled: !!key, queryFn: () => call(key, "/orders?limit=100"), refetchInterval: 30000 });
  const msgs = useQuery<any>({ queryKey: ["staff-messages", key], enabled: !!key, queryFn: () => call(key, "/messages?status=open"), refetchInterval: 30000 });
  const act = useMutation({ mutationFn: ({ path, body }: any) => call(key, path, body), onSuccess: () => { orders.refetch(); msgs.refetch(); }, onError: fail });
  if (!key) return (
    <div className="max-w-sm mx-auto py-24 px-4">
      <div className="text-center"><Logo /></div>
      <h1 className="font-display text-lg text-center mt-8">Staff sign-in</h1>
      <form onSubmit={(e) => { e.preventDefault(); login.mutate(); }} className="mt-6 space-y-3">
        <input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="Email" aria-label="Email" autoComplete="username" className={`${input} w-full`} data-testid="input-staff-email" />
        <input type="password" required value={f.key} onChange={(e) => setF({ ...f, key: e.target.value })} placeholder="Access key" aria-label="Access key" autoComplete="current-password" className={`${input} w-full`} data-testid="input-staff-key" />
        <button disabled={login.isPending} className={`${btn} gold-bg w-full`} data-testid="button-staff-login">Sign in</button>
      </form>
    </div>
  );
  const list = (orders.data?.orders || []).filter((o: any) => o.status !== "pending_payment");
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <h1 className="font-display text-xl gold-text">Orders and messages</h1>
      <h2 className="font-semibold mt-8">Open messages ({msgs.data?.messages.length ?? "…"})</h2>
      <div className="divide-y divide-white/10 mt-2">
        {(msgs.data?.messages || []).map((t: any) => (
          <div key={t.id} className="py-4 text-sm"><div className="flex flex-wrap items-center gap-3"><b>{t.name || t.email}</b><span className="text-white/50 text-xs">{t.id}{t.order ? ` · ${t.order}` : ""} · {t.topic}</span>
            <span className="ml-auto flex gap-2"><a href={`mailto:${t.email}?subject=${encodeURIComponent(`Re: your Veroluxus request ${t.id}`)}`} className={`${btn} gold-bg inline-flex items-center`}>Reply</a><button onClick={() => act.mutate({ path: `/messages/${t.id}`, body: { status: "closed" } })} className={`${btn} ring-1 ring-white/20`}>Mark resolved</button></span></div>
            <p className="text-white/75 mt-2 whitespace-pre-line break-words">{t.message}</p></div>
        ))}
        {msgs.data && !msgs.data.messages.length && <p className="py-4 text-sm text-white/50">No open messages.</p>}
      </div>
      <h2 className="font-semibold mt-10">Orders</h2>
      <div className="divide-y divide-white/10 mt-2">
        {list.map((o: any) => <Row key={o.id} o={o} busy={act.isPending} act={(p: string, body: any) => act.mutate({ path: `/orders/${o.number}${p}`, body })} />)}
        {orders.data && !list.length && <p className="py-4 text-sm text-white/50">No orders yet.</p>}
      </div>
    </div>
  );
}
function Row({ o, act, busy }: any) {
  const [t, setT] = useState(""), [c, setC] = useState("USPS"), [n, setN] = useState("");
  const a = o.shipping_address;
  return (
    <div className="py-5 text-sm" data-testid={`staff-order-${o.number}`}>
      <div className="flex flex-wrap justify-between gap-2"><span><b>{o.number}</b> <span className="text-[#F0D278] ml-2">{LABEL[o.status]}</span></span><b>{money(o.totals.total)}{o.totals.refunded > 0 && <span className="text-white/60 font-normal"> · {money(o.totals.refunded)} refunded</span>}</b></div>
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-4 mt-3 text-white/70">
        <ul className="space-y-1">{o.items.map((l: any, i: number) => <li key={i}>{l.qty} × {l.product} <span className="text-white/50">({l.options})</span></li>)}</ul>
        <div className="sm:w-60">{a.name}<br />{a.address1}{a.address2 ? `, ${a.address2}` : ""}<br />{a.city}, {a.state} {a.zip}<br /><span className="text-white/50 break-all">{o.customer.email}</span></div>
      </div>
      {o.shipments && !["pending_payment", "cancelled"].includes(o.status) && (
        <OrderParts busy={busy} rows={o.shipments.map((p: any) => ({ p: { ...p, key: p.supplier + p.origin, order_id: p.supplier_order_id, tracking: p.tracking?.number, carrier: p.tracking?.carrier }, items: p.items.map((l: any) => ({ title: l.product, options: l.options, qty: l.qty })) }))}
          act={(p, action, b) => act({ placed: "/placed", shipped: "/ship", delivered: "/deliver" }[action], { supplier: p.supplier, origin: p.origin, ...(action === "placed" ? { supplier_order_id: b.num } : b) })} />
      )}
      {!o.shipments && o.status === "paid" && <form onSubmit={(e) => { e.preventDefault(); act("/placed", { supplier: "RMF", supplier_order_id: n }); }} className="flex flex-col sm:flex-row gap-2 mt-4"><input aria-label="Supplier order number" value={n} onChange={(e) => setN(e.target.value)} placeholder="Supplier order number (optional)" className={`${input} sm:flex-1`} data-testid="input-staff-supplier" /><button disabled={busy} className={`${btn} gold-bg`} data-testid="button-staff-placed">Mark placed</button></form>}
      {!o.shipments && o.status === "placed" && <form onSubmit={(e) => { e.preventDefault(); act("/ship", { tracking: t, carrier: c }); }} className="flex flex-col sm:flex-row gap-2 mt-4"><select aria-label="Carrier" value={c} onChange={(e) => setC(e.target.value)} className={`${input} [&>option]:bg-[#2B1055]`}>{["USPS", "UPS", "FedEx", "DHL"].map((x) => <option key={x}>{x}</option>)}</select><input required aria-label="Tracking number" value={t} onChange={(e) => setT(e.target.value)} placeholder="Tracking number" className={`${input} sm:flex-1`} /><button disabled={busy} className={`${btn} gold-bg`}>Mark shipped and email customer</button></form>}
      {!o.shipments && o.status === "shipped" && <p className="mt-3 text-white/70">{o.tracking?.carrier} {o.tracking?.number} <button disabled={busy} onClick={() => act("/deliver", {})} className="ml-3 underline underline-offset-4">Mark delivered</button></p>}
    </div>
  );
}
