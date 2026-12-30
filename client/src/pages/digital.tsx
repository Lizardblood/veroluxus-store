/** Veroluxus Digital & Print: the department page, one page per kit, the free planner and the downloads page. */
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight, Check, Download, Lock } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useCart, money, type Config } from "@/lib/store";
import { track } from "@/lib/pixel";
import { gtCart } from "@/lib/groundtruth";
import { visitBag } from "@/lib/visits";
import { useMeta } from "@/lib/meta";
import { Faq } from "@/pages/guides";
import { Reviews, type Review } from "@/components/reviews";
import NotFound from "@/pages/not-found";
import { CREDIBILITY, DIGITAL_REFUND, DISCLAIMER, DOWNLOADS_META, EDITION, FREE_META, LICENSE, PREVIEW_NOTE, PRINT_REFUND, PRINT_SPEC, UPDATES, deptMeta, faqFor, fileInfo, kitBySlug, kitMeta, kitPath, kitsOn, offersOn, printOn, type Kit, type Offer } from "@shared/digital";

const wrap = "max-w-7xl mx-auto px-4 sm:px-6";
const goldBtn = "gold-bg font-semibold rounded-full px-7 h-12 inline-flex items-center justify-center gap-2 hover:brightness-110 transition disabled:opacity-50";
const ghostBtn = "rounded-full px-7 h-12 inline-flex items-center justify-center gap-2 ring-1 ring-white/20 hover:ring-[#D4AF37] hover:text-[#D4AF37] transition";
const h2 = "font-display text-xl sm:text-2xl gold-text";
const price = (n: number) => (Number.isInteger(n) ? `$${n}` : money(n));
const errText = (e: any) => String(e?.message || "").replace(/^\d+:\s*/, "").replace(/^\{"message":"|"\}$/g, "") || "That didn't go through. Please try again.";

function Pic({ src, alt, sizes, eager, className = "" }: { src: string; alt: string; sizes: string; eager?: boolean; className?: string }) {
  const full = src.replace("-640.webp", ".webp");
  return <img src={full} srcSet={`${full.replace(".webp", "-640.webp")} 640w, ${full} 1200w`} sizes={sizes} alt={alt} loading={eager ? "eager" : "lazy"} {...(eager ? { fetchpriority: "high" } as any : {})} decoding="async" className={className} />;
}
const useDept = () => { const { data: cfg } = useQuery<Config>({ queryKey: ["/api/config"] }); return { cfg, on: cfg?.digital?.live ? cfg.digital.on : undefined }; };
const from = (k: Kit, on: any) => { const o = offersOn(k, on); return o.map((x) => `${k.id === 910009 ? (x.v === 4 ? "Set of 3" : "One card") : x.label} ${price(x.price)}`).filter((x, i, a) => a.indexOf(x) === i).join(" · "); };
const Fine = () => <p className="text-xs text-white/60 leading-relaxed max-w-4xl" data-testid="text-disclaimer">{DISCLAIMER}</p>;

function KitCard({ k, on }: { k: Kit; on: any }) {
  return (
    <Link href={kitPath(k)} className="group block" data-testid={`card-kit-${k.code}-${k.id}`}>
      <div className="aspect-[4/5] rounded-xl overflow-hidden bg-[#2B1055]"><Pic src={k.shots[0].src} alt={k.shots[0].alt} sizes="(max-width:640px) 100vw, (max-width:1024px) 50vw, 33vw" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.025]" /></div>
      <h3 className="font-display text-[17px] text-white mt-4 group-hover:text-[#F0D278] transition-colors">{k.title}</h3>
      <p className="text-sm text-white/65 leading-relaxed mt-1.5">{k.short}</p>
      <p className="text-[15px] font-semibold text-[#D4AF37] mt-2.5">{from(k, on)}</p>
    </Link>
  );
}

