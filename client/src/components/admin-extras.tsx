import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { showTitle } from "@shared/seo";

type Fetch = (key: string, method: string, url: string, body?: any) => Promise<any>;
const box = "rounded-2xl ring-1 ring-white/10 p-5 mt-4 text-sm";
const head = "font-display text-sm tracking-[0.15em] text-[#D4AF37]";
const btn = "h-10 px-5 rounded-full ring-1 ring-white/20 hover:ring-[#D4AF37] disabled:opacity-40";

/** Ember: access key, signed webhook and recent events. Keys are shown once and never stored in the browser. */
export function EmberCard({ adminKey, adminFetch }: { adminKey: string; adminFetch: Fetch }) {
  const { toast } = useToast();
  const { data: d, refetch } = useQuery<any>({ queryKey: ["/api/admin/ember", adminKey], queryFn: () => adminFetch(adminKey, "GET", "/api/admin/ember"), refetchInterval: 30000 });
  const [url, setUrl] = useState<string | null>(null);
  const [shown, setShown] = useState<{ label: string; value: string } | null>(null);
  const fail = (e: any) => { toast({ title: "That didn't work", description: e.message, variant: "destructive" }); refetch(); };
  const post = useMutation({
    mutationFn: (b: any) => adminFetch(adminKey, "POST", "/api/admin/ember", b),
    onSuccess: (r, b: any) => { if (r.shown) setShown(r.shown); else toast({ title: b.action === "test" ? "Ember received the test event." : "Saved" }); setUrl(null); refetch(); }, onError: fail,
  });
  const logo = useMutation({ mutationFn: (on: boolean) => adminFetch(adminKey, "POST", "/api/admin/logo-copy", { on }), onSuccess: () => refetch(), onError: fail });
  if (!d) return null;
  const go = (action: string, ask?: string) => { if (!ask || window.confirm(ask)) post.mutate({ action, url: url ?? d.webhook.url }); };
  return (
    <>
      <div className={box} data-testid="card-ember">
        <h2 className={head}>EMBER</h2>
        <p className="text-white/60 mt-2">Order alerts, confirmations, shipping updates, refunds and customer messages are copied to <span className="break-all">{d.inbox}</span>. Ember can mark orders placed with RMF, add tracking and close messages. Cancelling and refunding stay with you. The store never emails RMF on its own.</p>
        {shown && (
          <div className="mt-4 rounded-xl ring-1 ring-[#D4AF37]/50 bg-[#D4AF37]/[0.07] p-4" role="status">
            <b>{shown.label}</b><p className="text-white/70 mt-1">Save this in Ember's Secure Vault now. It won't be shown again.</p>
            <code className="block mt-3 break-all select-all text-[#F0D278]" data-testid="text-ember-secret">{shown.value}</code>
            <div className="flex gap-2 mt-3"><button onClick={async () => { try { await navigator.clipboard.writeText(shown.value); toast({ title: "Copied" }); } catch { toast({ title: "Press and hold the key to copy it" }); } }} className={btn}>Copy</button><button onClick={() => setShown(null)} className={btn}>I've saved it</button></div>
          </div>
        )}
        <div className="grid md:grid-cols-2 gap-6 mt-5">
          <div>
            <h3 className="font-semibold">Access key</h3>
            <p className="text-white/60 mt-1">{d.key ? `Active, ends in ${d.key.hint}. Last used: ${d.key.lastUsed ? new Date(d.key.lastUsed).toLocaleString() : "not since the last restart"}.` : "None yet. Ember uses it for the data feed and to sign in at /staff."}</p>
            <div className="flex flex-wrap gap-2 mt-3">
              <button disabled={post.isPending} onClick={() => go("new_key", d.key ? "Replace Ember's key? The current one stops working right away." : undefined)} className={btn} data-testid="button-ember-key">{d.key ? "Replace key" : "Create key"}</button>
              {d.key && <button disabled={post.isPending} onClick={() => go("revoke_key", "Turn off Ember's access?")} className={btn} data-testid="button-ember-revoke">Turn off access</button>}
            </div>
          </div>
          <div>
            <h3 className="font-semibold">Live events</h3>
            <p className="text-white/60 mt-1">{d.webhook.on ? `On. ${d.counts.pending} waiting, ${d.counts.failed} failed.` : "Off until you add the address Ember gives you."}</p>
            <input value={url ?? d.webhook.url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" aria-label="Ember webhook address" className="mt-3 w-full h-10 rounded-lg bg-white/5 ring-1 ring-white/10 px-3 text-white outline-none focus:ring-[#D4AF37]" data-testid="input-ember-url" />
            <div className="flex flex-wrap gap-2 mt-3">
              <button disabled={post.isPending} onClick={() => go("new_secret", d.webhook.secret ? "Replace the signing secret? Ember must be updated at the same time." : undefined)} className={btn} data-testid="button-ember-hmac">{d.webhook.secret ? "Replace secret" : "Create secret"}</button>
              <button disabled={post.isPending || url === null} onClick={() => go("webhook")} className={btn} data-testid="button-ember-save">Save address</button>
              {d.webhook.on && <button disabled={post.isPending} onClick={() => go("test")} className={btn}>Send test</button>}
              {d.counts.failed > 0 && <button disabled={post.isPending} onClick={() => go("retry")} className={btn}>Retry failed</button>}
            </div>
          </div>
        </div>
        {d.events.length > 0 && <ul className="mt-5 divide-y divide-white/[0.07]">{d.events.map((e: any) => <li key={e.id} className="py-2 flex flex-wrap gap-x-4 justify-between"><span>{e.type} <span className="text-white/50">{e.ref}</span></span><span className={e.state === "failed" ? "text-red-300" : "text-white/50"}>{e.state}{e.note ? ` (${e.note})` : ""} · {new Date(e.at).toLocaleString()}</span></li>)}</ul>}
        <p className="text-xs text-white/50 mt-4">{d.refunds.error ? `Refund check: ${d.refunds.error}` : d.refunds.at ? `Refunds made in Stripe are picked up within 5 minutes. Last check ${new Date(d.refunds.at).toLocaleString()}.` : "Refund check starts shortly."}</p>
      </div>
      <div className={`${box} flex flex-wrap items-center justify-between gap-4`}>
        <div className="flex-1 min-w-[240px]"><h2 className={head}>STITCHED LOGO WORDING</h2><p className="text-white/60 mt-2">Tells shoppers the 9-pocket jogger set comes with the left-chest logo and pants monogram, and updates the chat to match. Turn it on once RMF confirms the stitched sample.</p></div>
        <button disabled={logo.isPending} role="switch" aria-checked={d.logoCopy} onClick={() => logo.mutate(!d.logoCopy)} className={`${btn} ${d.logoCopy ? "gold-bg font-semibold" : ""}`} data-testid="button-logo-copy">{d.logoCopy ? "On" : "Off"}</button>
      </div>
    </>
  );
}

/** For reviews customers send the store directly. Nothing shows in the shop until it's published. */
function AddReview({ adminKey, adminFetch, done }: { adminKey: string; adminFetch: Fetch; done: () => void }) {
  const blank = { productId: 0, name: "", rating: 0, text: "", order: "", media: [] as any[], real: false };
  const [open, setOpen] = useState(false), [f, setF] = useState(blank), [q, setQ] = useState(""), [picked, setPicked] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const { data: found } = useQuery<any>({ queryKey: [`/api/products?q=${encodeURIComponent(q)}`], enabled: open && q.trim().length > 1 && !picked });
  const save = useMutation({ mutationFn: () => adminFetch(adminKey, "POST", "/api/admin/reviews", f), onSuccess: () => { setF(blank); setQ(""); setPicked(""); setErr(""); setOpen(false); done(); }, onError: (e: any) => setErr(e.message) });
  const add = async (files: FileList | null) => {
    setErr(""); setBusy(true);
    for (const x of Array.from(files || [])) try {
      if (x.size > 60e6) throw new Error("Files can be up to 60 MB. Trim or export the video smaller.");
      const r = await fetch("/api/admin/review-media", { method: "POST", headers: { "Content-Type": x.type, "x-admin-key": adminKey }, body: x }), j = await r.json().catch(() => ({ message: "Upload failed. Try again." }));
      if (!r.ok) throw new Error(j.message); setF((s) => ({ ...s, media: [...s.media, j].slice(0, 4) }));
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  };
  const inp = "w-full h-11 rounded-lg bg-white/5 ring-1 ring-white/10 px-3 outline-none focus:ring-[#D4AF37]";
  if (!open) return <button onClick={() => setOpen(true)} className={`${btn} mt-3`} data-testid="button-add-review">Add a customer review</button>;
  return (
    <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }} className="mt-4 grid sm:grid-cols-2 gap-3 rounded-xl ring-1 ring-white/10 p-4" data-testid="form-add-review">
      <div className="sm:col-span-2 relative"><label className="block text-white/70 mb-1" htmlFor="rv-p">Product</label><input id="rv-p" value={picked || q} onChange={(e) => { setPicked(""); setF({ ...f, productId: 0 }); setQ(e.target.value); }} placeholder="Type part of the name" autoComplete="off" className={inp} />
        {!picked && !!found?.items?.length && <div className="mt-1 max-h-52 overflow-auto rounded-lg ring-1 ring-white/10 divide-y divide-white/5">{found.items.slice(0, 12).map((p: any) => <button type="button" key={p.id} onClick={() => { setF({ ...f, productId: p.id }); setPicked(showTitle(p.title)); }} className="block w-full text-left px-3 py-2.5 hover:bg-white/5">{showTitle(p.title)}</button>)}</div>}</div>
      <label className="block text-white/70">Customer name to show<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={60} className={`${inp} mt-1`} data-testid="input-review-name" /></label>
      <label className="block text-white/70">Stars they gave<select value={f.rating} onChange={(e) => setF({ ...f, rating: +e.target.value })} className={`${inp} mt-1 [&>option]:bg-[#2B1055]`} data-testid="select-review-stars"><option value={0}>Choose</option>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
      <label className="block text-white/70 sm:col-span-2">Their words<textarea value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} rows={3} maxLength={1500} className={`${inp} h-auto py-2 mt-1`} data-testid="input-review-text" /></label>
      <label className="block text-white/70">Order number, for the verified badge<input value={f.order} onChange={(e) => setF({ ...f, order: e.target.value })} placeholder="VX..." className={`${inp} mt-1`} data-testid="input-review-order" /></label>
      <label className="block text-white/70">Photos or video (MP4 plays everywhere)<input type="file" multiple accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm" onChange={(e) => { void add(e.target.files); e.target.value = ""; }} className="block mt-2.5 text-xs" data-testid="input-review-media" /></label>
      {(busy || f.media.length > 0) && <p className="sm:col-span-2 text-white/70">{busy ? "Uploading..." : `${f.media.length} file${f.media.length === 1 ? "" : "s"} attached`}{!busy && <button type="button" onClick={() => setF({ ...f, media: [] })} className="underline ml-3">Remove</button>}</p>}
      <label className="sm:col-span-2 flex items-start gap-2.5"><input type="checkbox" checked={f.real} onChange={(e) => setF({ ...f, real: e.target.checked })} className="mt-0.5 w-[18px] h-[18px] accent-[#D4AF37]" data-testid="checkbox-review-real" />A real customer wrote or recorded this, and agreed to have it shown.</label>
      {err && <p role="alert" className="sm:col-span-2 text-red-300">{err}</p>}
      <div className="sm:col-span-2 flex gap-2"><button disabled={busy || save.isPending || !f.productId || !f.name || !f.rating || !f.real} className={`${btn} gold-bg font-semibold disabled:opacity-50`} data-testid="button-save-review">Save as pending</button><button type="button" onClick={() => setOpen(false)} className={btn}>Cancel</button></div>
    </form>
  );
}

