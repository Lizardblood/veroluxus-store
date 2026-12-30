import { useQuery, useMutation } from "@tanstack/react-query";
import { Link, useLocation, useSearch, useParams } from "wouter";
import { useEffect, useMemo, useRef, useState } from "react";
import { track, fbIds, adsOptedOut } from "@/lib/pixel";
import { gtCart, gtPurchase } from "@/lib/groundtruth";
import { visitBag } from "@/lib/visits";
import { createPortal } from "react-dom";
import { ArrowRight, Sparkles, Minus, Plus, X, Check, Lock, Package, Truck, CircleCheck, ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useCart, money, img, type Card, type Config } from "@/lib/store";
import { canDye, DyedPhoto, LineThumb, photoShows, shownColor } from "@/lib/photo-color";
import { ProductCard, ProductSkeletons, TrustBar, Logo } from "@/components/brand";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useToast } from "@/hooks/use-toast";
import { useMeta } from "@/lib/meta";
import { orderEmail, orderHref } from "@/lib/order-email";
import { Faq } from "@/pages/guides";
import { Reviews, ReviewOrder, type Review } from "@/components/reviews";
import NotFound from "@/pages/not-found";
import { nameTail, HOME_META, STATIC_META, collectionBySlug, collectionFor, paramsOf, prettySize, productMeta, productsQs, showTitle, tidyFeatures, shopHref, shopMeta, sizeName, sizeRange } from "@shared/seo";
import { guideBySlug } from "@shared/guides";
import { isOffDuty, POLICY } from "@shared/offduty";
import { HOODIE_COPY, WHY, SIZING } from "@shared/hoodies";
import { odViews, printsOf } from "@shared/prints";
import { ALL, BUMP, DIGITAL_REFUND, PRINT_REFUND, isDept, isDigitalItem, kitById, offerOf } from "@shared/digital";
import { DownloadList } from "@/pages/digital";

const wrap = "max-w-7xl mx-auto px-4 sm:px-6";
const goldBtn = "gold-bg font-semibold rounded-full px-7 h-12 inline-flex items-center justify-center gap-2 hover:brightness-110 transition disabled:opacity-50";
const ghostBtn = "rounded-full px-7 h-12 inline-flex items-center justify-center gap-2 ring-1 ring-white/20 hover:ring-[#D4AF37] hover:text-[#D4AF37] transition";

function SectionHead({ kicker, title, href }: { kicker: string; title: string; href?: string }) {
  return (
    <div className="flex items-end justify-between gap-4 mb-7">
      <div>
        <div className="text-[11px] tracking-[0.3em] uppercase text-[#F0D278]">{kicker}</div>
        <h2 className="font-display text-xl sm:text-2xl mt-2 gold-text">{title}</h2>
      </div>
      {href && <Link href={href} className="text-sm text-white/70 hover:text-[#D4AF37] inline-flex items-center gap-1 shrink-0">View all <ArrowRight size={15} /></Link>}
    </div>
  );
}

// ---------------- Shop and collections ----------------
export function Shop({ slug }: { slug?: string }) {
  const search = useSearch();
  const [, navigate] = useLocation();
  const c = slug ? collectionBySlug(slug) : undefined;
  const url = paramsOf(search);
  const params: Record<string, string> = { ...url, ...(c?.base || {}) };
  const get = (k: string) => params[k] || "";
  const searchBox = c ? "" : get("q");
  const [q, setQ] = useState(searchBox);
  useEffect(() => setQ(searchBox), [searchBox]);
  const qs = productsQs(params);
  useMeta(slug && !c ? null : shopMeta(url, c));
  const { data, isLoading } = useQuery<{ items: Card[]; total: number; page: number; pages: number; facets: Record<string, { v: string; n: number }[]> }>({
    queryKey: ["/api/products", qs], enabled: !slug || !!c,
    queryFn: async () => (await apiRequest("GET", `/api/products?${qs}`)).json(),
  });
  if (slug && !c) return <NotFound />;
  const hrefWith = (k: string, v: string) => { const n = { ...params, [k]: v }; if (k !== "page") delete n.page; return shopHref(n); };
  const go = (href: string) => { navigate(href); window.scrollTo({ top: 0 }); };
  const Chip = ({ k, v, n }: { k: string; v: string; n?: number }) => {
    const on = get(k) === v, href = hrefWith(k, on ? "" : v);
    return <Link href={href} rel={href.startsWith("/shop?") ? "nofollow" : undefined} aria-current={on ? "true" : undefined} onClick={() => window.scrollTo({ top: 0 })} className={`px-3.5 h-9 rounded-full text-[13px] whitespace-nowrap ring-1 transition inline-flex items-center ${on ? "gold-bg ring-transparent font-semibold" : "ring-white/15 text-white/75 hover:ring-[#D4AF37]/60"}`} data-testid={`chip-${k}-${v}`}>{v}{n != null && <span className="opacity-50 ml-1">{n}</span>}</Link>;
  };
  const bits = [get("fabric"), get("audience"), get("category")].filter(Boolean).join(" · ");
  const title = c?.h1 || (get("q") ? `Results for “${get("q")}”` : bits || (get("plus") ? "Plus size" : "All scrubs & uniforms"));
  const arrow = "h-11 w-11 rounded-full ring-1 ring-white/15 grid place-items-center hover:ring-[#D4AF37] transition";
  return (
    <div className={`${wrap} pt-10`}>
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
        <div className="max-w-2xl">
          <nav className="text-xs text-white/45" aria-label="Breadcrumb"><Link href="/" className="hover:text-white">Home</Link>{(c || bits || get("q")) ? <> / <Link href="/shop" className="hover:text-white">Shop</Link></> : null}</nav>
          <h1 className="font-display text-2xl sm:text-3xl gold-text mt-2" data-testid="text-shop-title">{title}</h1>
          {c && <p className="text-[15px] text-white/70 leading-relaxed mt-2.5" data-testid="text-collection-intro">{c.intro}</p>}
          <p className="text-sm text-white/50 mt-1.5">{data ? `${data.total} styles` : "\u00a0"}
            <span className="text-white/25 mx-2">·</span>
            <button onClick={() => window.dispatchEvent(new CustomEvent("vx:open-chat", { detail: { prefill: "I'm looking for " } }))} className="inline-flex items-center gap-1 text-white/60 hover:text-[#F0D278] transition" data-testid="button-shop-assistant"><Sparkles size={13} className="text-[#D4AF37]" />Describe it and we'll find it</button>
          </p>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); const t = q.trim(); go(c ? shopHref({ q: t }) : hrefWith("q", t)); }} className="flex gap-2 w-full md:w-auto">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search jogger, lab coat, V-neck…" aria-label="Search styles" className="flex-1 min-w-0 md:w-72 h-11 rounded-full bg-white/5 ring-1 ring-white/10 px-5 text-sm outline-none focus:ring-[#D4AF37]" data-testid="input-search" />
          <select value={get("sort") || "trending"} onChange={(e) => go(hrefWith("sort", e.target.value === "trending" ? "" : e.target.value))} aria-label="Sort" className="h-11 rounded-full bg-white/5 ring-1 ring-white/10 px-4 text-sm outline-none" data-testid="select-sort">
            <option value="trending">Trending</option><option value="new">Newest</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option>
          </select>
        </form>
      </div>
      <div className="mt-7 space-y-3">
        {(["category", "audience", "fabric"] as const).map((k) => (
          <div key={k} className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 py-px sm:mx-0 sm:px-0 sm:flex-wrap" style={{ scrollbarWidth: "none" }}>
            {(data?.facets[k] || []).filter((f) => f.v && f.v !== "Other" && f.v !== "More").map((f) => <Chip key={f.v} k={k} v={f.v} n={f.n} />)}
          </div>
        ))}
        {(c || get("q") || bits || get("plus")) && <Link href="/shop" className="inline-block text-xs text-[#D4AF37] underline underline-offset-4" data-testid="button-clear-filters">Clear all filters</Link>}
      </div>
      <h2 className="sr-only">Styles</h2>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-9 mt-9">
        {isLoading ? <ProductSkeletons n={12} /> : (data?.items || []).map((p) => <ProductCard key={p.id} p={p} />)}
      </div>
      {data && !data.items.length && (
        <div className="text-center py-20"><p className="font-display text-lg">No styles match that search.</p><Link href="/shop" className={`${ghostBtn} mt-5`}>See everything</Link></div>
      )}
      {data && data.pages > 1 && (
        <nav className="flex items-center justify-center gap-3 mt-12" aria-label="Pages">
          {data.page > 1 ? <Link href={hrefWith("page", String(data.page - 1))} onClick={() => window.scrollTo({ top: 0 })} className={arrow} aria-label="Previous page" data-testid="button-prev-page"><ChevronLeft size={18} /></Link> : <span className={`${arrow} opacity-30`} aria-hidden="true"><ChevronLeft size={18} /></span>}
          <span className="text-sm text-white/60">Page {data.page} of {data.pages}</span>
          {data.page < data.pages ? <Link href={hrefWith("page", String(data.page + 1))} onClick={() => window.scrollTo({ top: 0 })} className={arrow} aria-label="Next page" data-testid="button-next-page"><ChevronRight size={18} /></Link> : <span className={`${arrow} opacity-30`} aria-hidden="true"><ChevronRight size={18} /></span>}
        </nav>
      )}
      {c && (data?.page || 1) === 1 && (
        <div className="mt-20 pt-12 border-t border-white/10 grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-x-16 gap-y-12" data-testid="section-collection-info">
          <div className="space-y-8">
            {c.about.map((x) => <section key={x.h}><h2 className="font-display text-lg gold-text">{x.h}</h2><p className="text-[15px] text-white/70 leading-relaxed mt-2.5">{x.p}</p></section>)}
            <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
              {c.guides.map((g) => guideBySlug(g)!).map((g) => <Link key={g.slug} href={`/guides/${g.slug}`} className="text-[#D4AF37] underline underline-offset-4 hover:text-[#F0D278]">{g.h1}</Link>)}
            </div>
            <div><h2 className="font-display text-lg gold-text">More to browse</h2>
              <div className="flex flex-wrap gap-2.5 mt-3.5">{c.related.map((r) => collectionBySlug(r)!).map((r) => <Link key={r.slug} href={`/collections/${r.slug}`} className="h-11 px-5 rounded-full ring-1 ring-white/20 inline-flex items-center text-sm hover:ring-[#D4AF37] hover:text-[#D4AF37] transition">{r.h1}</Link>)}</div></div>
          </div>
          <Faq items={c.faq} />
        </div>
      )}
    </div>
  );
}