// ---------------- Department ----------------
const VALUE = [
  ["Handoff that holds together", "Report sheets with the same order every time, so nothing depends on what you remembered to write down."],
  ["Words ready before you dial", "Call scripts and SBAR worksheets that put the numbers in front of you while the phone rings."],
  ["Ranges with their source", "Badge cards that say where each number came from, printed on the card."],
];
export function Digital() {
  const { cfg, on } = useDept();
  useMeta(on ? deptMeta(on) : null);
  if (cfg && !on) return <NotFound />;
  const list = kitsOn(on), hero = list[0], rest = list.slice(1), print = printOn(on);
  if (!hero) return null;
  return (
    <div>
      <section className={`${wrap} pt-6 lg:pt-12 grid lg:grid-cols-[1fr_1.05fr] gap-8 lg:gap-16 items-center`}>
        <div className="order-2 lg:order-1">
          <p className="font-display text-sm text-[#F0D278]">Veroluxus Digital & Print</p>
          <h1 className="font-display text-[34px] leading-[1.12] sm:text-5xl lg:text-[56px] text-white mt-3">The paper side of the shift, <span className="gold-text">done properly.</span></h1>
          <p className="text-white/75 text-base sm:text-lg leading-relaxed mt-5 max-w-lg">Report sheets, call scripts, badge cards and trackers for nurses and aides. {print ? "Download them now, or have them printed and bound." : "Download them now and print what you need."}</p>
          <div className="flex flex-wrap gap-3 mt-8"><Link href={kitPath(hero)} className={goldBtn} data-testid="link-hero-kit">See the Med-Surg kit <ArrowRight size={16} /></Link><a href="#lineup" onClick={(e) => { e.preventDefault(); document.getElementById("lineup")?.scrollIntoView({ behavior: "smooth" }); }} className={ghostBtn}>All kits</a></div>
        </div>
        <div className="order-1 lg:order-2 -mx-4 sm:mx-0 aspect-square lg:aspect-[4/5] max-h-[760px] w-auto sm:rounded-2xl overflow-hidden bg-[#2B1055]"><Pic src={hero.shots[0].src} alt={hero.shots[0].alt} sizes="(max-width:1024px) 100vw, 640px" eager className="w-full h-full object-cover object-[50%_25%]" /></div>
      </section>

      <section className={`${wrap} pt-20 lg:pt-28`}>
        <h2 className={h2}>Built for the shift</h2>
        <div className="grid md:grid-cols-3 gap-8 md:gap-12 mt-8">{VALUE.map(([t, d]) => <div key={t} className="border-t border-[#D4AF37]/50 pt-5"><h3 className="font-semibold text-white">{t}</h3><p className="text-sm text-white/65 leading-relaxed mt-2">{d}</p></div>)}</div>
      </section>

      <section id="lineup" className={`${wrap} pt-20 lg:pt-28 scroll-mt-28`}>
        <h2 className={h2}>The lineup</h2>
        <div className="mt-8 rounded-2xl overflow-hidden bg-[#2B1055] grid md:grid-cols-2">
          <Link href={kitPath(hero)} className="block aspect-[4/3] md:aspect-auto overflow-hidden"><Pic src={hero.shots[1].src} alt={hero.shots[1].alt} sizes="(max-width:768px) 100vw, 620px" className="w-full h-full object-cover" /></Link>
          <div className="p-6 sm:p-10 lg:p-14 self-center">
            <h3 className="font-display text-2xl lg:text-3xl text-white leading-snug">{hero.title}</h3>
            <p className="text-white/75 leading-relaxed mt-4">{hero.tagline} {hero.short}</p>
            <ul className="mt-6 space-y-2 text-sm text-white/80">{hero.inside.slice(0, 5).map((x) => <li key={x.t} className="flex justify-between gap-4 border-b border-white/10 pb-2"><span>{x.t}</span><span className="text-white/60">{x.n}</span></li>)}</ul>
            <p className="font-semibold text-[#D4AF37] mt-6">{from(hero, on)}</p>
            <Link href={kitPath(hero)} className={`${goldBtn} mt-5`}>See what's inside <ArrowRight size={16} /></Link>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-12 mt-12">{rest.map((k) => <KitCard key={k.id} k={k} on={on} />)}</div>
      </section>

      <section className={`${wrap} pt-20 lg:pt-28`}>
        <h2 className={h2}>How it works</h2>
        <div className={`grid gap-10 mt-8 ${print ? "md:grid-cols-2 md:gap-16" : "max-w-2xl"}`}>
          <Steps t="Download instantly" s={["Pay, and the files are on your confirmation page. We email you the link too.", "Each kit comes as a PDF to print and a PDF to type into.", "Print the pages you need. Reprint them as often as you like."]} />
          {print && <Steps t="Printed to order" s={["Order the bound edition, the pads or the badge cards.", "Each one is made after you order. The time is on every page.", "We email tracking for each package. Items from different printers arrive separately."]} />}
        </div>
      </section>

      <section className={`${wrap} pt-20 lg:pt-28`}>
        <div className="border-y border-[#D4AF37]/40 py-10 lg:py-14 grid lg:grid-cols-[1fr_1.2fr] gap-6 lg:gap-16" data-testid="section-credibility">
          <h2 className="font-display text-xl sm:text-2xl text-white">{EDITION}</h2>
          <div className="space-y-3 text-white/80 leading-relaxed"><p>{CREDIBILITY}</p><p>{UPDATES}</p></div>
        </div>
      </section>

      <section className={`${wrap} pt-20 lg:pt-28`}><FreePlanner /></section>
      <section className={`${wrap} pt-20 lg:pt-28 grid lg:grid-cols-[1.3fr_1fr] gap-12`}><Faq items={faqFor(on)} /><div className="lg:pt-10"><Fine /></div></section>
    </div>
  );
}
const Steps = ({ t, s }: { t: string; s: string[] }) => <div><h3 className="font-display text-lg text-white">{t}</h3><ol className="mt-4 space-y-4">{s.map((x, i) => <li key={x} className="flex gap-4 text-[15px] text-white/75 leading-relaxed"><span className="font-display text-[#D4AF37] w-4 shrink-0">{i + 1}</span>{x}</li>)}</ol></div>;

