import { showTitle } from "@shared/seo";
import { isDept } from "@shared/digital";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { BadgeCheck, Star } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

export type Review = { id: string; at: string; product: string; productId: number; name: string; rating: number; text: string; verified?: boolean; media?: { kind: "image" | "video"; url: string }[] };
const Stars = ({ n, size = 15 }: { n: number; size?: number }) => <span className="inline-flex gap-0.5" role="img" aria-label={`${n} out of 5 stars`}>{[1, 2, 3, 4, 5].map((i) => <Star key={i} size={size} className={i <= Math.round(n) ? "fill-[#D4AF37] text-[#D4AF37]" : "text-white/25"} />)}</span>;

/** Real reviews: from delivered orders, or sent to the store and added by the owner. Renders nothing until one is published. */
export function Reviews({ list, title = "Customer reviews", showProduct }: { list?: Review[]; title?: string; showProduct?: boolean }) {
  if (!list?.length) return null;
  const avg = list.reduce((s, r) => s + r.rating, 0) / list.length;
  return (
    <section className="pt-20" data-testid="section-reviews">
      <h2 className="font-display text-xl sm:text-2xl gold-text">{title}</h2>
      {!showProduct && <p className="flex items-center gap-2 mt-3 text-sm text-white/70"><Stars n={avg} /> {avg.toFixed(1)} out of 5, from {list.length} {list.length === 1 ? "review" : "reviews"}</p>}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-x-8 gap-y-8 mt-7">
        {list.slice(0, 12).map((r) => (
          <figure key={r.id} className="border-t border-white/10 pt-5"><Stars n={r.rating} />{r.text && <blockquote className="text-[15px] text-white/85 leading-relaxed mt-3 break-words">{r.text}</blockquote>}{!!r.media?.length && <div className="flex flex-wrap gap-3 mt-4">{r.media.map((m) => m.kind === "video"
            ? <video key={m.url} src={`${m.url}#t=0.1`} controls playsInline preload="metadata" className="w-full max-h-[460px] rounded-xl bg-black" aria-label={`Video review from ${r.name}`} />
            : <a key={m.url} href={m.url} target="_blank" rel="noopener noreferrer"><img src={`${m.url}?width=640`} alt={`Photo from ${r.name}`} loading="lazy" className="h-40 w-auto max-w-full rounded-xl object-cover" /></a>)}</div>}
            <figcaption className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-white/60 mt-3"><span className="text-white/85 font-semibold">{r.name}</span>{r.verified && <span className="inline-flex items-center gap-1 text-[#F0D278]"><BadgeCheck size={14} />Verified buyer</span>}{showProduct ? <span>{r.product}</span> : null}</figcaption></figure>
        ))}
      </div>
    </section>
  );
}

function ReviewItem({ number, email, l, done }: { number: string; email: string; l: any; done: boolean }) {
  const [rating, setRating] = useState(0), [text, setText] = useState("");
  const m = useMutation({ mutationFn: () => apiRequest("POST", "/api/reviews", { number, email, productId: l.productId, rating, text }) });
  return (
    <div className="py-4">
      <div className="text-sm">{showTitle(l.title)}</div>
      {done || m.isSuccess ? <p className="text-sm text-[#F0D278] mt-2" role="status">Thank you for your review.</p> : (
        <form onSubmit={(e) => { e.preventDefault(); m.mutate(); }} className="mt-2">
          <div className="flex" role="radiogroup" aria-label="Rating">{[1, 2, 3, 4, 5].map((i) => <button type="button" key={i} role="radio" aria-checked={rating === i} aria-label={`${i} stars`} onClick={() => setRating(i)} className="h-11 w-10 grid place-items-center" data-testid={`star-${l.productId}-${i}`}><Star size={22} className={i <= rating ? "fill-[#D4AF37] text-[#D4AF37]" : "text-white/40"} /></button>)}</div>
          {rating > 0 && <><textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={1500} aria-label="Your review" placeholder={isDept(l.productId) ? "How is it working for you? (optional)" : "How do the fit and fabric feel? (optional)"} className="mt-2 w-full rounded-xl bg-white/5 ring-1 ring-white/10 p-3 text-sm outline-none focus:ring-[#D4AF37]" />
            <button disabled={m.isPending} className="mt-2 gold-bg rounded-full h-11 px-6 text-sm font-semibold disabled:opacity-50">Submit review</button></>}
          {m.isError && <p className="text-red-300 text-sm mt-2" role="alert">That didn't go through. Please try again.</p>}
        </form>
      )}
    </div>
  );
}
export function ReviewOrder({ data, email }: { data: any; email: string }) {
  if (data.status !== "delivered") return null;
  const items = data.items.filter((l: any, i: number, a: any[]) => a.findIndex((x) => x.productId === l.productId) === i);
  return (
    <div className="mt-8 rounded-2xl ring-1 ring-white/10 p-6" data-testid="review-order">
      <h2 className="font-semibold">How did we do?</h2><p className="text-sm text-white/60 mt-1">Your first name appears with your review.</p>
      <div className="divide-y divide-white/10 mt-2">{items.map((l: any) => <ReviewItem key={l.productId} number={data.number} email={email} l={l} done={(data.reviewed || []).includes(l.productId)} />)}</div>
    </div>
  );
}