// ---------------- Product ----------------
type ChoiceVal = { v: string; hex?: string; addPrice: number };
type Details = { intro: string[]; features: string[]; charts: { head: string[]; rows: string[][] }[]; care: string[] };
type Detail = Card & { reviews?: Review[]; offDuty?: { delivery: string; returns: string }; logoCopy?: boolean; body: string; images: string[]; options: { name: string; values: string[] }[]; variants: { id: number; options: string[]; price: number; available: boolean }[]; choices: { name: string; values: ChoiceVal[] }[]; details: Details | null; related: Card[] };

/** Swipeable gallery: native scroll-snap (touch/trackpad swipe), arrows, dots, thumbnails, fullscreen view. */
type Pick = { id: number; name: string; hex?: string; lineup: boolean };
type Slide = { src: string; made?: string; from?: string };
function Gallery({ images: photos, title, pick }: { images: string[]; title: string; pick?: Pick }) {
  // A picked Off-Duty color gets its own set of pictures, each made from the original print files in exactly that color. Photographs follow only when they show that color.
  // Where a print file isn't in hand yet, that side is the original photograph and says plainly which color it is. A blank back would be untrue.
  const slides = useMemo<Slide[]>(() => {
    const made = pick && odViews(pick.id, pick.name), plain = photos.map((src) => ({ src })); if (!made) return plain;
    const own = photoShows(pick.id, pick.name), g = printsOf(pick.id)?.gaps || "", shown = shownColor(pick.id);
    const rest: Slide[] = own ? plain.slice(0, 8) : [...(g.includes("back") && photos[1] ? [{ src: photos[1], from: `Back print, photographed on ${shown}` }] : []), ...(g.includes("sleeve") && photos[2] ? [{ src: photos[2], from: `Sleeve print, photographed on ${shown}` }] : [])];
    return [...made.map((m) => ({ src: m.src, made: m.what })), ...rest];
  }, [photos, pick?.id, pick?.name]);
  const images = useMemo(() => slides.map((s) => s.src), [slides]), odMade = !!slides[0]?.made;
  const [idx, setIdx] = useState(0);
  const [zoom, setZoom] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const zTrack = useRef<HTMLDivElement>(null);
  const n = images.length;
  const go = (i: number, el = track.current, smooth = true) => {
    const t = Math.max(0, Math.min(n - 1, i));
    el?.scrollTo({ left: t * el.clientWidth, behavior: smooth ? "smooth" : "auto" });
    setIdx(t);
  };
  const onScroll = (el: HTMLDivElement | null) => { if (el) { const i = Math.round(el.scrollLeft / el.clientWidth); if (i !== idx) setIdx(i); } };
  useEffect(() => { setIdx(0); track.current?.scrollTo({ left: 0 }); }, [images[0]]);
  // The picture follows the picked color where we can do that honestly: a recolored preview, or the photo of every color together.
  const differs = !!pick && !odMade && !photoShows(pick.id, pick.name), dyed = differs && canDye(pick!.id) && !!pick!.hex, toLineup = differs && pick!.lineup && n > 1;
  useEffect(() => { if (pick) go(toLineup ? n - 1 : 0, track.current, false); }, [pick?.name]);
  const note = !pick ? null : slides[idx]?.made ? `${slides[idx].made[0].toUpperCase()}${slides[idx].made.slice(1)}. Digital preview from the print file.` : slides[idx]?.from ? `${slides[idx].from}.` : dyed ? (idx === 0 ? "Digital preview. Fabric may differ slightly." : null) : !differs ? "Shown in this photo." : toLineup && idx === n - 1 ? "This photo shows every color together." : "This photo shows the style, not your color.";
  useEffect(() => {
    if (!zoom) return;
    requestAnimationFrame(() => go(idx, zTrack.current, false));
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setZoom(false); if (e.key === "ArrowRight") go(idx + 1, zTrack.current); if (e.key === "ArrowLeft") go(idx - 1, zTrack.current); };
    document.body.style.overflow = "hidden"; window.addEventListener("keydown", k);
    return () => { document.body.style.overflow = ""; window.removeEventListener("keydown", k); };
  }, [zoom, idx]);
  const arrow = "absolute top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/55 backdrop-blur grid place-items-center text-white ring-1 ring-white/15 hover:ring-[#D4AF37] transition disabled:opacity-0";
  const dots = (light = false) => n > 1 && (
    <div className="flex justify-center gap-1.5 mt-3" role="tablist">
      {images.map((_, i) => <button key={i} onClick={() => go(i, zoom ? zTrack.current : track.current)} aria-label={`Image ${i + 1}`} className={`h-1.5 rounded-full transition-all ${i === idx ? "w-6 gold-bg" : `w-1.5 ${light ? "bg-white/40" : "bg-white/25"}`}`} />)}
    </div>
  );
  return (
    <div className="max-w-[614px]">
      <div className="relative group">
        <div ref={track} onScroll={() => onScroll(track.current)} className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar rounded-2xl ring-1 ring-white/5 aspect-[4/5]" style={{ scrollbarWidth: "none" }} data-testid="gallery-track">
          {images.map((s, i) => (
            <button key={s + i} onClick={() => setZoom(true)} className="relative shrink-0 w-full h-full snap-center product-img cursor-zoom-in" aria-label="View full screen">
              <img src={img(s, 1228)} srcSet={`${img(s, 800)} 800w, ${img(s, 1228)} 1228w, ${img(s, 1600)} 1600w`} sizes="(min-width: 768px) 614px, 100vw" alt={`${title} — image ${i + 1}`} loading={i ? "lazy" : "eager"} draggable={false} className={`absolute inset-0 w-full h-full object-contain p-3 select-none ${dyed && i === 0 ? "opacity-0" : ""}`} data-testid={i === 0 ? "img-product-main" : undefined} />
              {dyed && i === 0 && <DyedPhoto hex={pick!.hex!} className="absolute inset-0 w-full h-full object-contain p-3" />}
            </button>
          ))}
        </div>
        {pick && <div className="absolute left-3 bottom-3 max-w-[calc(100%-1.5rem)] flex items-center gap-2.5 rounded-xl bg-[#1E0A3E]/95 ring-1 ring-[#D4AF37]/50 pl-2.5 pr-3.5 py-2 pointer-events-none" role="status" data-testid="text-photo-color"><span className="w-7 h-7 rounded-full ring-1 ring-white/50 shrink-0" style={{ background: pick.hex || "#888" }} /><span className="text-[13px] leading-snug text-[#F5F0E6]"><b className="text-[#F0D278]">Your color: {pick.name}</b>{note && <span className="block text-[12px]">{note}</span>}</span></div>}
        {n > 1 && <>
          <button onClick={() => go(idx - 1)} disabled={idx === 0} className={`${arrow} left-3 hidden md:grid`} aria-label="Previous image" data-testid="button-gallery-prev"><ChevronLeft size={20} /></button>
          <button onClick={() => go(idx + 1)} disabled={idx === n - 1} className={`${arrow} right-3 hidden md:grid`} aria-label="Next image" data-testid="button-gallery-next"><ChevronRight size={20} /></button>
          <div className="absolute top-3 right-3 text-[11px] px-2 py-0.5 rounded-full bg-black/55 text-white/85 md:hidden">{idx + 1} / {n}</div>
        </>}
      </div>
      {dots()}
      {n > 1 && (
        <div className="hidden md:flex gap-2.5 mt-3 overflow-x-auto pb-1">
          {images.map((s, i) => (
            <button key={s + i} onClick={() => go(i)} className={`shrink-0 w-[72px] h-[88px] rounded-lg overflow-hidden product-img ring-2 transition ${i === idx ? "ring-[#D4AF37]" : "ring-transparent opacity-70 hover:opacity-100"}`} data-testid={`button-thumb-${i}`}>
              <img src={img(s, 200)} alt="" className="w-full h-full object-contain p-1" />
            </button>
          ))}
        </div>
      )}
      {zoom && createPortal(
        <div className="fixed inset-0 z-[100] bg-[#1E0A3E] flex flex-col" role="dialog" aria-modal="true" data-testid="gallery-lightbox">
          <div className="flex justify-between items-center p-4 text-sm text-white/70"><span>{idx + 1} / {n}{odMade && pick && <span className="ml-3 text-[#F0D278]">{pick.name}. {slides[idx]?.from || (slides[idx]?.made ? `Digital preview, ${slides[idx].made}` : "Photograph")}.</span>}{pick && differs && <span className="ml-3 text-[#F0D278]">Your color: {pick.name}. {toLineup && idx === n - 1 ? "Every color together." : "Original photo, not your color."}</span>}</span><button onClick={() => setZoom(false)} className="w-10 h-10 rounded-full ring-1 ring-white/20 grid place-items-center hover:ring-[#D4AF37]" aria-label="Close" data-testid="button-lightbox-close"><X size={18} /></button></div>
          <div className="relative flex-1 min-h-0">
            <div ref={zTrack} onScroll={() => onScroll(zTrack.current)} className="flex h-full overflow-x-auto snap-x snap-mandatory no-scrollbar" style={{ scrollbarWidth: "none" }}>
              {images.map((s, i) => (
                <div key={s + i} className="shrink-0 w-full h-full snap-center grid place-items-center px-3">
                  <img src={img(s, 1800)} alt={`${title} — image ${i + 1}`} className="max-w-full max-h-full object-contain rounded-xl bg-white" draggable={false} />
                </div>
              ))}
            </div>
            {n > 1 && <>
              <button onClick={() => go(idx - 1, zTrack.current)} disabled={idx === 0} className={`${arrow} left-4 hidden md:grid`} aria-label="Previous image"><ChevronLeft size={20} /></button>
              <button onClick={() => go(idx + 1, zTrack.current)} disabled={idx === n - 1} className={`${arrow} right-4 hidden md:grid`} aria-label="Next image"><ChevronRight size={20} /></button>
            </>}
          </div>
          <div className="pb-6">{dots(true)}</div>
        </div>, document.body
      )}
    </div>
  );
}

