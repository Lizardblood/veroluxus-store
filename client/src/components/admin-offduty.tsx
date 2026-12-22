import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { money, img } from "@/lib/store";

type Fetch = (key: string, method: string, url: string, body?: any) => Promise<any>;
const btn = "h-10 px-5 rounded-full ring-1 ring-white/20 hover:ring-[#E3B651] disabled:opacity-40";
const input = "h-10 min-w-0 rounded-xl bg-[#15111C] ring-1 ring-white/15 px-3.5 text-sm outline-none focus:ring-[#E3B651]";
const STATE: Record<string, string> = { draft: "Hidden", live: "On sale", paused: "Paused" };

/** Off-Duty: what's left before each item can go on sale. Ember fills in the details; the owner sets names, prices and policies, and publishes. */
export function OffDutyCard({ adminKey, adminFetch }: { adminKey: string; adminFetch: Fetch }) {
  const { toast } = useToast();
  const { data: d, refetch } = useQuery<any>({ queryKey: ["/api/admin/offduty", adminKey], queryFn: () => adminFetch(adminKey, "GET", "/api/admin/offduty") });
  const [edit, setEdit] = useState<{ id: number; title: string; price: string } | null>(null);
  const fail = (e: any) => { toast({ title: "That didn't work", description: e.message, variant: "destructive" }); refetch(); };
  const post = useMutation({ mutationFn: (b: any) => adminFetch(adminKey, "POST", "/api/admin/offduty", b), onSuccess: () => { setEdit(null); toast({ title: "Saved" }); refetch(); }, onError: fail });
  const photo = useMutation({
    mutationFn: async ({ id, file }: { id: number; file: File }) => {
      const r = await fetch(`/api/admin/offduty/${id}/photos`, { method: "POST", headers: { "x-admin-key": adminKey, "Content-Type": file.type || "image/jpeg" }, body: file });
      if (!r.ok) throw new Error((await r.json().catch(() => null))?.message || "The photo couldn't be uploaded");
    }, onSuccess: () => { toast({ title: "Photo added. Ember needs to confirm the item again." }); refetch(); }, onError: fail,
  });
  if (!d) return null;
  const ship = `${money(d.shipping.shippingFee)}, free over ${money(d.shipping.freeShipOver)}`;
  return (
    <div className="rounded-2xl ring-1 ring-white/10 p-5 mt-4 text-sm" data-testid="card-offduty">
      <h2 className="font-display text-sm tracking-[0.15em] text-[#E3B651]">OFF-DUTY</h2>
      <p className="text-white/60 mt-2">Items stay hidden from customers until you publish them. Ember adds the colors, sizes, photos and costs.</p>
      <div className="mt-4 grid md:grid-cols-2 gap-5">
        <div>
          <div className="font-semibold">Shipping</div>
          <p className="text-white/60 mt-1">Same as the rest of the store: {ship}. Changing the store's rates clears this approval.</p>
          <label className="flex items-center gap-2.5 mt-3"><input type="checkbox" className="w-[18px] h-[18px] accent-[#E3B651]" checked={d.shipping.approved} disabled={post.isPending} onChange={(e) => post.mutate({ action: "shipping", value: e.target.checked })} data-testid="checkbox-offduty-shipping" />Use these rates for Off-Duty</label>
        </div>
        <fieldset disabled={post.isPending}>
          <legend className="font-semibold">Size exchanges</legend>
          {[["defects", "None. Defects, misprints and wrong items replaced free"], ["exchange", "One size exchange within 14 days. You pay for the second garment"]].map(([v, l]) => (
            <label key={v} className="flex items-start gap-2.5 mt-2"><input type="radio" name="od-returns" className="mt-0.5 w-[18px] h-[18px] shrink-0 accent-[#E3B651]" checked={d.returns === v} onChange={() => post.mutate({ action: "returns", value: v })} data-testid={`radio-returns-${v}`} />{l}</label>
          ))}
        </fieldset>
      </div>
      <div className="mt-5">
        {d.items.map((x: any) => (
          <div key={x.id} className="py-4 border-t border-white/10 flex gap-4" data-testid={`offduty-${x.id}`}>
            {x.image && <img src={img(x.image, 200)} alt="" className="w-14 h-[70px] rounded-lg bg-white object-contain shrink-0" />}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap justify-between gap-x-4 gap-y-1"><b>{x.title}</b><span className={x.state === "live" ? "text-emerald-400" : "text-white/60"}>{STATE[x.state]}</span></div>
              <p className="text-white/60 mt-0.5">{money(x.price)} · cost {money(x.cost)}{x.costSource === "assumed" ? " (assumed)" : ""} · about {money(x.profit)} profit on one item after supplier shipping and card fees</p>
              {x.state !== "live" && x.blockers.length > 0 && <ul className="mt-2 space-y-1 text-amber-200/90 list-disc pl-4">{x.blockers.map((b: string) => <li key={b}>{b}</li>)}</ul>}
              {edit?.id === x.id ? (
                <form onSubmit={(e) => { e.preventDefault(); post.mutate({ action: "edit", id: x.id, title: edit!.title, price: Number(edit!.price) }); }} className="mt-3 flex flex-col sm:flex-row gap-2">
                  <input aria-label="Name" value={edit!.title} onChange={(e) => setEdit({ ...edit!, title: e.target.value })} className={`${input} shrink-0 sm:shrink sm:flex-1`} data-testid="input-offduty-title" />
                  <input aria-label="Price" inputMode="decimal" value={edit!.price} onChange={(e) => setEdit({ ...edit!, price: e.target.value })} className={`${input} shrink-0 sm:w-24`} data-testid="input-offduty-price" />
                  <button className={btn} disabled={post.isPending}>Save</button><button type="button" className="px-3 h-10 text-white/60 hover:text-white" onClick={() => setEdit(null)}>Cancel</button>
                </form>
              ) : (
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                  {x.state === "live"
                    ? <button className={btn} disabled={post.isPending} onClick={() => post.mutate({ action: "pause", id: x.id })}>Pause</button>
                    : <button className={x.blockers.length ? btn : "gold-bg h-10 px-5 rounded-full font-semibold"} disabled={post.isPending || x.blockers.length > 0} onClick={() => { if (window.confirm(`Put ${x.title} on sale at ${money(x.price)}?`)) post.mutate({ action: "publish", id: x.id }); }} data-testid={`button-publish-${x.id}`}>Publish</button>}
                  <a href={x.preview} target="_blank" rel="noreferrer" className="underline underline-offset-4 text-white/75 hover:text-white">Preview</a>
                  {x.state !== "live" && <button className="underline underline-offset-4 text-white/75 hover:text-white" onClick={() => setEdit({ id: x.id, title: x.title, price: String(x.price) })}>Edit name or price</button>}
                  {x.state !== "live" && <label className="underline underline-offset-4 text-white/75 hover:text-white cursor-pointer">{photo.isPending && photo.variables?.id === x.id ? "Uploading…" : "Add photo"}<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={photo.isPending} onChange={(e) => { const file = e.target.files?.[0]; if (file) photo.mutate({ id: x.id, file }); e.target.value = ""; }} /></label>}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