// ---------------- Free planner ----------------
function FreePlanner({ h1 }: { h1?: boolean }) {
  const [email, setEmail] = useState(""), [website, setWebsite] = useState("");
  const m = useMutation({ mutationFn: async () => (await apiRequest("POST", "/api/digital/free", { email, website })).json() as Promise<{ emailed: boolean; files: { name: string; url: string }[] }> });
  const H = h1 ? "h1" : "h2";
  return (
    <div className="grid md:grid-cols-[1fr_1.15fr] gap-8 lg:gap-16 items-center" id="free">
      <div className="aspect-square md:aspect-[4/5] max-h-[620px] rounded-2xl overflow-hidden bg-[#2B1055]"><Pic src="/dp/flip-clip.webp" alt="Night-Shift Flip Planner on a clipboard" sizes="(max-width:768px) 100vw, 520px" eager={h1} className="w-full h-full object-cover" /></div>
      <div>
        <H className="font-display text-2xl sm:text-3xl text-white leading-snug">Free: the Night-Shift Flip Planner</H>
        <p className="text-white/75 leading-relaxed mt-4">One page for the days you switch between nights and days: when to sleep, when to get light, when to nap and when to stop the coffee. Fill it in once and stick it on the fridge.</p>
        {m.isSuccess ? (
          <div className="mt-6" role="status" data-testid="text-free-done">
            <p className="text-[#F0D278]">{m.data.emailed ? "It's on its way to your inbox. You can also download it here." : "Here it is."}</p>
            <div className="flex flex-wrap gap-3 mt-4">{m.data.files.map((f) => <a key={f.url} href={f.url} download className={ghostBtn} data-testid="link-free-file"><Download size={16} />{f.name}</a>)}</div>
          </div>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); m.mutate(); }} className="mt-6">
            <div className="flex flex-col sm:flex-row gap-3">
              <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" aria-label="Email address for the free planner" autoComplete="email" className="flex-1 min-w-0 min-h-12 rounded-full bg-white/5 ring-1 ring-white/20 px-5 text-base sm:text-sm outline-none focus:ring-[#D4AF37]" data-testid="input-free-email" />
              <button disabled={m.isPending} className={`${goldBtn} shrink-0`} data-testid="button-free">{m.isPending ? "Sending…" : "Send it to me"}</button>
            </div>
            <input value={website} onChange={(e) => setWebsite(e.target.value)} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
            <p className="text-xs text-white/60 mt-3">You'll also get occasional emails from Veroluxus. Opt out anytime. <Link href="/privacy" className="underline underline-offset-4 hover:text-white">Privacy</Link></p>
            {m.isError && <p className="text-red-300 text-sm mt-2" role="alert">{errText(m.error)}</p>}
          </form>
        )}
        {!h1 && <Link href={FREE_META.path} className="inline-flex items-center gap-1.5 text-sm text-white/70 hover:text-[#D4AF37] mt-5" data-testid="link-free-resources">Free resources <ArrowRight size={15} /></Link>}
      </div>
    </div>
  );
}
export function FreeResources() {
  const { cfg, on } = useDept();
  useMeta(FREE_META);
  if (cfg && !on) return <NotFound />;
  const kit = kitsOn(on)[0];
  return (
    <div className={`${wrap} pt-8 lg:pt-12`}>
      <Crumb here="Free resources" />
      <FreePlanner h1 />
      <div className="grid md:grid-cols-3 gap-8 md:gap-12 mt-16">{[["Pick your row", "Going from days to nights, nights to days, or staying on nights. Each has its own plan."], ["Based on published guidance", "Built on the CDC and NIOSH training for nurses on shift work. The source is printed on the page."], ["Print it or type on it", "You get both a printable page and one you can fill in on your phone."]].map(([t, d]) => <div key={t} className="border-t border-[#D4AF37]/50 pt-5"><h2 className="font-semibold text-white">{t}</h2><p className="text-sm text-white/65 leading-relaxed mt-2">{d}</p></div>)}</div>
      {kit && <p className="text-white/75 mt-14 max-w-2xl leading-relaxed">The planner is one page of the four-page night module in the <Link href={kitPath(kit)} className="underline underline-offset-4 text-[#F0D278]">{kit.title}</Link>.</p>}
      <div className="mt-14"><Fine /></div>
    </div>
  );
}
const Crumb = ({ here }: { here: string }) => <div className="text-xs text-white/60 mb-5"><Link href="/" className="hover:text-white">Home</Link> / <Link href="/digital" className="hover:text-white">Digital & Print</Link> / {here}</div>;

