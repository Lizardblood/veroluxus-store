import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

const PERIODS = [["today", "Today"], ["yesterday", "Yesterday"], ["week", "7 days"], ["month", "30 days"]] as const;
const pretty = (p: string) => p === "/" ? "Homepage" : p === "/order" ? "Order page" : p.startsWith("/product/") ? (p.split("/")[3] || p).replace(/-/g, " ") : p.replace(/^\/(collections|guides)\//, "").replace(/^\//, "").replace(/-/g, " ");
const date = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** Every shopper visit, from every source. */
export function TrafficCard({ adminKey, adminFetch }: { adminKey: string; adminFetch: (k: string, m: string, u: string) => Promise<any> }) {
  const [period, setPeriod] = useState<string>("today");
  const { data: d, error } = useQuery<any>({ queryKey: ["/api/admin/traffic", adminKey], queryFn: () => adminFetch(adminKey, "GET", "/api/admin/traffic"), refetchInterval: 30000 });
  if (!d) return <div className="rounded-2xl ring-1 ring-white/10 p-5 mt-4 text-sm text-white/50">{error ? (error as Error).message : "Loading visitors…"}</div>;
  const p = d.periods[period], max = Math.max(1, ...d.days.map((x: any) => x.visits)), pct = (n: number) => (p.visits ? `${Math.round((n / p.visits) * 100)}% of visits` : "");
  const row = "flex justify-between gap-3", num = "text-white/60 tabular-nums whitespace-nowrap";
  return (
    <div className="rounded-2xl ring-1 ring-white/10 p-5 mt-4 text-sm" data-testid="card-traffic">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-sm tracking-[0.15em] text-[#E3B651]">VISITORS</h2>
        <div className="flex gap-1.5">{PERIODS.map(([k, l]) => <button key={k} onClick={() => setPeriod(k)} aria-pressed={period === k} className={`px-3 h-9 rounded-full text-xs whitespace-nowrap ring-1 ${period === k ? "gold-bg ring-transparent font-semibold" : "ring-white/15 text-white/70"}`} data-testid={`traffic-${k}`}>{l}</button>)}</div>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
        {([["Visitors", p.visitors, "different browsers"], ["Visits", p.visits, "new visit after 30 min away"], ["Pages viewed", p.views, p.visits ? `${(p.views / p.visits).toFixed(1)} per visit` : ""], ["Really looked", p.engaged, "10+ seconds or a second page"]] as const).map(([l, v, note]) => (
          <div key={l} className="rounded-xl p-4 ring-1 ring-white/10 bg-white/[.03]"><div className="text-xs text-white/55">{l}</div><div className="text-2xl font-semibold mt-1 tabular-nums" data-testid={`traffic-stat-${l}`}>{v.toLocaleString()}</div><div className="text-xs text-white/50 mt-0.5">{note}</div></div>
        ))}
      </div>
      <div className="mt-5" role="img" aria-label={`Visits per day, last 14 days: ${d.days.map((x: any) => `${date(x.day)} ${x.visits}`).join(", ")}`}>
        <div className="text-white/55 text-xs">Visits per day, last 14 days</div>
        <div className="flex items-end gap-1 h-24 mt-2">{d.days.map((x: any) => (
          <div key={x.day} className="flex-1 min-w-0 h-full flex flex-col justify-end items-center gap-1" title={`${date(x.day)}: ${x.visits}`}><span className="text-[11px] text-white/60 tabular-nums">{x.visits || ""}</span><div className={`w-full rounded-t ${x.visits ? "bg-[#E3B651]" : "bg-white/10"}`} style={{ height: x.visits ? `${Math.max(4, (x.visits / max) * 70)}%` : 2 }} /></div>
        ))}</div>
        <div className="flex justify-between text-[11px] text-white/50 mt-1"><span>{date(d.days[0].day)}</span><span>Today</span></div>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 mt-5">
        <div className="min-w-0"><div className={`${row} text-white/55 text-xs`}><span>Where they came from</span><span>visits / looked</span></div>
          {p.sources.length ? <ul className="mt-1.5 space-y-1">{p.sources.slice(0, 12).map(([n, c, e]: any) => <li key={n} className={row}><span className="truncate" title={n}>{n}</span><span className={num}>{c} / {e}</span></li>)}</ul> : <p className="text-white/50 mt-1.5">No visits yet</p>}</div>
        <div className="min-w-0"><div className="text-white/55 text-xs">First page they saw</div>
          {p.landing.length ? <ul className="mt-1.5 space-y-1">{p.landing.slice(0, 10).map(([n, c]: any) => <li key={n} className={row}><span className="truncate first-letter:uppercase" title={n}>{pretty(n)}</span><span className={num}>{c}</span></li>)}</ul> : <p className="text-white/50 mt-1.5">No visits yet</p>}</div>
        <div className="min-w-0"><div className="text-white/55 text-xs">How far they got</div>
          <ul className="mt-1.5 space-y-1">{([["Viewed a product", p.steps.product], ["Added to bag", p.steps.bag], ["Reached checkout", p.steps.checkout], ["Ordered", p.steps.orders]] as const).map(([l, n]) => <li key={l} className={row}><span>{l}</span><span className={num} title={pct(n)}>{n}</span></li>)}</ul>
          <div className="text-white/55 text-xs mt-4">Device</div>
          <p className="mt-1.5">{p.devices.length ? p.devices.map(([n, c]: any) => `${n} ${c}`).join(" · ") : "No visits yet"}</p></div>
      </div>
      <p className="text-xs text-white/50 mt-5">{d.since ? `Complete counting began ${date(d.since)}; most earlier visits weren't recorded. ` : "Counting starts with the next visit. "}Days are Eastern time. Your own browsing isn't counted on any device where you've signed in here.{p.automated ? ` ${p.automated} automated visits left out.` : ""}</p>
    </div>
  );
}
