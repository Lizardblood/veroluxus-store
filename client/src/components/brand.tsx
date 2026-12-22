import { Link, useLocation } from "wouter";
import { ShoppingBag, Search, Menu, X, Truck, ShieldCheck, RotateCcw, Ruler } from "lucide-react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { EmailSignup } from "@/pages/contact";
import { productPath, collectionBySlug } from "@shared/seo";
import { useCart, money, img, type Card, type Config } from "@/lib/store";

/** VL monogram + wordmark, vector: crisp at any size. */
export function Logo({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const h = size === "lg" ? 54 : size === "sm" ? 26 : 33;
  return (
    <span className="inline-flex items-center gap-2.5" aria-label="Veroluxus Scrubs">
      <svg viewBox="0 0 161.4 110" height={h} width={Math.round(h * 1.467)} className="shrink-0" aria-hidden="true">
        <defs>
          <linearGradient id="vg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FBE7A1" /><stop offset=".55" stopColor="#E3B651" /><stop offset="1" stopColor="#C18E2E" />
          </linearGradient>
        </defs>
        <path d="M0 0H46V4C38 4.4 36.4 6.4 38.6 12L60.6 66.5L90.6 14C94 8 91 4.6 80 4V0H121V4C112.6 4.6 107.6 6.6 103.6 9.6L52.6 99.2C52.2 100.2 51.2 100.2 50.8 99.2L11.6 11.4C9 6 6 4.4 0 4ZM90 42.4L95.95 32L110.5 27.4C108.4 30.4 107.6 33.6 107.6 37V99.6C107.6 103.4 109.4 105.4 113.4 105.4H132C146 105.4 152.6 97 157.4 81H161.4L159 110H74V106.2C84 105.8 90 104.6 90 97.6Z" fill="url(#vg)" />
      </svg>
      <span className="flex flex-col leading-none">
        <span className={`font-display font-semibold gold-text ${size === "lg" ? "text-3xl" : size === "sm" ? "text-base" : "text-lg"}`}>VEROLUXUS</span>
        <span className={`font-display text-[#A779F0] tracking-[0.45em] ${size === "lg" ? "text-sm mt-1" : "text-[9px] mt-0.5"}`}>SCRUBS</span>
      </span>
    </span>
  );
}

export function Heartbeat({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 300 40" className={className} fill="none" aria-hidden="true">
      <path d="M0 22h110l10-14 12 28 12-34 10 20h146" stroke="url(#hb)" strokeWidth="2" strokeLinejoin="round" />
      <defs><linearGradient id="hb" x1="0" x2="1"><stop offset="0" stopColor="#7B3FD0" stopOpacity="0" /><stop offset=".5" stopColor="#9A5CF0" /><stop offset="1" stopColor="#D9A83E" stopOpacity="0" /></linearGradient></defs>
    </svg>
  );
}

export function Header() {
  const { count, setOpen } = useCart();
  const [menu, setMenu] = useState(false);
  const { data: cfg } = useQuery<Config>({ queryKey: ["/api/config"] });
  const nav = [
    ["Shop all", "/shop"], ["Scrub sets", "/collections/scrub-sets"], ["Women", "/collections/womens-scrubs"], ["Lab coats", "/collections/lab-coats"], ["Plus size", "/collections/plus-size-scrubs"], ...(cfg?.offDuty?.live ? [["Off-Duty", "/collections/off-duty"]] : []), ["Guides", "/guides"], ["Track order", "/track"],
  ];
  return (
    <header className="sticky top-0 z-40 bg-[#07050B]/90 backdrop-blur border-b border-white/5">
      <div className="gold-bg text-center text-[12px] font-semibold py-1.5 tracking-wide">Free US shipping on orders over $75 · Sizes XXS to 14X</div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <button className="lg:hidden p-2 -ml-2" onClick={() => setMenu(!menu)} aria-label="Menu" data-testid="button-menu">{menu ? <X size={22} /> : <Menu size={22} />}</button>
        <Link href="/" data-testid="link-home"><Logo /></Link>
        <nav className="hidden lg:flex items-center gap-7 text-sm text-white/80">
          {nav.map(([l, h]) => <Link key={h} href={h} className="hover:text-[#E3B651] transition-colors" data-testid={`link-nav-${l}`}>{l}</Link>)}
        </nav>
        <div className="flex items-center gap-1">
          <Link href="/shop" className="p-2 hover:text-[#E3B651]" aria-label="Search" data-testid="link-search"><Search size={20} /></Link>
          <button onClick={() => setOpen(true)} className="relative p-2 hover:text-[#E3B651]" aria-label="Cart" data-testid="button-cart">
            <ShoppingBag size={20} />
            {count > 0 && <span className="absolute -top-0.5 -right-0.5 gold-bg text-[10px] font-bold rounded-full h-[18px] min-w-[18px] px-1 grid place-items-center" data-testid="text-cart-count">{count}</span>}
          </button>
        </div>
      </div>
      {menu && (
        <nav className="lg:hidden border-t border-white/5 px-4 py-3 flex flex-col">
          {nav.map(([l, h]) => <Link key={h} href={h} onClick={() => setMenu(false)} className="py-3 border-b border-white/5 text-white/85">{l}</Link>)}
        </nav>
      )}
    </header>
  );
}

export function ProductCard({ p }: { p: Card }) {
  return (
    <Link href={productPath(p)} className="group block" data-testid={`card-product-${p.id}`}>
      <div className="relative aspect-[4/5] rounded-xl overflow-hidden product-img ring-1 ring-white/5">
        <img src={img(p.image, 640)} srcSet={`${img(p.image, 400)} 400w, ${img(p.image, 640)} 640w`} sizes="(max-width:640px) 50vw, 25vw" alt={p.title} loading="lazy" className="absolute inset-0 w-full h-full object-contain p-2 transition-opacity duration-500 group-hover:opacity-0" />
        {p.image2 && <img src={img(p.image2, 640)} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-contain p-2 opacity-0 transition-opacity duration-500 group-hover:opacity-100" />}
        <div className="absolute top-2 left-2 flex gap-1.5">
          {p.trending && <span className="gold-bg text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full">Trending</span>}
          {p.isNew && <span className="bg-[#5B1FA6] text-white text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full">New</span>}
        </div>
      </div>
      <div className="pt-3">
        <div className="text-[11px] uppercase tracking-[0.14em] text-[#A779F0]">{p.fabric !== "Other" ? p.fabric : p.category} · {p.audience}</div>
        <h3 className="mt-1 text-sm text-white/90 leading-snug line-clamp-2 group-hover:text-white">{p.title}</h3>
        <div className="mt-1.5 text-[15px] font-semibold text-[#E3B651]" data-testid={`text-price-${p.id}`}>{money(p.price)}</div>
      </div>
    </Link>
  );
}

export function ProductSkeletons({ n = 8 }: { n?: number }) {
  return <>{Array.from({ length: n }).map((_, i) => <div key={i}><div className="aspect-[4/5] rounded-xl bg-white/5 animate-pulse" /><div className="h-3 w-2/3 mt-3 bg-white/5 rounded animate-pulse" /><div className="h-3 w-1/3 mt-2 bg-white/5 rounded animate-pulse" /></div>)}</>;
}

export function TrustBar() {
  const items = [
    [Truck, "Fast US shipping", "Ships in 3–7 business days"],
    [Ruler, "XXS to 14X", "Inclusive sizing for every body"],
    [ShieldCheck, "Secure checkout", "Encrypted card payments"],
    [RotateCcw, "Premium fabrics", "Poplin, stretch & microfiber"],
  ] as const;
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-white/5 rounded-2xl overflow-hidden ring-1 ring-white/5">
      {items.map(([I, t, s]) => (
        <div key={t} className="bg-[#0B0812] p-5 flex gap-3 items-start">
          <I className="text-[#E3B651] shrink-0" size={22} strokeWidth={1.6} />
          <div><div className="text-sm font-semibold">{t}</div><div className="text-xs text-white/55 mt-0.5">{s}</div></div>
        </div>
      ))}
    </div>
  );
}

export function Footer() {
  const { data: cfg } = useQuery<Config>({ queryKey: ["/api/config"] });
  const [loc] = useLocation();
  return (
    <footer className="mt-24 border-t border-white/5 bg-[#06040A]">
      {!/^\/(checkout|admin|staff)/.test(loc) && <EmailSignup />}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 grid gap-10 grid-cols-2 md:grid-cols-5">
        <div className="col-span-2">
          <Logo />
          <p className="font-script text-2xl text-[#A779F0] mt-4">Work in Style. Care with Confidence.</p>
          <p className="text-sm text-white/50 mt-2 max-w-sm">Premium scrubs and lab coats for nurses, doctors, techs and caregivers. veroluxus.com</p>
        </div>
        <div className="text-sm space-y-2.5">
          <div className="font-display text-[#E3B651] text-xs tracking-[0.2em] mb-3">SHOP</div>
          {["scrub-sets", "scrub-tops", "scrub-pants", "scrub-jackets", "lab-coats", "jogger-scrubs", "plus-size-scrubs", ...(cfg?.offDuty?.live ? ["off-duty"] : [])].map((x) => collectionBySlug(x)!).map((c) => <Link key={c.slug} href={`/collections/${c.slug}`} className="block text-white/65 hover:text-white">{c.label}</Link>)}
        </div>
        <div className="text-sm space-y-2.5">
          <div className="font-display text-[#E3B651] text-xs tracking-[0.2em] mb-3">BROWSE</div>
          {["womens-scrubs", "unisex-scrubs", "kids-scrubs", "stretch-scrubs", "microfiber-scrubs", "poplin-scrubs", "printed-scrubs"].map((x) => collectionBySlug(x)!).map((c) => <Link key={c.slug} href={`/collections/${c.slug}`} className="block text-white/65 hover:text-white">{c.h1}</Link>)}
        </div>
        <div className="text-sm space-y-2.5">
          <div className="font-display text-[#E3B651] text-xs tracking-[0.2em] mb-3">HELP</div>
          <Link href="/contact" className="block text-white/65 hover:text-white" data-testid="link-footer-contact">Contact us</Link>
          <Link href="/track" className="block text-white/65 hover:text-white">Track your order</Link>
          <Link href="/policies" className="block text-white/65 hover:text-white">Shipping & sizing</Link>
          <Link href="/returns" className="block text-white/65 hover:text-white" data-testid="link-returns">Returns & exchanges</Link>
          <Link href="/guides/scrub-size-guide" className="block text-white/65 hover:text-white" data-testid="link-footer-size-guide">Size guide</Link>
          <Link href="/guides" className="block text-white/65 hover:text-white">Buying guides</Link>
          <button onClick={() => window.dispatchEvent(new Event("vx:open-chat"))} className="block text-white/65 hover:text-white text-left" data-testid="link-footer-chat">Chat with us</button>
        </div>
      </div>
      <div className="gold-line" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 text-xs text-white/40 flex flex-wrap justify-between gap-2">
        <span>© {new Date().getFullYear()} Veroluxus Scrubs. All rights reserved.</span>
        <span className="flex gap-4"><Link href="/terms" className="hover:text-white/70" data-testid="link-terms">Terms of Use</Link><Link href="/privacy" className="hover:text-white/70" data-testid="link-privacy">Privacy</Link><Link href="/privacy" className="hover:text-white/70" data-testid="link-privacy-choices">Your Privacy Choices</Link><Link href="/returns" className="hover:text-white/70">Returns</Link></span>
        <Link href="/admin" className="hover:text-white/70" data-testid="link-admin">Owner</Link>
      </div>
    </footer>
  );
}