const Kicker = ({ children }: { children: React.ReactNode }) => <h2 className="font-display uppercase text-sm tracking-[0.2em] text-[#D4AF37] mb-3">{children}</h2>;
/** Story, then why it feels different. Only the hoodies with their own copy have these. */
function HoodieStory({ id }: { id: number }) {
  const c = HOODIE_COPY[id];
  return (
    <div className="mt-9 space-y-9" data-testid="hoodie-story">
      <section><Kicker>Story</Kicker><p className="text-[15px] text-white/85 leading-relaxed">{c.story}</p></section>
      <section><Kicker>Why you'll feel the difference</Kicker>
        <ul className="space-y-3">{[WHY[0], ...c.points, ...WHY.slice(1)].map(([h, p]) => <li key={h} className="flex gap-2.5 text-sm text-white/75 leading-relaxed"><Check size={15} className="text-[#D4AF37] shrink-0 mt-1" /><span><b className="text-white">{h}</b> — {p}</span></li>)}</ul>
      </section>
    </div>
  );
}
function SizingReturns({ id }: { id: number }) {
  const c = HOODIE_COPY[id];
  return (
    <section className="mt-9" data-testid="sizing-returns">
      <Kicker>{c ? "Sizing & returns — please read before you order" : "Sizing & returns"}</Kicker>
      <div className="space-y-3 text-sm text-white/75 leading-relaxed">
        {c ? SIZING.map(([h, p]) => <p key={h}><b className="text-white">{h}</b> {p}</p>)
          : <><p><b className="text-white">{POLICY.promise.h}</b> {POLICY.promise.p}</p><p><b className="text-white">{POLICY.size.h}</b> {POLICY.size.p}</p><p>{POLICY.why}</p></>}
      </div>
      {c && <p className="font-display text-lg sm:text-xl text-[#F0D278] leading-snug mt-8" data-testid="hoodie-closing">{c.closing}</p>}
    </section>
  );
}

function ProductDetails({ d, fallback, title, sizes = [], garment }: { d: Details | null; fallback: string; title: string; sizes?: string[]; garment?: boolean }) {
  const [unit, setUnit] = useState(0);
  if (!d || (!d.intro.length && !d.features.length && !d.charts.length && !d.care.length)) {
    return fallback ? <div className="mt-8"><div className="font-display text-sm tracking-[0.2em] text-[#D4AF37] mb-3">DETAILS</div><p className="text-sm text-white/65 leading-relaxed">{fallback.slice(0, 900)}</p></div> : null;
  }
  const chart = d.charts[Math.min(unit, d.charts.length - 1)];
  // Sizes we sell that the supplier's chart leaves out. They get a row that says how the fit is settled, never an invented number.
  const beyond = chart && !garment ? ["13X", "14X"].filter((z) => sizes.some((s) => s.startsWith(z)) && !chart.rows.some((r) => sizeName(r[0]).startsWith(z))) : [];
  const ask = (z: string) => window.dispatchEvent(new CustomEvent("vx:open-chat", { detail: { prefill: `I'd like a ${z}. My chest and hip measurements are ` } }));
  return (
    <div className="mt-9 space-y-7">
      {(d.intro.length > 0 || d.features.length > 0) && (
        <div>
          <div className="font-display text-sm tracking-[0.2em] text-[#D4AF37] mb-3">DETAILS</div>
          {d.intro.map((t, i) => <p key={i} className="text-sm text-white/70 leading-relaxed mb-3">{t}</p>)}
          {d.features.length > 0 && <ul className="grid sm:grid-cols-2 gap-x-6 gap-y-2 mt-2">{tidyFeatures(title, d.features).map((f, i) => <li key={i} className="flex gap-2.5 text-sm text-white/75"><Check size={15} className="text-[#D4AF37] shrink-0 mt-0.5" />{f}</li>)}</ul>}
        </div>
      )}
      {chart && (
        <div id="size-chart" className="scroll-mt-28">
          <div className="flex items-center justify-between mb-3">
            <div className="font-display text-sm tracking-[0.2em] text-[#D4AF37]">SIZE CHART</div>
            {d.charts.length > 1 && <div className="flex rounded-full ring-1 ring-white/15 p-0.5 text-xs">{d.charts.map((_, i) => <button key={i} onClick={() => setUnit(i)} className={`px-3 py-1 rounded-full ${i === unit ? "gold-bg font-semibold" : "text-white/60"}`}>{i === 0 ? "Inches" : i === 1 ? "Centimeters" : `Chart ${i + 1}`}</button>)}</div>}
          </div>
          <div className="overflow-x-auto rounded-xl ring-1 ring-white/10" data-testid="table-size-chart">
            <table className="w-full text-[13px] whitespace-nowrap">
              <thead><tr className="bg-white/[0.06]">{chart.head.map((h, i) => <th key={i} className={`px-3.5 py-2.5 font-semibold text-white/90 ${i === 0 ? "text-left sticky left-0 bg-[#2B1055]" : "text-center"}`}>{h}</th>)}</tr></thead>
              <tbody>{chart.rows.map((r, ri) => <tr key={ri} className="border-t border-white/[0.06] odd:bg-white/[0.015]">{r.map((c, ci) => <td key={ci} className={`px-3.5 py-2 ${ci === 0 ? "font-semibold text-[#F0D278] sticky left-0 bg-[#1E0A3E]" : "text-center text-white/70"}`}>{c}</td>)}</tr>)}
                {beyond.map((z) => <tr key={z} className="border-t border-white/[0.06]" data-testid={`row-size-${z}`}><td className="px-3.5 py-2 font-semibold text-[#F0D278] sticky left-0 bg-[#1E0A3E]">{z}</td><td colSpan={chart.head.length - 1} className="px-3.5 text-left text-white/80"><button type="button" onClick={() => ask(z)} className="min-h-[44px] text-left whitespace-normal underline underline-offset-4 hover:text-[#F0D278]">Ask us to confirm your fit</button></td></tr>)}</tbody>
            </table>
          </div>
          <p className="text-xs text-white/45 mt-2">{garment ? "These are measurements of the garment laid flat, not your body. Compare them with one you already own." : "Body measurements. Between sizes? We recommend sizing up."}{beyond.length ? ` ${beyond.join(" and ")} can be ordered online, but the supplier's printed measurements end at 12X. Sizes 4X and up are final sale, so check the fit with us first.` : ""}</p>
        </div>
      )}
      {d.care.length > 0 && (
        <div><div className="font-display text-sm tracking-[0.2em] text-[#D4AF37] mb-3">CARE</div><ul className="space-y-1.5">{d.care.map((c, i) => <li key={i} className="text-sm text-white/65 flex gap-2.5"><span className="text-[#D4AF37]">·</span>{c}</li>)}</ul></div>
      )}
    </div>
  );
}