// ---------------- One kit ----------------
export function KitPage({ slug }: { slug: string }) {
  const k = kitBySlug(slug), { cfg, on } = useDept();
  const { data } = useQuery<{ reviews: Review[] }>({ queryKey: ["/api/digital/kit", slug], enabled: !!k && !!on });
  const offers = k ? offersOn(k, on) : [];
  useMeta(k && offers.length ? kitMeta(k, on) : null);
  const cart = useCart();
  const [v, setV] = useState<number | null>(null), [qty, setQty] = useState(1), [main, setMain] = useState(0), [zoom, setZoom] = useState<number | null>(null);
  const ready = !!offers.length;
  useEffect(() => { if (k && ready) track("ViewContent", { content_ids: [String(k.id)], content_type: "product", content_name: k.title, content_category: "Digital & Print", value: offers[0].price, currency: "USD" }); }, [k?.id, ready]);
  if (!k || (cfg && !ready)) return <NotFound />;
  if (!ready) return null;
  const o = offers.find((x) => x.v === v) || offers[0], digital = o.kind === "digital", n = digital ? 1 : qty;
  const add = () => {
    const value = Math.round(o.price * n * 100) / 100;
    track("AddToCart", { content_ids: [String(k.id)], content_type: "product", content_name: k.title, num_items: n, value, currency: "USD" });
    gtCart(value); visitBag();
    cart.add({ key: `dp${k.id}|${o.v}`, productId: k.id, variantId: o.v, title: k.title, variantTitle: o.name, image: k.shots[0].src.replace(".webp", "-640.webp"), price: o.price, qty: n });
  };
  const files = offers.find((x) => x.files)?.files, book = o.comps?.some((c) => c.supplier === "Lulu") && k.id !== 910010;
  const rel = k.related.map(kitBySlug).filter((x): x is Kit => !!x && offersOn(x, on).length > 0), bundle = k.id !== 910010 && rel.find((x) => x.id === 910010);
  const cta = digital ? `Add download, ${price(o.price)}` : `Add to bag, ${price(Math.round(o.price * n * 100) / 100)}`;
  return (
    <div className={`${wrap} pt-8`}>
      <Crumb here={k.title} />
      <div className="grid grid-cols-1 md:grid-cols-[1.05fr_1fr] gap-8 lg:gap-14">
        <div className="md:sticky md:top-28 self-start min-w-0">
          <div className="-mx-4 sm:mx-0 aspect-[4/5] sm:rounded-2xl overflow-hidden bg-[#2B1055]"><Pic key={main} src={k.shots[main].src} alt={k.shots[main].alt} sizes="(max-width:768px) 100vw, 620px" eager={!main} className="w-full h-full object-cover" /></div>
          <div className="flex gap-2.5 mt-3">{k.shots.map((s, i) => <button key={s.src} onClick={() => setMain(i)} aria-label={s.alt} aria-pressed={i === main} className={`w-16 h-20 rounded-lg overflow-hidden ring-1 ${i === main ? "ring-[#D4AF37]" : "ring-white/10 hover:ring-white/40"}`}><Pic src={s.src} alt="" sizes="64px" className="w-full h-full object-cover" /></button>)}</div>
          {digital && <p className="text-xs text-white/65 mt-3" data-testid="text-shown">You receive PDF files. They're shown here printed out and on screen.</p>}
        </div>
        <div>
          <h1 className="font-display text-2xl sm:text-3xl leading-snug text-white" data-testid="text-kit-title">{k.h1}</h1>
          <p className="font-display text-base text-[#F0D278] mt-2.5">{k.tagline}</p>
          <p className="text-white/75 leading-relaxed mt-4">{k.short}</p>
          <fieldset className="mt-7"><legend className="text-sm text-white/65 mb-3">{offers.length > 1 ? (k.id === 910009 ? "Choose your cards" : "Choose a format") : digital ? "Format" : "In the box"}</legend>
            <div className="grid gap-2.5">{offers.map((x) => <Choice key={x.v} o={x} sel={x.v === o.v} pick={() => setV(x.v)} />)}
              {bundle && <Link href={kitPath(bundle)} className="flex items-center justify-between gap-4 rounded-xl px-4 min-h-[64px] py-3 border border-dashed border-white/25 hover:border-[#D4AF37]" data-testid="link-bundle"><span><b className="font-semibold">{bundle.title}</b><span className="block text-xs text-white/65 mt-0.5">Printed kit, pad and three cards</span></span><span className="inline-flex items-center gap-2 font-semibold text-[#D4AF37]">{price(bundle.offers[0].price)} <ArrowRight size={15} /></span></Link>}
            </div>
          </fieldset>
          <div className="flex gap-3 mt-5">
            {!digital && <label className="shrink-0"><span className="sr-only">Quantity</span><select value={qty} onChange={(e) => setQty(Number(e.target.value))} className="h-12 rounded-full bg-[#2B1055] ring-1 ring-white/20 px-5 text-sm" data-testid="select-qty">{Array.from({ length: o.max }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label>}
            <button onClick={add} className={`${goldBtn} flex-1`} data-testid="button-add">{cta}</button>
          </div>
          <div className="mt-5 text-sm text-white/75 space-y-2 leading-relaxed" data-testid="text-delivery">
            {digital ? <><p>Ready right after payment: download buttons on your confirmation page, plus a link by email. Nothing ships, so there's no shipping charge.</p><p>{DIGITAL_REFUND}</p></>
              : <><p>{o.make}</p><p>Shipping is {money(o.ship!)}{o.comps![0].supplier === "ScrubPocket" ? " per order of badge cards" : k.id === 910010 ? " per bundle" : ` per ${k.id === 910008 ? "pad" : "copy"}`}, within the United States. Printed items don't count toward free shipping on clothing.</p><p>{PRINT_REFUND}</p></>}
            <p className="flex items-center gap-2 text-white/60 text-xs pt-1"><Lock size={13} /> Card payments handled by Stripe</p>
          </div>
          {k.note && <p className="mt-6 border-l-2 border-[#D4AF37] pl-4 text-sm text-white/80 leading-relaxed" data-testid="text-note">{k.note}</p>}

          <section className="mt-10"><h2 className={h2}>What's inside</h2><p className="text-sm text-white/65 mt-2">{k.insideNote}</p>
            <dl className="mt-4 border-t border-white/10">{k.inside.map((x) => <div key={x.t} className="border-b border-white/10 py-4"><dt className="flex justify-between gap-5 text-[15px]"><b className="font-semibold">{x.t}</b>{x.n && <span className="text-[#F0D278] text-right text-sm shrink-0 max-w-[45%]">{x.n}</span>}</dt><dd className="text-sm text-white/65 leading-relaxed mt-1.5">{x.d}</dd></div>)}</dl>
          </section>
          {files && <section className="mt-10"><h2 className={h2}>In the download</h2><ul className="mt-4 space-y-3">{files.map((f) => { const i = fileInfo(f); return <li key={f} className="flex gap-3 text-sm"><Check size={17} className="text-[#D4AF37] shrink-0 mt-0.5" /><span><b className="font-semibold">{i.name}</b> <span className="text-white/65">{i.note}</span></span></li>; })}</ul></section>}
          {(book || k.id === 910001 || k.id === 910007) && offers.some((x) => x.kind === "print") && <section className="mt-10"><h2 className={h2}>The Printed Edition</h2><p className="text-sm text-white/75 leading-relaxed mt-3">{PRINT_SPEC}</p><p className="text-sm text-white/75 leading-relaxed mt-2">{offers.find((x) => x.kind === "print")!.make}</p></section>}
          <section className="mt-10"><h2 className={h2}>{k.clinical ? "Sources and updates" : "Good to know"}</h2><div className="mt-3 text-sm text-white/75 leading-relaxed space-y-2.5"><p className="font-semibold text-white">{EDITION}</p>{k.clinical && <p>{CREDIBILITY}</p>}{files && <><p>{UPDATES}</p><p>{LICENSE}</p></>}{k.brain && <p>Every report sheet carries this footer: “NO patient identifiers beyond initials — shred after every shift.”</p>}</div></section>
        </div>
      </div>

      {k.previews.length > 0 && <section className="pt-20" data-testid="section-previews"><h2 className={h2}>Look inside</h2><p className="text-sm text-white/65 mt-2">{PREVIEW_NOTE}</p>
        <div className="-mx-4 sm:mx-0 px-4 sm:px-0 mt-6 flex sm:grid sm:grid-cols-3 lg:grid-cols-4 gap-4 overflow-x-auto snap-x pb-3 [scrollbar-width:none]">{k.previews.map((p, i) => <button key={p.src} onClick={() => setZoom(i)} className="group text-left w-[72vw] max-w-[300px] sm:w-auto sm:max-w-none shrink-0 snap-center" data-testid={`button-preview-${i}`}><span className="block rounded-lg overflow-hidden bg-white ring-1 ring-white/10 group-hover:ring-[#D4AF37]"><Pic src={p.src} alt={`Preview: ${p.alt}`} sizes="(max-width:640px) 72vw, 300px" className="w-full h-auto" /></span><span className="block text-sm text-white/75 mt-2.5">{p.alt}</span></button>)}</div></section>}
      {zoom !== null && <Zoom list={k.previews} i={zoom} set={setZoom} />}
      <Reviews list={data?.reviews} />
      {rel.length > 0 && <section className="pt-20"><h2 className={h2}>Goes with it</h2><div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-10 mt-7">{rel.map((x) => <KitCard key={x.id} k={x} on={on} />)}</div></section>}
      <div className="pt-20"><div className="border-t border-white/10 pt-8"><Fine /></div></div>
    </div>
  );
}
function Choice({ o, sel, pick }: { o: Offer; sel: boolean; pick: () => void }) {
  return (
    <label className={`flex items-center gap-3.5 rounded-xl px-4 min-h-[64px] py-3 cursor-pointer ring-1 focus-within:ring-2 focus-within:ring-[#F0D278] ${sel ? "ring-[#D4AF37] bg-[#D4AF37]/10" : "ring-white/15 hover:ring-white/40"}`} data-testid={`choice-${o.key}-${o.v}`}>
      <input type="radio" name="format" checked={sel} onChange={pick} className="accent-[#D4AF37] [color-scheme:dark] w-[18px] h-[18px] shrink-0" />
      <span className="flex-1"><b className="font-semibold">{o.label}</b><span className="block text-xs text-white/65 mt-0.5">{o.kind === "digital" ? "Instant, printable and fillable" : o.key.startsWith("p3") ? "Double-sided plastic" : o.key === "p2" ? "40 tear-off sheets" : o.key === "b1" ? "Kit, pad and three cards" : "Bound, full color, made to order"}</span></span>
      <span className="font-semibold text-[#D4AF37]" data-testid={`price-${o.key}-${o.v}`}>{price(o.price)}</span>
    </label>
  );
}
function Zoom({ list, i, set }: { list: Kit["previews"]; i: number; set: (n: number | null) => void }) {
  useEffect(() => { const h = (e: KeyboardEvent) => { if (e.key === "Escape") set(null); if (e.key === "ArrowRight") set((i + 1) % list.length); if (e.key === "ArrowLeft") set((i - 1 + list.length) % list.length); }; window.addEventListener("keydown", h); const was = document.body.style.overflow; document.body.style.overflow = "hidden"; return () => { window.removeEventListener("keydown", h); document.body.style.overflow = was; }; }, [i]);
  const b = "h-11 px-4 rounded-full ring-1 ring-white/25 text-sm hover:ring-[#D4AF37]";
  return (
    <div role="dialog" aria-modal="true" aria-label={list[i].alt} className="fixed inset-0 z-[60] bg-[#1E0A3E] flex flex-col" data-testid="dialog-preview">
      <div className="flex items-center justify-between gap-4 p-4"><div className="min-w-0"><p className="text-sm font-semibold truncate">{list[i].alt}</p><p className="text-xs text-white/60">{PREVIEW_NOTE}</p></div><button autoFocus onClick={() => set(null)} className={b} data-testid="button-close-preview">Close</button></div>
      <div className="flex-1 min-h-0 overflow-auto px-4"><img src={list[i].src} alt={`Preview: ${list[i].alt}`} className="mx-auto w-full max-w-[820px] h-auto rounded-md bg-white" /></div>
      <div className="flex justify-center gap-3 p-4"><button onClick={() => set((i - 1 + list.length) % list.length)} className={b}>Previous</button><button onClick={() => set((i + 1) % list.length)} className={b}>Next</button></div>
    </div>
  );
}

// ---------------- Downloads ----------------
type Dl = { number: string; token: string; expires: string; open: boolean; limit: number; canRenew: boolean; kits: { title: string; files: { file: string; name: string; note: string; ext: string; left: number }[] }[] };
export function DownloadList({ d: first }: { d: Dl }) {
  const [d, setD] = useState(first), base = `/api/downloads/${d.number}/${d.token}`;
  const reload = async () => { try { setD(await (await apiRequest("GET", base)).json()); } catch {} };
  const renew = useMutation({ mutationFn: async () => (await apiRequest("POST", `${base}/renew`)).json(), onSuccess: setD });
  const out = !d.open || d.kits.some((k) => k.files.some((f) => !f.left));
  return (
    <section className="rounded-2xl ring-1 ring-[#D4AF37]/60 p-5 sm:p-7 text-left" data-testid="section-downloads">
      <h2 className="font-display text-lg gold-text">Your downloads</h2>
      {d.kits.map((k) => <div key={k.title} className="mt-5"><h3 className="font-semibold text-[15px]">{k.title}</h3>
        <ul className="mt-2 border-t border-white/10">{k.files.map((f) => <li key={f.file} className="flex items-center justify-between gap-4 border-b border-white/10 py-3.5"><span className="min-w-0 text-sm"><b className="font-semibold">{f.name}</b><span className="block text-xs text-white/60 mt-0.5">{f.note} {f.left} of {d.limit} downloads left.</span></span>
          {f.left ? <a href={`${base}/${f.file}`} download onClick={() => setTimeout(reload, 2500)} className="gold-bg font-semibold text-sm rounded-full h-11 px-5 inline-flex items-center gap-2 shrink-0" aria-label={`Download ${k.title}, ${f.name}`} data-testid={`link-download-${f.file}`}><Download size={16} />{f.ext}</a> : <span className="text-xs text-white/60 shrink-0">Limit reached</span>}</li>)}</ul></div>)}
      <p className="text-xs text-white/60 mt-4 leading-relaxed">{d.open ? `Available until ${new Date(d.expires).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}.` : "These links have expired."} On a phone, the fillable PDF works best in Adobe Acrobat Reader or Files, not the browser preview.</p>
      {out && (d.canRenew ? <button onClick={() => renew.mutate()} disabled={renew.isPending} className={`${ghostBtn} mt-4 text-sm`} data-testid="button-renew">Renew for 30 days</button> : <p className="text-sm mt-4"><Link href="/contact" className="underline underline-offset-4">Contact us</Link> and we'll send your files.</p>)}
      {renew.isError && <p className="text-red-300 text-sm mt-2" role="alert">{errText(renew.error)}</p>}
    </section>
  );
}
export function DownloadsPage() {
  useMeta(DOWNLOADS_META);
  const [ref, setRef] = useState<string[] | null>(null);
  useEffect(() => { const h = () => setRef(window.location.hash.slice(1).split(".")); h(); window.addEventListener("hashchange", h); return () => window.removeEventListener("hashchange", h); }, []);
  const ok = !!ref && ref.length === 2 && /^[A-Z0-9]+$/i.test(ref[0]) && /^[\w-]+$/.test(ref[1]);
  const { data, isLoading } = useQuery<Dl>({ queryKey: ["/api/downloads", ...(ref || [])], enabled: ok, retry: false });
  let body: ReactNode = <p className="text-white/60">Loading your files…</p>;
  if (data) body = <><p className="text-white/65 text-sm mb-6">Order {data.number}</p><DownloadList d={data} /><div className="mt-10"><Fine /></div></>;
  else if (ref && (!ok || !isLoading)) body = <><p className="text-white/75 leading-relaxed">This link isn't working. Your files are also on your order page: enter your order number and the email you used.</p><Link href="/track" className={`${goldBtn} mt-6`}>Track order</Link></>;
  return <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-12 pb-10"><h1 className="font-display text-2xl gold-text mb-3">Your downloads</h1>{body}</div>;
}
