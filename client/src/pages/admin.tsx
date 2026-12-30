import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, RefreshCw, AlertTriangle, Check, Copy } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { money, img } from "@/lib/store";
import { Logo } from "@/components/brand";
import { EmberCard, CommunityCard } from "@/components/admin-extras";
import { OffDutyCard } from "@/components/admin-offduty";
import { DigitalCard } from "@/components/admin-digital";
import { TrafficCard } from "@/components/admin-traffic";
import { markOwner } from "@/lib/visits";
import { OrderParts } from "@/components/order-parts";
import { useToast } from "@/hooks/use-toast";

const API_BASE = "__PORT_5000__".startsWith("__") ? "" : "__PORT_5000__";
async function adminFetch(key: string, method: string, url: string, body?: any) {
  const r = await fetch(`${API_BASE}${url}`, { method, headers: { "Content-Type": "application/json", "x-admin-key": key }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.message || r.statusText);
  return j;
}
const STATUS: Record<string, string> = { paid: "To place", placed: "Placed at RMF", shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled" };
const COLOR: Record<string, string> = { paid: "gold-bg", placed: "bg-[#2B1055] text-white", shipped: "bg-emerald-600/80 text-white", delivered: "bg-white/15", cancelled: "bg-red-900/60" };

export default function Admin() {
  const [key, setKey] = useState("");
  const [input, setInput] = useState("");
  const [tab, setTab] = useState("paid");
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const login = useMutation({
    mutationFn: async () => (await apiRequest("POST", "/api/admin/login", { key: input })).json(),
    onSuccess: () => { markOwner(); setKey(input); }, onError: () => toast({ title: "Wrong password", variant: "destructive" }),
  });
  const { data, refetch, isFetching } = useQuery<any>({ queryKey: ["admin", key], enabled: !!key, queryFn: () => adminFetch(key, "GET", "/api/admin/overview"), refetchInterval: 30000 });
  const act = useMutation({
    mutationFn: ({ id, ...b }: any) => adminFetch(key, "POST", `/api/admin/orders/${id}`, b),
    onSuccess: () => refetch(), onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });
  const sync = useMutation({ mutationFn: () => adminFetch(key, "POST", "/api/admin/sync"), onSuccess: (r) => { toast({ title: `Catalog synced: ${r.count} products` }); refetch(); queryClient.invalidateQueries(); }, onError: (e: any) => toast({ title: "Sync failed", description: e.message, variant: "destructive" }) });
  const [pr, setPr] = useState<any>(null);
  const savePricing = useMutation({ mutationFn: () => adminFetch(key, "POST", "/api/admin/pricing", pr), onSuccess: () => { toast({ title: "Prices updated across the catalog" }); refetch(); queryClient.invalidateQueries(); } });

  if (!key) return (
    <div className="max-w-sm mx-auto py-24 px-4">
      <div className="text-center"><Logo /></div>
      <h1 className="font-display text-lg text-center mt-8">Owner dashboard</h1>
      <form onSubmit={(e) => { e.preventDefault(); login.mutate(); }} className="mt-6 space-y-3">
        <input type="password" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Owner password" className="w-full h-12 rounded-xl bg-white/5 ring-1 ring-white/10 px-4 text-sm outline-none focus:ring-[#D4AF37]" data-testid="input-admin-password" />
        <button className="gold-bg w-full h-12 rounded-full font-semibold" data-testid="button-admin-login">Sign in</button>
      </form>
    </div>
  );
  if (!data) return <div className="py-24 text-center text-white/50">Loading…</div>;
  const p = pr || data.pricing;
  const orders = data.orders.filter((o: any) => tab === "all" || o.status === tab);
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-xl gold-text">Owner dashboard</h1>
        <button onClick={() => refetch()} className="text-sm text-white/60 inline-flex items-center gap-1.5 hover:text-white" data-testid="button-refresh"><RefreshCw size={14} className={isFetching ? "animate-spin" : ""} /> Refresh</button>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mt-6">
        {[["Orders to place", data.stats.toPlace, true], ["Awaiting shipment", data.stats.inTransit], ["Revenue", money(data.stats.revenue)], ["Est. profit", money(data.stats.profit)], ["Live products", data.stats.products]].map(([l, v, hi]: any) => (
          <div key={l} className={`rounded-xl p-4 ring-1 ${hi && v ? "ring-[#D4AF37] bg-[#D4AF37]/10" : "ring-white/10 bg-white/[.03]"}`}><div className="text-xs text-white/55">{l}</div><div className="text-xl font-semibold mt-1" data-testid={`stat-${l}`}>{v}</div></div>
        ))}
      </div>

      <TrafficCard adminKey={key} adminFetch={adminFetch} />

      <div className="flex gap-2 mt-8 overflow-x-auto">
        {[["paid", "To place"], ["placed", "Placed"], ["shipped", "Shipped"], ["all", "All"]].map(([v, l]) => (
          <button key={v} onClick={() => setTab(v)} className={`px-4 h-9 rounded-full text-sm ring-1 whitespace-nowrap ${tab === v ? "gold-bg ring-transparent font-semibold" : "ring-white/15 text-white/70"}`} data-testid={`tab-${v}`}>{l}</button>
        ))}
      </div>
      <div className="mt-4 space-y-4">
        {!orders.length && <div className="rounded-xl ring-1 ring-white/10 p-10 text-center text-white/50 text-sm">{tab === "paid" ? "Nothing to place. New paid orders appear here automatically." : "No orders here yet."}</div>}
        {orders.map((o: any) => <OrderRow key={o.id} o={o} act={(b: any) => act.mutate({ id: o.id, ...b })} busy={act.isPending} />)}
      </div>

      <SupportInbox adminKey={key} />

      <div className="grid md:grid-cols-2 gap-4 mt-12">
        <div className="rounded-2xl ring-1 ring-white/10 p-5">
          <div className="font-display text-sm tracking-[0.15em] text-[#D4AF37]">CATALOG SYNC</div>
          <p className="text-sm text-white/60 mt-2">Products, prices and stock refresh from RMF automatically every 6 hours.</p>
          <p className="text-xs text-white/45 mt-2">Last: {data.lastSync ? `${new Date(data.lastSync.at).toLocaleString()} · ${data.lastSync.count} products · ${data.lastSync.source}` : "never"}</p>
          {data.lastSyncError && <p className="text-xs text-amber-400/80 mt-1">Last error {new Date(data.lastSyncError.at).toLocaleString()}: {data.lastSyncError.error}</p>}
          <button onClick={() => sync.mutate()} disabled={sync.isPending} className="mt-4 h-10 px-5 rounded-full ring-1 ring-white/20 text-sm inline-flex items-center gap-2 hover:ring-[#D4AF37]" data-testid="button-sync"><RefreshCw size={14} className={sync.isPending ? "animate-spin" : ""} /> Sync now</button>
        </div>
        <div className="rounded-2xl ring-1 ring-white/10 p-5">
          <div className="font-display text-sm tracking-[0.15em] text-[#D4AF37]">PRICING RULES</div>
          <div className="grid grid-cols-2 gap-3 mt-3">
            {[["multiplier", "Markup × RMF cost"], ["minMargin", "Min. markup $"], ["shippingFee", "Customer shipping $"], ["freeShipOver", "Free shipping over $"], ["logoCost", "RMF logo cost per placement $"]].map(([k, l]) => (
              <label key={k} className="text-xs text-white/55">{l}<input type="number" step="0.01" value={p[k]} onChange={(e) => setPr({ ...p, [k]: Number(e.target.value) })} className="mt-1 w-full h-10 rounded-lg bg-white/5 ring-1 ring-white/10 px-3 text-sm text-white outline-none" data-testid={`input-${k}`} /></label>
            ))}
          </div>
          <button onClick={() => savePricing.mutate()} disabled={!pr} className="mt-4 h-10 px-5 rounded-full gold-bg text-sm font-semibold disabled:opacity-40" data-testid="button-save-pricing">Apply to all products</button>
        </div>
      </div>
      <EmberCard adminKey={key} adminFetch={adminFetch} />
      <OffDutyCard adminKey={key} adminFetch={adminFetch} />
      <DigitalCard adminKey={key} adminFetch={adminFetch} />
      <CommunityCard adminKey={key} adminFetch={adminFetch} />
      <MetaPixel adminKey={key} m={data.marketing} onSaved={refetch} />
      <SearchVisibility adminKey={key} />
      <div className="rounded-2xl ring-1 ring-white/10 p-5 mt-4 text-sm">
        <div className="font-display text-sm tracking-[0.15em] text-[#D4AF37]">CONNECTIONS</div>
        <div className="flex flex-wrap gap-x-8 gap-y-2 mt-3">
          {[["Meta Pixel", data.integrations.meta], ["Stripe payments", data.integrations.stripe], ["Customer emails", data.integrations.email], ["New-order alerts to you", data.integrations.ownerEmail]].map(([l, on]: any) => (
            <span key={l} className="inline-flex items-center gap-2">{on ? <Check size={15} className="text-emerald-400" /> : <AlertTriangle size={15} className="text-amber-400" />}{l}: {on ? "on" : "not connected"}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

function SupportInbox({ adminKey }: { adminKey: string }) {
  const [show, setShow] = useState<"open" | "closed">("open");
  const [openId, setOpenId] = useState<string | null>(null);
  const { data, refetch } = useQuery<any>({ queryKey: ["tickets", adminKey], queryFn: () => adminFetch(adminKey, "GET", "/api/admin/tickets"), refetchInterval: 30000 });
  const set = useMutation({ mutationFn: ({ id, status }: any) => adminFetch(adminKey, "POST", `/api/admin/tickets/${id}`, { status }), onSuccess: () => refetch() });
  const list = (data?.tickets || []).filter((t: any) => t.status === show);
  const openCount = (data?.tickets || []).filter((t: any) => t.status === "open").length;
  return (
    <div className="rounded-2xl ring-1 ring-white/10 p-5 mt-12" data-testid="section-support">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="font-display text-sm tracking-[0.15em] text-[#D4AF37]">CUSTOMER SUPPORT {openCount > 0 && <span className="ml-2 gold-bg text-[11px] px-2 py-0.5 rounded-full font-sans tracking-normal">{openCount} open</span>}</div>
        <div className="flex items-center gap-3 text-xs">
          <span className="text-white/55">Chat assistant: {data?.ai ? <b className="text-emerald-400">AI on ({data.ai})</b> : <b className="text-amber-300">built-in mode</b>}</span>
          {(["open", "closed"] as const).map((v) => <button key={v} onClick={() => setShow(v)} className={`px-3 h-8 rounded-full ring-1 capitalize ${show === v ? "gold-bg ring-transparent font-semibold" : "ring-white/15 text-white/70"}`}>{v}</button>)}
        </div>
      </div>
      <p className="text-xs text-white/45 mt-2">Requests the chat assistant handed to you. Each one is also emailed to you; reply to that email to answer the customer directly.</p>
      <div className="mt-3 divide-y divide-white/[0.06]">
        {!list.length && <div className="py-6 text-center text-sm text-white/45">{show === "open" ? "No open requests." : "Nothing closed yet."}</div>}
        {list.map((t: any) => (
          <div key={t.id} className="py-3 text-sm">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <b>{t.name || t.email}</b><span className="text-white/45 text-xs">{t.id} · {new Date(t.at).toLocaleString()}{t.order ? ` · ${t.order}` : ""}</span>
              <div className="ml-auto flex gap-2">
                <a href={`mailto:${t.email}?subject=${encodeURIComponent(`Re: your Veroluxus request ${t.id}`)}`} className="h-8 px-3 rounded-full gold-bg text-xs font-semibold inline-flex items-center">Reply</a>
                <button onClick={() => set.mutate({ id: t.id, status: t.status === "open" ? "closed" : "open" })} className="h-8 px-3 rounded-full ring-1 ring-white/20 text-xs">{t.status === "open" ? "Mark resolved" : "Reopen"}</button>
              </div>
            </div>
            <p className="text-white/75 mt-1.5 whitespace-pre-line">{t.message}</p>
            <button onClick={() => setOpenId(openId === t.id ? null : t.id)} className="text-xs text-white/45 underline underline-offset-4 mt-1">{openId === t.id ? "Hide chat" : "View chat"}</button>
            {openId === t.id && <pre className="mt-2 text-xs text-white/60 whitespace-pre-wrap bg-white/[0.03] rounded-lg p-3 max-h-64 overflow-y-auto font-sans">{t.transcript || "—"}</pre>}
          </div>
        ))}
      </div>
    </div>
  );
}

function OrderRow({ o, act, busy }: any) {
  const [rmf, setRmf] = useState(o.rmf_order || "");
  const [trk, setTrk] = useState(o.tracking || "");
  const [carrier, setCarrier] = useState(o.carrier || "USPS");
  const [copied, setCopied] = useState(false);
  const addr = !o.address1 ? `${o.name}\nDownloads only, nothing to ship` : `${o.name}\n${o.address1}${o.address2 ? ", " + o.address2 : ""}\n${o.city}, ${o.state} ${o.zip}\n${o.phone || ""}`.trim();
  return (
    <div className="rounded-2xl ring-1 ring-white/10 bg-white/[.02] p-5" data-testid={`order-${o.number}`}>
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <div className="flex items-center gap-3"><span className="font-semibold">{o.number}</span><span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${COLOR[o.status]}`}>{STATUS[o.status]}</span>{o.payment_mode === "test" && <span className="text-[11px] text-[#F0D278]">preview</span>}</div>
        <div className="text-sm"><span className="text-white/50">Collected</span> <b>{money(o.total)}</b> <span className="text-white/50 ml-3">Cost est.</span> {money(o.est_cost)} <span className="text-emerald-400 ml-2">+{money(o.total - o.est_cost)}</span></div>
      </div>
      {o.issues.length > 0 && <div className="mt-3 rounded-lg bg-amber-500/10 ring-1 ring-amber-500/30 p-3 text-sm text-amber-200 space-y-1">{o.issues.map((i: string) => <div key={i} className="flex gap-2"><AlertTriangle size={15} className="shrink-0 mt-0.5" />{i}</div>)}</div>}
      <div className="grid md:grid-cols-[1fr_auto] gap-5 mt-4">
        <div className="space-y-2">
          {o.items.map((l: any, i: number) => (
            <div key={i} className="flex gap-3 text-sm items-center">
              <img src={img(l.image, 120)} alt="" className="w-10 h-12 rounded bg-white object-contain" />
              <div className="flex-1 min-w-0"><div className="line-clamp-1">{l.title}</div><div className="text-xs text-white/50">{l.variantTitle} · Qty {l.qty} · {l.supplier || "RMF"} {money(l.cost)}</div></div>
            </div>
          ))}
        </div>
        <div className="text-sm text-white/70 whitespace-pre-line md:w-60 relative">
          {addr}
          <button onClick={() => { navigator.clipboard?.writeText(addr); setCopied(true); setTimeout(() => setCopied(false), 1500); }} className="absolute top-0 right-0 text-white/40 hover:text-white" aria-label="Copy address">{copied ? <Check size={14} /> : <Copy size={14} />}</button>
          <div className="text-xs text-white/40 mt-1">{o.email}</div>
        </div>
      </div>
      {o.parts && !["pending_payment", "cancelled"].includes(o.status) && (
        <OrderParts busy={busy} cartUrl={o.rmf_cart_url} rows={o.parts.map((p: any) => ({ p, items: o.items.flatMap((l: any) => (l.comps ? l.comps.map((c: any) => ({ ...c, qty: c.qty * l.qty, rawVariant: `file ${c.sku}`, key: c.supplier })) : [{ ...l, key: l.supplier === "Digital" ? "" : l.supplier ? `Tapstitch-${l.origin}` : "RMF" }])).filter((l: any) => l.key === p.key).map((l: any) => ({ title: l.title, options: l.supplier ? l.rawVariant : l.variantTitle, qty: l.qty, design: l.designRef })) }))}
          act={(p, action, b) => act({ action, part: p.key, rmfOrder: b.num, tracking: b.tracking, carrier: b.carrier })} />
      )}
      {!o.parts && o.status === "paid" && (
        <div className="mt-5 pt-4 border-t border-white/10 flex flex-col sm:flex-row gap-3 sm:items-center">
          <a href={o.rmf_cart_url} target="_blank" rel="noreferrer" className="gold-bg h-11 px-5 rounded-full font-semibold text-sm inline-flex items-center justify-center gap-2" data-testid={`button-place-rmf-${o.number}`}>1. Open prefilled RMF cart <ExternalLink size={15} /></a>
          <input value={rmf} onChange={(e) => setRmf(e.target.value)} placeholder="RMF order # (required)" data-testid={`input-rmf-order-${o.number}`} className="h-11 rounded-full bg-white/5 ring-1 ring-white/10 px-4 text-sm outline-none shrink-0 sm:shrink sm:flex-1" />
          <button onClick={() => act({ action: "placed", rmfOrder: rmf })} disabled={busy || !rmf.trim()} title="Saves the RMF order #. Nothing is sent to RMF." className="h-11 px-5 rounded-full ring-1 ring-white/20 text-sm hover:ring-[#D4AF37]" data-testid={`button-mark-placed-${o.number}`}>2. Mark placed</button>
          <button onClick={() => act({ action: "recheck" })} className="text-xs text-white/50 hover:text-white">Re-check stock</button>
        </div>
      )}
      {!o.parts && o.status === "placed" && (
        <div className="mt-5 text-xs text-white/50 flex flex-wrap items-center gap-3">
          <span>RMF #{o.rmf_order || "—"} · {o.log.some((l: any) => /Drop-ship email sent/.test(l.msg)) ? "Drop-ship email sent to RMF" : o.log.some((l: any) => /^Placed with supplier.* by Ember$/.test(l.msg)) ? "Placed by Ember" : "Placed by you"}</span>
          <button onClick={() => act({ action: "rmf_email" })} disabled={busy || !o.rmf_order} title="Emails RMF the drop-ship instructions for this order" className="underline hover:text-white disabled:opacity-40 disabled:no-underline" data-testid={`button-rmf-email-${o.number}`}>Email RMF about this order</button>
        </div>
      )}
      {!o.parts && o.status === "placed" && (
        <div className="mt-5 pt-4 border-t border-white/10 flex flex-col sm:flex-row gap-3">
          <select value={carrier} onChange={(e) => setCarrier(e.target.value)} className="h-11 rounded-full bg-white/5 ring-1 ring-white/10 px-4 text-sm"><option>USPS</option><option>UPS</option><option>FedEx</option><option>DHL</option></select>
          <input value={trk} onChange={(e) => setTrk(e.target.value)} placeholder="Tracking number from RMF email" className="h-11 rounded-full bg-white/5 ring-1 ring-white/10 px-4 text-sm outline-none shrink-0 sm:shrink sm:flex-1" data-testid={`input-tracking-${o.number}`} />
          <button onClick={() => act({ action: "shipped", tracking: trk, carrier })} disabled={busy || !trk} className="gold-bg h-11 px-5 rounded-full font-semibold text-sm disabled:opacity-40" data-testid={`button-mark-shipped-${o.number}`}>Mark shipped & email customer</button>
        </div>
      )}
      {!o.parts && o.status === "shipped" && <div className="mt-4 text-sm text-white/60">{o.carrier} {o.tracking} <button onClick={() => act({ action: "delivered" })} className="ml-4 text-xs underline">Mark delivered</button></div>}
      <details className="mt-3 text-xs text-white/40"><summary className="cursor-pointer">Activity</summary>{o.log.map((l: any, i: number) => <div key={i}>{new Date(l.at).toLocaleString()} — {l.msg}</div>)}</details>
    </div>
  );
}

function MetaPixel({ adminKey, m, onSaved }: { adminKey: string; m: { metaPixelId: string; fromEnv: boolean; capi: boolean }; onSaved: () => void }) {
  const { toast } = useToast();
  const [id, setId] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => adminFetch(adminKey, "POST", "/api/admin/marketing", { metaPixelId: id ?? m.metaPixelId }),
    onSuccess: () => { toast({ title: "Meta Pixel saved. It goes live on the site immediately." }); setId(null); onSaved(); },
    onError: (e: any) => toast({ title: "Couldn't save", description: String(e.message).replace(/^\d+:\s*/, ""), variant: "destructive" }),
  });
  return (
    <div className="rounded-2xl ring-1 ring-white/10 p-5 mt-4 text-sm">
      <div className="font-display text-sm tracking-[0.15em] text-[#D4AF37]">META PIXEL</div>
      <p className="text-white/60 mt-2">Tracks PageView, ViewContent, AddToCart, InitiateCheckout and Purchase (with order ID) for Facebook and Instagram ads. Conversions API (server-side Purchase): {m.capi ? <span className="text-emerald-400">on</span> : <span className="text-amber-400">add META_CAPI_TOKEN on Render to turn on</span>}.</p>
      <div className="flex flex-wrap gap-3 mt-3">
        <input value={id ?? m.metaPixelId} onChange={(e) => setId(e.target.value.replace(/\D/g, ""))} disabled={m.fromEnv} inputMode="numeric" placeholder="Pixel ID, e.g. 1234567890123456" className="flex-1 min-w-[220px] h-10 rounded-lg bg-white/5 ring-1 ring-white/10 px-3 text-white outline-none disabled:opacity-50" data-testid="input-meta-pixel" />
        <button onClick={() => save.mutate()} disabled={id === null || save.isPending || m.fromEnv} className="h-10 px-5 rounded-full gold-bg font-semibold disabled:opacity-40" data-testid="button-save-pixel">Save</button>
      </div>
      {m.fromEnv && <p className="text-xs text-white/45 mt-2">Set by META_PIXEL_ID on Render.</p>}
    </div>
  );
}

/** Search and AI visibility: what the site does on its own, who has visited, and the two codes only the owner can get. */
function SearchVisibility({ adminKey }: { adminKey: string }) {
  const { toast } = useToast();
  const { data: d, refetch } = useQuery<any>({ queryKey: ["/api/admin/seo", adminKey], queryFn: () => adminFetch(adminKey, "GET", "/api/admin/seo") });
  const [codes, setCodes] = useState<{ google?: string; bing?: string }>({});
  const post = useMutation({
    mutationFn: (b: any) => adminFetch(adminKey, "POST", "/api/admin/seo", b),
    onSuccess: (_r, b: any) => { toast({ title: b.run ? "Checked every page and told search engines what changed." : "Saved. Now press Verify in Google or Bing." }); setCodes({}); refetch(); },
    onError: (e: any) => toast({ title: "That didn't work", description: String(e.message).replace(/^\d+:\s*/, ""), variant: "destructive" }),
  });
  if (!d) return null;
  const issues = d.audit.filter((a: any) => a.count), list = (t: string, rows: [string, number][], empty: string) => (
    <div className="min-w-0"><div className="text-white/45 text-xs">{t}</div>
      {rows.length ? <ul className="mt-1.5 space-y-1">{rows.slice(0, 8).map(([n, c]) => <li key={n} className="flex justify-between gap-3"><span className="truncate" title={n}>{n}</span><span className="text-white/50 tabular-nums">{c}</span></li>)}</ul> : <p className="text-white/50 mt-1.5">{empty}</p>}
    </div>
  );
  return (
    <div className="rounded-2xl ring-1 ring-white/10 p-5 mt-4 text-sm" data-testid="card-seo">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-sm tracking-[0.15em] text-[#D4AF37]">SEARCH AND AI VISIBILITY</h2>
        <button onClick={() => post.mutate({ run: true })} disabled={post.isPending} className="h-9 px-4 rounded-full ring-1 ring-white/20 hover:ring-[#D4AF37] disabled:opacity-40" data-testid="button-run-seo">{post.isPending ? "Working…" : "Run now"}</button>
      </div>
      <p className="text-white/60 mt-2">After each catalog sync, the site refreshes its sitemap and product feed, checks its pages, and tells Bing and other search engines what changed.</p>
      <p className="mt-2">{Object.entries(d.kinds).map(([k, n]) => `${n} ${k === "page" ? "main" : k} pages`).join(" · ")}{d.status?.at ? <span className="text-white/50"> · last run {new Date(d.status.at).toLocaleString()}</span> : null}</p>
      {d.status && <p className="text-white/50 mt-1">{d.status.skipped || `${d.status.changed} changed, ${d.status.removed} removed. Search engines: ${d.status.result}${d.status.pinged ? ` (last told ${new Date(d.status.pinged).toLocaleString()})` : ""}`}</p>}
      <p className={`mt-2 ${issues.length ? "text-amber-400" : "text-emerald-400"}`}>{issues.length ? issues.map((a: any) => `${a.name}: ${a.count}`).join(" · ") : "No page problems found"}</p>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-5">
        {list("Search and AI bots, visits", d.bots, "None yet")}
        {list("Sent by search and AI only", d.refs, "None yet")}
        {list("Where those landed", d.landing, "None yet")}
        {list("Searches on your site", d.searches.map((s: any) => [s.none ? `${s.term} (no results ×${s.none})` : s.term, s.n]), "None yet")}
      </div>
      <div className="grid sm:grid-cols-2 gap-3 mt-5">
        {([["google", "Google Search Console code"], ["bing", "Bing Webmaster code"]] as const).map(([k, label]) => (
          <label key={k} className="block"><span className="text-xs text-white/55">{label}</span>
            <span className="flex gap-2 mt-1"><input value={codes[k] ?? d.verification[k] ?? ""} onChange={(e) => setCodes({ ...codes, [k]: e.target.value })} placeholder="Paste the HTML tag" className="flex-1 min-w-0 h-10 rounded-lg bg-white/5 ring-1 ring-white/10 px-3 text-white outline-none focus:ring-[#D4AF37]" data-testid={`input-verify-${k}`} />
              <button onClick={() => post.mutate({ [k]: codes[k] })} disabled={codes[k] === undefined || post.isPending} className="h-10 px-5 rounded-full gold-bg font-semibold disabled:opacity-40">Save</button></span></label>
        ))}
      </div>
      <p className="text-xs text-white/50 mt-4 break-all">Sitemap: {d.sitemap}<br />Product feed for Google Merchant Center: {d.feed}</p>
    </div>
  );
}