/** `preview`: a private look at an unpublished item. It can't be bought and sends nothing to ad tracking. */
export function Product({ id, preview }: { id: string; preview?: boolean }) {
  const k = new URLSearchParams(useSearch()).get("k") || "";
  const { data, isLoading } = useQuery<Detail>({ queryKey: preview ? ["/api/offduty/preview", id, k] : ["/api/products", id], ...(preview ? { queryFn: async () => (await apiRequest("GET", `/api/offduty/preview/${id}?k=${encodeURIComponent(k)}`)).json() } : {}) });
  const { data: cfg } = useQuery<Config>({ queryKey: ["/api/config"] });
  useMeta(preview ? undefined : data && productMeta(data));
  const cart = useCart();
  const { toast } = useToast();
  const [picked, setSel] = useState<string[]>([]);
  const sel = useMemo(() => picked.length ? picked : (data?.variants.find((v) => v.available) || data?.variants[0])?.options || [], [picked, data]);
  const [attrs, setAttrs] = useState<Record<string, string>>({});
  const [missing, setMissing] = useState<string[]>([]);
  // A color chosen on the homepage arrives already picked.
  const want = new URLSearchParams(useSearch()).get("color");
  useEffect(() => { const c = want && data?.choices?.find((x) => x.name === "Color")?.values.find((x) => x.v === want); if (c) setAttrs((a) => (a.Color ? a : { ...a, Color: c.v })); }, [data?.id, want]);
  const [qty, setQty] = useState(1);
  useEffect(() => {
    if (data && !preview) track("ViewContent", { content_ids: [String(data.id)], content_type: "product", content_name: data.title, content_category: data.category, value: data.price, currency: "USD" });
  }, [data?.id]);
  const variant = useMemo(() => data?.variants.find((v) => v.options.every((o, i) => o === sel[i])), [data, sel]);
  if (!isLoading && !data) return <NotFound />;
  if (!data) return <div className={`${wrap} pt-10 grid grid-cols-1 md:grid-cols-2 gap-10`}><div className="aspect-[4/5] rounded-2xl bg-white/5 animate-pulse" /><div className="space-y-4"><div className="h-8 bg-white/5 rounded w-3/4 animate-pulse" /><div className="h-6 bg-white/5 rounded w-1/4 animate-pulse" /></div></div>;
  const availableFor = (optIdx: number, val: string) => data.variants.some((v) => v.available && v.options[optIdx] === val && v.options.every((o, i) => i === optIdx || i > optIdx || o === sel[i]));
  const choices = data.choices || [];
  const colorHex = choices.find((c) => c.name === "Color")?.values.find((x) => x.v === attrs.Color)?.hex;
  const extra = choices.reduce((s, c) => s + (c.values.find((x) => x.v === attrs[c.name])?.addPrice || 0), 0);
  const unitPrice = (variant?.price ?? data.price) + extra;
  const addToBag = () => {
    if (!variant) return;
    const miss = choices.filter((c) => !attrs[c.name]).map((c) => c.name);
    if (miss.length) { setMissing(miss); toast({ title: `Please select a ${miss.join(" and ").toLowerCase()}` }); document.getElementById(`choice-${miss[0]}`)?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    const vt = prettySize(choices.length ? choices.map((c) => attrs[c.name]).join(" / ") : variant.options.filter((x) => x !== "Default Title").join(" / ") || "One size");
    track("AddToCart", { content_ids: [String(data.id)], content_type: "product", content_name: data.title, num_items: qty, value: Math.round(unitPrice * qty * 100) / 100, currency: "USD" });
    gtCart(Math.round(unitPrice * qty * 100) / 100);
    visitBag();
    cart.add({ key: `${variant.id}|${choices.map((c) => attrs[c.name]).join("|")}`, productId: data.id, variantId: variant.id, attrs: choices.length ? { ...attrs } : undefined, title: data.title, variantTitle: vt, image: data.image, price: Math.round(unitPrice * 100) / 100, qty, hex: colorHex });
  };
  return (
    <div className={`${wrap} pt-8`}>
      {preview && <p className="mb-5 rounded-xl ring-1 ring-[#D4AF37]/50 bg-[#D4AF37]/[0.07] px-4 py-3 text-sm" data-testid="text-preview">Private preview. Customers can't see this page yet, and it can't be ordered.</p>}
      <div className="text-xs text-white/45 mb-5"><Link href="/" className="hover:text-white">Home</Link> / <Link href="/shop" className="hover:text-white">Shop</Link> / <Link href={shopHref({ category: data.category })} className="hover:text-white">{collectionFor("category", data.category)?.h1 || data.category}</Link></div>
      <div className="grid grid-cols-1 md:grid-cols-[1.05fr_1fr] gap-8 lg:gap-14">
        <div className="md:sticky md:top-28 self-start -mx-4 sm:mx-0 px-4 sm:px-0"><Gallery images={data.images} title={showTitle(data.title)} pick={attrs.Color ? { id: data.id, name: attrs.Color, hex: colorHex, lineup: !!data.offDuty } : undefined} /></div>
        <div className="pb-24 md:pb-0">
          <div className="flex gap-2">{data.trending && <span className="gold-bg text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full">Trending</span>}{data.isNew && <span className="bg-[#2B1055] text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full">New</span>}</div>
          <h1 className="font-display text-xl sm:text-2xl leading-snug mt-3 text-white" data-testid="text-product-title">{showTitle(data.title)}</h1>
          {nameTail(data.title) && <p className="mt-1.5 text-sm text-white/65" data-testid="text-product-spec">{nameTail(data.title)}</p>}
          <div className="text-2xl font-semibold text-[#D4AF37] mt-3" data-testid="text-product-price">{money(unitPrice)}</div>
          <div className="text-xs text-white/50 mt-1">{cfg && `Free shipping over ${money(cfg.freeShipOver)}`}</div>
          <div className="gold-line my-6" />
          {choices.map((c) => {
            const picked = attrs[c.name];
            const err = missing.includes(c.name) && !picked;
            const pick = (v: string) => { setAttrs((a) => ({ ...a, [c.name]: v })); setMissing((m) => m.filter((x) => x !== c.name)); };
            return (
              <div key={c.name} id={`choice-${c.name}`} className="mb-6 scroll-mt-28">
                <div className="flex items-baseline justify-between mb-2.5 text-sm">
                  <div><span className={err ? "text-red-400" : "text-white/55"}>{c.name}:</span> <span className="font-semibold">{c.name === "Color" && picked && <span className="inline-block w-3.5 h-3.5 rounded-full ring-1 ring-white/50 mr-1.5 align-[-2px]" style={{ background: colorHex || "#888" }} />}{picked ? prettySize(picked) : <span className={err ? "text-red-400 font-normal" : "text-white/40 font-normal"}>Select a {c.name.toLowerCase()}</span>}</span></div>
                  {c.name === "Size" && data.details?.charts.length ? <a href="#size-chart" onClick={(e) => { e.preventDefault(); document.getElementById("size-chart")?.scrollIntoView({ behavior: "smooth" }); }} className="text-xs underline underline-offset-4 text-white/60 hover:text-[#D4AF37]">Size chart</a> : null}
                </div>
                {c.name === "Color" ? (
                  <div className="flex flex-wrap gap-2.5">
                    {c.values.map((v) => (
                      <button key={v.v} onClick={() => pick(v.v)} title={v.v} aria-label={v.v} aria-pressed={picked === v.v} className={`group flex items-center gap-2 h-10 pl-1.5 pr-3.5 rounded-full ring-1 transition text-[13px] ${picked === v.v ? "ring-[#D4AF37] bg-[#D4AF37]/10 text-[#F0D278] font-semibold" : "ring-white/15 hover:ring-white/40 text-white/80"}`} data-testid={`button-color-${v.v}`}>
                        <span className="w-7 h-7 rounded-full ring-1 ring-white/25 shadow-inner" style={{ background: v.hex || "#888" }} />{v.v}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {c.values.map((v) => (
                      <button key={v.v} onClick={() => pick(v.v)} aria-pressed={picked === v.v} className={`min-w-[52px] h-11 px-3.5 rounded-lg text-[13px] ring-1 transition flex flex-col items-center justify-center leading-tight ${picked === v.v ? "ring-[#D4AF37] bg-[#D4AF37]/10 text-[#F0D278] font-semibold" : err ? "ring-red-400/50" : "ring-white/15 hover:ring-white/40"}`} data-testid={`button-size-${v.v}`}>
                        <span>{prettySize(v.v)}</span>{v.addPrice > 0 && <span className="text-[10px] text-white/45 font-normal">+{money(v.addPrice).replace(".00", "")}</span>}
                      </button>
                    ))}
                  </div>
                )}
                {c.name === "Size" && picked && /^(?:[4-9]|1[0-9])X\b/i.test(sizeName(picked)) && (
                  <p className="text-xs text-white/55 mt-2.5" data-testid="text-final-sale">Sizes 4X and up are made to order and final sale. Check the size chart before ordering. <Link href="/returns" className="underline hover:text-white">Returns</Link></p>
                )}
              </div>
            );
          })}
          {data.options.map((opt, oi) => opt.values.length === 1 && opt.values[0] === "Default Title" ? null : (
            <div key={opt.name} className="mb-6">
              <div className="text-sm mb-2.5"><span className="text-white/55">{opt.name}:</span> <span className="font-semibold">{prettySize(sel[oi] || "")}</span></div>
              <div className="flex flex-wrap gap-2">
                {opt.values.map((v) => {
                  const ok = availableFor(oi, v);
                  const on = sel[oi] === v;
                  return (
                    <button key={v} onClick={() => {
                      const next = [...sel]; next[oi] = v;
                      if (!data.variants.some((x) => x.available && x.options.every((o, i) => o === next[i]))) {
                        const fit = data.variants.find((x) => x.available && x.options[oi] === v);
                        if (fit) { setSel(fit.options); return; }
                      }
                      setSel(next);
                    }} className={`min-w-[48px] h-10 px-3.5 rounded-lg text-[13px] ring-1 transition ${on ? "ring-[#D4AF37] bg-[#D4AF37]/10 text-[#F0D278] font-semibold" : ok ? "ring-white/15 hover:ring-white/40" : "ring-white/5 text-white/30 line-through"}`} data-testid={`button-option-${oi}-${v}`}>{prettySize(v)}</button>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="flex gap-3 items-center fixed md:static bottom-0 inset-x-0 z-30 bg-[#1E0A3E]/95 md:bg-transparent backdrop-blur md:backdrop-blur-none p-4 md:p-0 border-t border-white/10 md:border-0">
            <div className="flex items-center h-12 rounded-full ring-1 ring-white/15">
              <button onClick={() => setQty(Math.max(1, qty - 1))} className="w-11 h-full grid place-items-center" aria-label="Decrease" data-testid="button-qty-minus"><Minus size={16} /></button>
              <span className="w-6 text-center text-sm" data-testid="text-qty">{qty}</span>
              <button onClick={() => setQty(Math.min(50, qty + 1))} className="w-11 h-full grid place-items-center" aria-label="Increase" data-testid="button-qty-plus"><Plus size={16} /></button>
            </div>
            <button disabled={!variant?.available || preview} onClick={addToBag} className={`${goldBtn} flex-1`} data-testid="button-add-to-cart">
              {!variant?.available ? "Sold out" : choices.some((c) => !attrs[c.name]) ? `Select ${choices.filter((c) => !attrs[c.name]).map((c) => c.name.toLowerCase()).join(" & ")}` : `Add to bag · ${money(unitPrice * qty)}`}
            </button>
          </div>
          {data.logoCopy && <p className="mt-7 text-sm text-white/80 leading-relaxed" data-testid="text-logo-copy"><b className="text-white">Finished with the Veroluxus logo.</b> Embroidered at the left chest, with our monogram stitched on the pants.</p>}
          <ul className="mt-7 space-y-2.5 text-sm text-white/70">
            <li className="flex gap-2.5"><Truck size={17} className="text-[#D4AF37] shrink-0" /> {data.offDuty?.delivery || "Ships from our US partner in 3–7 business days"}</li>
            <li className="flex gap-2.5"><Lock size={17} className="text-[#D4AF37] shrink-0" /> Secure, encrypted checkout</li>
            <li className="flex gap-2.5"><Package size={17} className="text-[#D4AF37] shrink-0" /> Tracking emailed as soon as it ships</li>
            {data.offDuty && <li className="flex gap-2.5" data-testid="text-offduty-returns"><RotateCcw size={17} className="text-[#D4AF37] shrink-0" /><span>{data.offDuty.returns}. <Link href="/returns" className="underline hover:text-white">Returns</Link></span></li>}
          </ul>
          {data.offDuty && HOODIE_COPY[data.id] && <HoodieStory id={data.id} />}
          <ProductDetails sizes={(choices.find((c) => c.name === "Size")?.values || []).map((v) => sizeName(v.v))} d={data.details} title={data.title} fallback={data.body} garment={!!data.offDuty} />
          {data.offDuty && <SizingReturns id={data.id} />}
        </div>
      </div>
      <Reviews list={data.reviews} />
      {data.related.length > 0 && (
        <section className="pt-20"><SectionHead kicker="Complete the look" title="You may also like" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-8">{data.related.map((p) => <ProductCard key={p.id} p={p} />)}</div>
        </section>
      )}
    </div>
  );
}

// ---------------- Cart drawer ----------------
export function CartDrawer() {
  const cart = useCart();
  const { data: cfg } = useQuery<Config>({ queryKey: ["/api/config"] });
  const [, navigate] = useLocation();
  const left = cfg ? Math.max(0, cfg.freeShipOver - cart.wear) : 0;
  return (
    <Sheet open={cart.open} onOpenChange={cart.setOpen}>
      <SheetContent className="w-full sm:max-w-md bg-[#1E0A3E] border-white/10 flex flex-col p-0">
        <SheetHeader className="p-5 border-b border-white/10"><SheetTitle className="font-display gold-text text-left">Your bag ({cart.count})</SheetTitle></SheetHeader>
        {cfg && cart.wear > 0 && (
          <div className="px-5 pt-4">
            <div className="text-xs text-white/70">{left > 0 ? <>You're <b className="text-[#D4AF37]">{money(left)}</b> away from free shipping{cart.wear < cart.subtotal && " on clothing"}</> : <span className="text-[#D4AF37] font-semibold">You've unlocked free shipping{cart.wear < cart.subtotal && " on clothing"}</span>}</div>
            <div className="h-1.5 rounded-full bg-white/10 mt-2 overflow-hidden"><div className="h-full gold-bg" style={{ width: `${Math.min(100, (cart.wear / cfg.freeShipOver) * 100)}%` }} /></div>
          </div>
        )}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {!cart.lines.length && <div className="text-center pt-16"><p className="text-white/60">Your bag is empty.</p><button onClick={() => { cart.setOpen(false); navigate("/shop"); }} className={`${goldBtn} mt-5`}>Start shopping</button></div>}
          {cart.lines.map((l) => (
            <div key={l.key} className="flex gap-4" data-testid={`row-cart-${l.variantId}`}>
              <div className="relative w-20 h-24 rounded-lg product-img shrink-0 overflow-hidden"><LineThumb l={l} w={200} className={`w-full h-full ${isDept(l.productId) ? "object-cover" : "object-contain p-1"}`} /></div>
              <div className="flex-1 min-w-0">
                <div className="text-sm leading-snug line-clamp-2">{showTitle(l.title)}</div>
                <div className="text-xs text-white/50 mt-1">{[nameTail(l.title), l.variantTitle].filter(Boolean).join(" · ")}</div>
                <div className="flex items-center justify-between mt-2.5">
                  {isDigitalItem(l.productId, l.variantId) ? <span className="text-xs text-white/60">Instant download</span> : <div className="flex items-center h-8 rounded-full ring-1 ring-white/15">
                    <button onClick={() => cart.setQty(l.key, l.qty - 1)} className="w-8 grid place-items-center" aria-label="Decrease"><Minus size={13} /></button>
                    <span className="w-5 text-center text-xs">{l.qty}</span>
                    <button onClick={() => cart.setQty(l.key, Math.min(l.qty + 1, offerOf(l.productId, l.variantId)?.offer.max ?? 50))} className="w-8 grid place-items-center" aria-label="Increase"><Plus size={13} /></button>
                  </div>}
                  <div className="text-sm font-semibold text-[#D4AF37]">{money(l.price * l.qty)}</div>
                </div>
              </div>
              <button onClick={() => cart.setQty(l.key, 0)} className="self-start text-white/40 hover:text-white" aria-label="Remove" data-testid={`button-remove-${l.variantId}`}><X size={16} /></button>
            </div>
          ))}
        </div>
        {cart.count > 0 && (
          <div className="p-5 border-t border-white/10">
            <div className="flex justify-between text-sm"><span className="text-white/60">Subtotal</span><span className="font-semibold" data-testid="text-cart-subtotal">{money(cart.subtotal)}</span></div>
            <button onClick={() => { cart.setOpen(false); navigate("/checkout"); }} className={`${goldBtn} w-full mt-4`} data-testid="button-checkout">Checkout <Lock size={15} /></button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

/** One optional add-on for orders we ship. Never added on its own, and one tap puts it away. */
function Bump({ on }: { on: boolean }) {
  const cart = useCart(), kit = kitById(BUMP.id)!, full = kit.offers[0].price;
  const [gone, setGone] = useState(() => { try { return sessionStorage.getItem("vx_nobump") === "1"; } catch { return false; } });
  if (!on || gone || cart.lines.some((l) => l.productId === ALL.id || l.productId === BUMP.id && isDigitalItem(l.productId, l.variantId))) return null;
  return (
    <div className="mt-6 border-t border-white/10 pt-5 flex gap-4" data-testid="card-bump">
      <img src={`/dp/${kit.hero}-640.webp`} alt="" className="w-16 h-20 rounded-md object-cover shrink-0" />
      <div className="min-w-0 text-sm">
        <div className="font-semibold leading-snug">{kit.title}, download</div>
        <p className="text-xs text-white/65 mt-1 leading-relaxed">Report sheets, call scripts and a 90-day tracker. ${BUMP.price} with this order, ${full} on its own.</p>
        <div className="flex items-center gap-5 mt-2">
          <button type="button" onClick={() => cart.add({ key: `dp${BUMP.id}|${BUMP.v}`, productId: BUMP.id, variantId: BUMP.v, title: kit.title, variantTitle: "Download", image: `/dp/${kit.hero}-640.webp`, price: BUMP.price, qty: 1 }, true)} className="h-9 px-4 rounded-full ring-1 ring-[#D4AF37] text-[#F0D278] text-xs font-semibold hover:bg-[#D4AF37]/10" data-testid="button-bump-add">Add for ${BUMP.price}</button>
          <button type="button" onClick={() => { setGone(true); try { sessionStorage.setItem("vx_nobump", "1"); } catch {} }} className="h-9 text-xs text-white/60 hover:text-white underline underline-offset-4" data-testid="button-bump-dismiss">No thanks</button>
        </div>
      </div>
    </div>
  );
}

// ---------------- Checkout ----------------
const STATES = "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" ");
export function Checkout() {
  const cart = useCart();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const { data: cfg } = useQuery<Config>({ queryKey: ["/api/config"] });
  const [f, setF] = useState({ email: "", name: "", phone: "", address1: "", address2: "", city: "", state: "", zip: "" });
  const [err, setErr] = useState<Record<string, string>>({});
  const [agree, setAgree] = useState(false);
  const items = cart.lines.map((l) => ({ productId: l.productId, variantId: l.variantId, qty: l.qty, attrs: l.attrs }));
  const files = cart.lines.filter((l) => isDigitalItem(l.productId, l.variantId)), prints = cart.lines.filter((l) => isDept(l.productId) && !files.includes(l));
  const ships = files.length < cart.lines.length, wears = cart.wear > 0, book = prints.some((l) => offerOf(l.productId, l.variantId)?.offer.comps?.some((c) => c.supplier === "Lulu"));
  const { data: quote } = useQuery<{ subtotal: number; shipping: number; total: number; wearShipping?: number | null; printShipping?: number }>({
    queryKey: ["/api/quote", JSON.stringify(items)], enabled: items.length > 0,
    queryFn: async () => (await apiRequest("POST", "/api/quote", { items })).json(),
  });
  const pay = useMutation({
    mutationFn: async () => {
      const noAds = adsOptedOut();
      const ids = noAds ? {} as { fbp?: string; fbc?: string } : fbIds();
      const r = await (await apiRequest("POST", "/api/checkout", { ...f, state: f.state.toUpperCase(), items, acceptTerms: agree, ...(noAds ? { adsOptOut: true } : {}), ...(ids.fbp ? { fbp: ids.fbp } : {}), ...(ids.fbc ? { fbc: ids.fbc } : {}) })).json();
      track("InitiateCheckout", { content_ids: Array.from(new Set(cart.lines.map((l) => String(l.productId)))), content_type: "product", num_items: cart.count, value: quote?.subtotal ?? cart.subtotal, currency: "USD" });
      if (r.mode === "stripe") { window.top!.location.href = r.url; return r; }
      await apiRequest("POST", `/api/orders/${r.orderId}/test-pay`);
      return r;
    },
    onSuccess: (r) => { if (r.mode !== "stripe") { cart.clear(); navigate(orderHref(r.number, f.email, true)); } },
    onError: (e: any) => toast({ title: "Checkout problem", description: String(e.message).replace(/^\d+:\s*/, "").replace(/^\{"message":"|"\}$/g, ""), variant: "destructive" }),
  });
  const submit = (e: any) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!/^\S+@\S+\.\S+$/.test(f.email)) er.email = "Enter a valid email";
    if (f.name.trim().split(/\s+/).length < 2) er.name = "First and last name";
    if (book && f.phone.replace(/\D/g, "").length < 10) er.phone = "The courier needs a phone number";
    if (ships) {
    if (f.address1.trim().length < 3) er.address1 = "Street address required";
    if (f.city.trim().length < 2) er.city = "City required";
    if (!STATES.includes(f.state.toUpperCase())) er.state = "Choose a state";
    if (!/^\d{5}(-\d{4})?$/.test(f.zip)) er.zip = "5-digit ZIP";
    }
    if (!agree) er.agree = "Please agree to continue";
    setErr(er);
    if (!Object.keys(er).length) pay.mutate();
  };
  if (!cart.lines.length) return <div className={`${wrap} py-24 text-center`}><h1 className="font-display text-xl gold-text">Your bag is empty</h1><Link href="/shop" className={`${goldBtn} mt-6`}>Shop scrubs</Link></div>;
  const field = (k: keyof typeof f, label: string, props: any = {}) => (
    <label className={`block ${props.className || ""}`}>
      <span className="text-xs text-white/60">{label}</span>
      <input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...props} className={`mt-1.5 w-full h-12 rounded-xl bg-white/5 ring-1 ${err[k] ? "ring-red-500" : "ring-white/10"} px-4 text-sm outline-none focus:ring-[#D4AF37]`} data-testid={`input-${k}`} />
      {err[k] && <span className="text-xs text-red-400 mt-1 block">{err[k]}</span>}
    </label>
  );
  return (
    <div className={`${wrap} pt-10`}>
      <h1 className="font-display text-2xl gold-text">Checkout</h1>
      {cfg && !cfg.livepayments && <div className="mt-4 rounded-xl ring-1 ring-[#F0D278]/40 bg-[#2B1055]/15 px-4 py-3 text-sm text-white/80" data-testid="text-test-mode">Preview mode: card payments aren't connected yet, so placing an order runs the full order flow without charging anyone.</div>}
      <form onSubmit={submit} className="grid grid-cols-1 lg:grid-cols-[1.3fr_1fr] gap-10 mt-8">
        <div className="space-y-8">
          <div><div className="font-display text-sm tracking-[0.2em] text-[#D4AF37] mb-4">CONTACT</div>
            <div className="grid sm:grid-cols-2 gap-4">{field("email", "Email", { type: "email", autoComplete: "email" })}{field("phone", book ? "Phone (the courier needs one)" : ships ? "Phone (optional, for delivery updates)" : "Phone (optional)", { type: "tel", autoComplete: "tel" })}</div></div>
          <div><div className="font-display text-sm tracking-[0.2em] text-[#D4AF37] mb-4">{ships ? "SHIPPING ADDRESS" : "YOUR NAME"}</div>
            <div className="grid sm:grid-cols-6 gap-4">
              {field("name", "Full name", { autoComplete: "name", className: "sm:col-span-6" })}
              {ships && <>
              {field("address1", "Street address", { autoComplete: "address-line1", className: "sm:col-span-6" })}
              {field("address2", "Apt, suite (optional)", { autoComplete: "address-line2", className: "sm:col-span-6" })}
              {field("city", "City", { autoComplete: "address-level2", className: "sm:col-span-3" })}
              <label className="block sm:col-span-1"><span className="text-xs text-white/60">State</span>
                <select value={f.state} onChange={(e) => setF({ ...f, state: e.target.value })} className={`mt-1.5 w-full h-12 rounded-xl bg-white/5 ring-1 ${err.state ? "ring-red-500" : "ring-white/10"} px-3 text-sm outline-none`} data-testid="select-state">
                  <option value="">—</option>{STATES.map((s) => <option key={s}>{s}</option>)}
                </select>{err.state && <span className="text-xs text-red-400 mt-1 block">{err.state}</span>}</label>
              {field("zip", "ZIP", { autoComplete: "postal-code", inputMode: "numeric", className: "sm:col-span-2" })}
              </>}
            </div>
            <p className="text-xs text-white/45 mt-3">{ships ? "We currently ship within the United States." : "Nothing in this order ships. Your files are ready right after payment."}</p>
          </div>
        </div>
        <aside className="lg:sticky lg:top-28 self-start rounded-2xl bg-[#2B1055] ring-1 ring-white/10 p-6">
          <div className="font-display text-sm tracking-[0.2em] text-[#D4AF37] mb-4">ORDER SUMMARY</div>
          <div className="space-y-4 max-h-72 overflow-y-auto pr-1">
            {cart.lines.map((l) => (
              <div key={l.key} className="flex gap-3 text-sm">
                <div className="relative w-14 h-16 shrink-0"><div className="relative w-full h-full rounded-md product-img overflow-hidden"><LineThumb l={l} w={160} className={`w-full h-full ${isDept(l.productId) ? "object-cover" : "object-contain p-0.5"}`} /></div><span className="absolute -top-2 -right-2 bg-[#2B1055] text-[10px] rounded-full w-5 h-5 grid place-items-center">{l.qty}</span></div>
                <div className="flex-1 min-w-0"><div className="line-clamp-1">{showTitle(l.title)}</div><div className="text-xs text-white/50">{l.variantTitle}</div></div>
                <div>{money(l.price * l.qty)}</div>
              </div>
            ))}
          </div>
          {ships && cfg?.digital?.live && <Bump on={!!cfg.digital.on.bump} />}
          <div className="gold-line my-5" />
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-white/60">Subtotal</span><span>{quote ? money(quote.subtotal) : "…"}</span></div>
            {quote?.printShipping ? <>{quote.wearShipping != null && <div className="flex justify-between"><span className="text-white/60">Shipping, clothing</span><span>{quote.wearShipping ? money(quote.wearShipping) : "Free"}</span></div>}<div className="flex justify-between"><span className="text-white/60">Shipping, printed items</span><span data-testid="text-print-shipping">{money(quote.printShipping)}</span></div></> : <div className="flex justify-between"><span className="text-white/60">Shipping</span><span data-testid="text-shipping">{quote && !ships ? "None" : quote ? (quote.shipping ? money(quote.shipping) : "Free") : "…"}</span></div>}
            <div className="flex justify-between text-base font-semibold pt-2"><span>Total</span><span className="text-[#D4AF37]" data-testid="text-total">{quote ? money(quote.total) : "…"}</span></div>
          </div>
          <label className="flex items-start gap-3 mt-6 text-[12.5px] text-white/65 leading-snug cursor-pointer" data-testid="label-agree">
            <input type="checkbox" checked={agree} onChange={(e) => { setAgree(e.target.checked); if (e.target.checked) setErr((x) => { const { agree: _, ...rest } = x; return rest; }); }} className="mt-0.5 w-[18px] h-[18px] shrink-0 accent-[#D4AF37]" data-testid="checkbox-agree" />
            <span>I agree to the <Link href="/terms" className="underline text-white/85 hover:text-[#F0D278]">Terms of Use</Link> and <Link href="/returns" className="underline text-white/85 hover:text-[#F0D278]">Return Policy</Link>{wears && ", including that sizes 4X and up are final sale"}.</span>
          </label>
          {cart.lines.some((l) => isOffDuty(l.productId)) && <p className="mt-2.5 pl-[30px] text-[12.5px] text-white/65 leading-snug" data-testid="text-offduty-terms">Off-Duty items: <b className="text-white/85">{POLICY.promise.h}</b> {POLICY.promise.p} <b className="text-white/85">{POLICY.size.h}</b> {POLICY.size.p} {POLICY.why} Delivery times are on each product page. Packages may arrive separately.</p>}
          {!!(files.length || prints.length) && <p className="mt-2.5 pl-[30px] text-[12.5px] text-white/65 leading-snug" data-testid="text-digital-terms">{files.length > 0 && `${DIGITAL_REFUND} `}{prints.length > 0 && `${PRINT_REFUND} Printed items are made to order and ship separately. `}We'll add your email to our customer list; you can opt out anytime.</p>}
          {err.agree && <span className="text-xs text-red-400 mt-1.5 block" data-testid="text-agree-error">{err.agree}</span>}
          <button type="submit" disabled={pay.isPending || !quote} className={`${goldBtn} w-full mt-4`} data-testid="button-place-order">{pay.isPending ? "Processing…" : cfg?.livepayments ? <>Continue to secure payment <Lock size={15} /></> : <>Place preview order <Lock size={15} /></>}</button>
          <p className="text-[11px] text-white/40 text-center mt-3">Payments processed securely by Stripe. We never see your card number.</p>
        </aside>
      </form>
    </div>
  );
}

// ---------------- Order status / tracking ----------------
const STEPS = [["paid", "Confirmed"], ["placed", "Preparing"], ["shipped", "Shipped"], ["delivered", "Delivered"]] as const;
export function OrderStatus() {
  const { number } = useParams<{ number: string }>();
  const search = new URLSearchParams(useSearch());
  const email = search.get("email") || orderEmail(number);
  const cart = useCart();
  const { data, isLoading, error } = useQuery<any>({
    queryKey: ["/api/track", number, email],
    queryFn: async () => (await apiRequest("GET", `/api/track/${number}?email=${encodeURIComponent(email)}`)).json(),
  });
  const justPaid = search.get("paid") === "1";
  useEffect(() => {
    if (!data || !justPaid || data.status === "pending_payment" || data.status === "cancelled") return;
    const k = "vx_px_" + data.number;
    try { if (localStorage.getItem(k)) return; localStorage.setItem(k, "1"); } catch {}
    cart.clear();
    track("Purchase", {
      content_ids: Array.from(new Set(data.items.map((l: any) => String(l.productId)))), content_type: "product",
      num_items: data.items.reduce((s: number, l: any) => s + l.qty, 0), value: data.subtotal, currency: "USD", order_id: data.number,
    }, data.number);
    gtPurchase(Number(data.total));
  }, [data?.number, data?.status]);
  if (isLoading) return <div className={`${wrap} py-24 text-center text-white/50`}>Loading your order…</div>;
  if (error || !data) return <div className={`${wrap} py-24 text-center`}><p className="font-display text-lg">We couldn't find that order.</p><Link href="/track" className={`${ghostBtn} mt-6`}>Try again</Link></div>;
  const idx = STEPS.findIndex(([s]) => s === data.status);
  const live = data.status !== "pending_payment" && data.status !== "cancelled", files = data.items.filter((l: any) => isDigitalItem(l.productId, l.variantId)), onlyFiles = files.length === data.items.length;
  return (
    <div className={`${wrap} pt-12 max-w-3xl`}>
      <div className="text-center">
        <CircleCheck className="mx-auto text-[#D4AF37]" size={48} strokeWidth={1.4} />
        <h1 className="font-display text-2xl gold-text mt-4" data-testid="text-order-heading">{data.status === "pending_payment" ? "Awaiting payment" : `Thank you, ${data.name.split(" ")[0]}`}</h1>
        <p className="text-white/60 mt-2 text-sm">Order <b className="text-white" data-testid="text-order-number">{data.number}</b>{!onlyFiles && <> · shipping to {data.city}, {data.state}</>}</p>
        {data.mode === "test" && <p className="text-xs text-[#F0D278] mt-2">Preview order, no card was charged.</p>}
      </div>
      {live && data.downloads && <div className="mt-10"><DownloadList d={data.downloads} /></div>}
      {live && !onlyFiles && (
        <div className="grid grid-cols-4 gap-2 mt-10">
          {STEPS.map(([s, l], i) => (
            <div key={s} className="text-center">
              <div className={`h-1.5 rounded-full ${i <= idx ? "gold-bg" : "bg-white/10"}`} />
              <div className={`text-xs mt-2 ${i <= idx ? "text-[#D4AF37] font-semibold" : "text-white/40"}`}>{l}</div>
            </div>
          ))}
        </div>
      )}
      {data.shipments && data.status !== "pending_payment" && data.status !== "cancelled" ? data.shipments.map((s: any, i: number) => (
        <div key={i} className="mt-4 first-of-type:mt-8 rounded-xl bg-white/5 ring-1 ring-white/10 p-4 text-sm" data-testid={`shipment-${i}`}>
          <div className="flex justify-between gap-3"><b>{data.shipments.length > 1 ? `Package ${i + 1} of ${data.shipments.length}` : "Your package"}</b><span className="text-[#D4AF37]">{STEPS.find(([x]) => x === s.status)?.[1]}</span></div>
          <p className="text-white/65 mt-1.5">{s.items.map((l: any) => `${l.qty} × ${showTitle(l.title)}`).join(", ")}</p>
          {s.tracking && <p className="mt-1.5"><span className="text-white/60">Tracking ({s.carrier}):</span> <b className="break-all">{s.tracking}</b></p>}
        </div>
      )) : data.tracking && <div className="mt-8 rounded-xl bg-white/5 ring-1 ring-white/10 p-4 text-sm"><span className="text-white/60">Tracking ({data.carrier}):</span> <b data-testid="text-tracking">{data.tracking}</b></div>}
      <div className="mt-8 rounded-2xl bg-[#2B1055] ring-1 ring-white/10 p-6">
        {data.items.map((l: any, i: number) => (
          <div key={i} className="flex gap-3 text-sm py-2.5">
            <div className={`w-12 h-14 rounded-md product-img shrink-0 ${isDept(l.productId) ? "overflow-hidden" : ""}`}><img src={img(l.image, 140)} alt="" className={`w-full h-full ${isDept(l.productId) ? "object-cover" : "object-contain"}`} /></div>
            <div className="flex-1"><div className="line-clamp-1">{showTitle(l.title)}</div><div className="text-xs text-white/50">{l.variantTitle} · Qty {l.qty}</div></div>
            <div>{money(l.price * l.qty)}</div>
          </div>
        ))}
        <div className="gold-line my-4" />
        {data.shipping > 0 && data.items.some((l: any) => isDept(l.productId)) && <div className="flex justify-between text-sm mb-2" data-testid="text-order-shipping"><span className="text-white/60">Shipping</span><span>{money(data.shipping)}</span></div>}
        <div className="flex justify-between font-semibold"><span>Total</span><span className="text-[#D4AF37]">{money(data.total)}</span></div>
      </div>
      {!(onlyFiles && justPaid) && <ReviewOrder data={data} email={email} />}
      <p className="text-sm text-white/55 text-center mt-6">{onlyFiles ? (data.downloads ? "We also emailed you a link to these files. To find them later, open Track order." : "Contact us if you need help with this order.") : data.shipments ? <>We'll email tracking for each package as it ships.{Array.from(new Set<string>(data.items.filter((l: any) => !files.includes(l)).map((l: any) => l.delivery ? `${data.items.filter((x: any) => x.delivery === l.delivery).map((x: any) => showTitle(x.title)).join(", ")}: ${l.delivery[0].toLowerCase() + l.delivery.slice(1).replace(/\.$/, "")}.` : "Scrubs usually ship within 3–7 business days."))).map((t) => <span key={t} className="block mt-1">{t}</span>)}</> : "We'll email you tracking as soon as your order ships, usually within 3–7 business days."}</p>
      <div className="text-center mt-6"><Link href="/shop" className={ghostBtn}>Continue shopping</Link></div>
    </div>
  );
}

export function Track() {
  useMeta(STATIC_META["/track"]);
  const [, navigate] = useLocation();
  const [n, setN] = useState(""); const [e, setE] = useState("");
  return (
    <div className={`${wrap} py-16 max-w-md`}>
      <h1 className="font-display text-2xl gold-text text-center">Track your order</h1>
      <p className="text-sm text-white/55 text-center mt-2">Enter the order number from your confirmation email.</p>
      <form onSubmit={(ev) => { ev.preventDefault(); if (n && e) navigate(orderHref(n.trim().toUpperCase(), e.trim())); }} className="mt-8 space-y-4">
        <input value={n} onChange={(ev) => setN(ev.target.value)} placeholder="Order number (e.g. VX4K2P9A31)" className="w-full h-12 rounded-xl bg-white/5 ring-1 ring-white/10 px-4 text-sm outline-none focus:ring-[#D4AF37]" data-testid="input-track-number" />
        <input value={e} onChange={(ev) => setE(ev.target.value)} type="email" placeholder="Email used at checkout" className="w-full h-12 rounded-xl bg-white/5 ring-1 ring-white/10 px-4 text-sm outline-none focus:ring-[#D4AF37]" data-testid="input-track-email" />
        <button className={`${goldBtn} w-full`} data-testid="button-track">Find my order</button>
      </form>
    </div>
  );
}

export function Policies() {
  useMeta(STATIC_META["/policies"]);
  const { data: cfg } = useQuery<Config>({ queryKey: ["/api/config"] });
  return (
    <div className={`${wrap} py-14 max-w-3xl`}>
      <Logo />
      <h1 className="font-display text-2xl gold-text mt-8">Shipping & sizing</h1>
      <div className="space-y-6 mt-6 text-sm text-white/70 leading-relaxed">
        <div><h2 className="font-semibold text-white mb-1">Shipping</h2><p>Orders ship from our US fulfillment partner and usually arrive within 3–7 business days after dispatch. Shipping is free on orders over $75. Tracking is emailed as soon as your package leaves the warehouse.{cfg?.offDuty && " Off-Duty hoodies, crewnecks and tees are printed after you order and ship separately; each product page has its own delivery estimate."}</p></div>
        <div><h2 className="font-semibold text-white mb-1">Sizing</h2><p>Most styles run in standard US scrub sizing from XXS to 14X; a few stop earlier. We write extended sizes as 2X, 3X and so on, which is the same as 2XL and 3XL. Unisex styles fit relaxed; women's styles are tailored through the waist. Between sizes? Size up for stretch-free poplin. Our <Link href="/guides/scrub-size-guide" className="underline hover:text-white">size guide</Link> has measurements up to 12X. For 13X or 14X, send us your measurements in chat first.</p></div>
        <div><h2 className="font-semibold text-white mb-1">Returns & exchanges</h2><p>Unworn, unwashed items with tags can be returned or exchanged within 14 days of delivery. Extended sizes 4X and up are made to order and final sale. <Link href="/returns" className="underline hover:text-white">Read the full Return & Refund Policy</Link>.</p>{cfg?.offDuty && <p className="mt-3">Off-Duty hoodies, crewnecks and tees: <b className="text-white/85">{POLICY.promise.h}</b> {POLICY.promise.p} <b className="text-white/85">{POLICY.size.h}</b> {POLICY.size.p} {POLICY.why}</p>}</div>
        <div><h2 className="font-semibold text-white mb-1">Questions</h2><p>Tap <b className="text-white/85">Need help?</b> on any page for instant answers, or reply to your order confirmation email and our team will help with sizing, order changes and delivery questions.</p></div>
      </div>
    </div>
  );
}
