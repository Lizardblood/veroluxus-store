import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";

const PRINT: [string, string][] = [["p1", "Med-Surg kit, Printed Edition $74.99"], ["p4", "CNA kit, Printed Edition $74.99"], ["p2", "Report-sheet pad $24.99"], ["p3set", "Badge cards, set of 3 $24.99"], ["p3", "Badge cards, single $14.99"], ["b1", "Full Shift Bundle $99"]];
/** Owner controls for Digital & Print: open the department, turn printed items on, renew a customer's links. */
export function DigitalCard({ adminKey, adminFetch }: { adminKey: string; adminFetch: (k: string, m: string, u: string, b?: any) => Promise<any> }) {
  const { toast } = useToast(), [num, setNum] = useState("");
  const { data: d, refetch } = useQuery<any>({ queryKey: ["/api/admin/digital", adminKey], queryFn: () => adminFetch(adminKey, "GET", "/api/admin/digital") });
  const fail = (e: any) => toast({ title: "That didn't work", description: String(e.message).replace(/^\d+:\s*/, ""), variant: "destructive" });
  const save = useMutation({ mutationFn: (b: any) => adminFetch(adminKey, "POST", "/api/admin/digital", b), onSuccess: () => refetch(), onError: fail });
  const renew = useMutation({ mutationFn: () => adminFetch(adminKey, "POST", "/api/admin/digital/renew", { number: num }), onSuccess: (r: any) => { navigator.clipboard?.writeText(r.link); setNum(""); toast({ title: "Links renewed", description: "The new link is copied, ready to paste to the customer." }); }, onError: fail });
  const send = useMutation({ mutationFn: () => adminFetch(adminKey, "POST", "/api/admin/digital/print", { number: num }), onSuccess: () => { setNum(""); toast({ title: "Sent", description: "Refresh the order to see what the printer accepted." }); }, onError: fail });
  if (!d) return null;
  const { live, on } = d.state, st = (v: string) => (v === "live" ? "connected" : v === "sandbox" ? "test mode" : "not connected, items wait for you to order them");
  const Sw = ({ label, v, set, sub }: { label: string; v: boolean; set: () => void; sub?: string }) => <label className="flex items-start gap-3 py-2.5 border-t border-white/10 cursor-pointer"><input type="checkbox" checked={v} disabled={save.isPending} onChange={set} className="accent-[#D4AF37] w-[18px] h-[18px] mt-0.5" /><span>{label}{sub && <span className="block text-xs text-white/55 mt-0.5">{sub}</span>}</span></label>;
  return (
    <div className="rounded-2xl ring-1 ring-white/10 p-5 mt-4 text-sm" data-testid="card-digital">
      <h2 className="font-display text-sm tracking-[0.15em] text-[#D4AF37]">DIGITAL & PRINT</h2>
      <div className="grid md:grid-cols-2 gap-x-10 gap-y-6 mt-3">
        <div>
          <Sw label="Department open to customers" v={live} set={() => save.mutate({ live: !live })} sub={live ? "Shown in the menu and to search engines." : "Hidden. Nobody can see or buy these pages."} />
          <p className="text-white/50 text-xs mt-3 mb-1">Printed items for sale. Turn a printed kit on only after you have approved its proof copy.</p>
          {PRINT.map(([k, l]) => <Sw key={k} label={l} v={live ? !!on[k] : !!d.saved.on?.[k]} set={() => save.mutate({ key: k, on: !(live ? on[k] : d.saved.on?.[k]) })} />)}
        </div>
        <div className="space-y-3">
          <p>Download files: {d.ready.files ? <span className="text-emerald-400">ready</span> : <span className="text-amber-400">locked, the file key is missing on Render</span>}</p>
          <p>Lulu, printed kits: <span className={d.ready.lulu === "live" ? "text-emerald-400" : "text-amber-400"}>{st(d.ready.lulu)}</span></p>
          <p>Printful, pads: <span className={d.ready.printful === "live" ? "text-emerald-400" : "text-amber-400"}>{st(d.ready.printful)}</span></p>
          <p>Scrub Pocket, badge cards: <span className="text-white/65">ordered by hand, then add tracking on the order</span></p>
          <p className="text-white/65">Print files: {[...d.cards, ...d.proof].map((c: any, i: number) => <span key={c.name}>{i > 0 && ", "}<a href={c.url} className="underline underline-offset-4 hover:text-white">{c.name}</a></span>)}</p>
          <form onSubmit={(e) => { e.preventDefault(); renew.mutate(); }} className="flex flex-wrap gap-2 pt-2"><input value={num} onChange={(e) => setNum(e.target.value)} placeholder="Order number" aria-label="Order number" className="w-full h-11 rounded-lg bg-white/5 ring-1 ring-white/10 px-3 outline-none" /><button disabled={!num.trim() || renew.isPending} className="h-11 px-4 rounded-full ring-1 ring-white/20 hover:ring-[#D4AF37] disabled:opacity-40">Renew downloads</button><button type="button" onClick={() => { if (window.confirm("Check the printer's site first. If this order is already there, sending again prints it twice. Send it?")) send.mutate(); }} disabled={!num.trim() || send.isPending} className="h-11 px-4 rounded-full ring-1 ring-white/20 hover:ring-[#D4AF37] disabled:opacity-40" data-testid="button-send-print">Send to printer again</button></form>
        </div>
      </div>
    </div>
  );
}