export function CommunityCard({ adminKey, adminFetch }: { adminKey: string; adminFetch: Fetch }) {
  const { toast } = useToast();
  const { data: d, refetch } = useQuery<any>({ queryKey: ["/api/admin/community", adminKey], queryFn: () => adminFetch(adminKey, "GET", "/api/admin/community") });
  const [out, setOut] = useState("");
  const post = useMutation({ mutationFn: (b: any) => adminFetch(adminKey, "POST", "/api/admin/community", b), onSuccess: () => { setOut(""); refetch(); }, onError: (e: any) => toast({ title: e.message, variant: "destructive" }) });
  if (!d) return null;
  return (
    <div className={box} data-testid="card-community">
      <h2 className={head}>REVIEWS AND EMAIL LIST</h2>
      <p className="text-white/60 mt-2">Buyers can review from their order page once it's marked delivered. Publish honest reviews whether good or bad; hide only spam or abuse.</p>
      <AddReview adminKey={adminKey} adminFetch={adminFetch} done={refetch} />
      <div className="divide-y divide-white/[0.07] mt-2">
        {!d.reviews.length && <p className="py-3 text-white/50">No reviews yet.</p>}
        {d.reviews.map((r: any) => <div key={r.id} className="py-3"><div className="flex flex-wrap items-center gap-2"><b>{r.rating}/5 {r.name}</b><span className="text-white/50">{[r.order, r.product, r.verified ? "verified" : "not verified", r.state].filter(Boolean).join(" · ")}</span><span className="ml-auto flex gap-2">{r.state !== "published" && <button onClick={() => post.mutate({ review: r.id, state: "published" })} className={btn}>Publish</button>}{r.state !== "hidden" && <button onClick={() => post.mutate({ review: r.id, state: "hidden" })} className={btn}>Hide</button>}</span></div>{r.text && <p className="text-white/75 mt-1 break-words">{r.text}</p>}{!!r.media?.length && <div className="flex flex-wrap gap-2 mt-2">{r.media.map((m: any) => m.kind === "video" ? <video key={m.id} src={m.url} controls playsInline preload="metadata" className="h-40 rounded-lg bg-black" /> : <img key={m.id} src={`${m.url}?width=400`} alt="" className="h-40 rounded-lg" />)}</div>}</div>)}
      </div>
      <div className="flex flex-wrap items-center gap-2 mt-4">
        <span className="mr-2">{d.subscribers.length} on the email list</span>
        <button disabled={!d.subscribers.length} onClick={() => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["email,signed_up,tags\n" + d.subscribers.map((s: any) => `${s.email},${s.at},${(s.tags || []).join(" ")}`).join("\n")], { type: "text/csv" })); a.download = "veroluxus-email-list.csv"; a.click(); URL.revokeObjectURL(a.href); }} className={btn}>Download list</button>
        <input value={out} onChange={(e) => setOut(e.target.value)} placeholder="Email to remove" aria-label="Email to remove" className="h-10 rounded-lg bg-white/5 ring-1 ring-white/10 px-3 outline-none min-w-0" /><button disabled={!out} onClick={() => post.mutate({ unsubscribe: out })} className={btn}>Remove</button>
      </div>
    </div>
  );
}
