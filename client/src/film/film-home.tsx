import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { useEffect, useRef, useState, type RefObject } from "react";
import { ArrowRight, Rotate3d, Share2, Sparkles } from "lucide-react";
import { money, img, type Card } from "@/lib/store";
import { ProductCard, ProductSkeletons, TrustBar } from "@/components/brand";
import { Reviews, type Review } from "@/components/reviews";
import { useMeta } from "@/lib/meta";
import { HOME_META, productPath, shopHref, showTitle } from "@shared/seo";
import { VL_L, VL_V } from "./vl";
import { dyer, rgb, SET_H, SET_W } from "./dye";
import type { Garment } from "./garment";
import type { turner } from "./turn";
import { colorSlug, OD_COLORS, odShot } from "@shared/prints";
import "./film.css";

type HomeData = { reviews?: Review[]; offDuty?: Card[]; trending: Card[]; fresh: Card[]; total: number; categories: { name: string; count: number; from: number; image: string }[] };
type Turner = Awaited<ReturnType<typeof turner>>;
const SET = 9879602725146, SET_LINK = productPath({ id: SET, title: "Poplin Women's Jogger Scrub Set - 9 Pockets, Half Sleeves" });
type Shade = { v: string; hex: string; addPrice?: number };
const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));
/** Slow in, slow out, like a crown being wound. */
const wind = (p: number, a: number, b: number) => { const t = clamp((p - a) / (b - a)); return t * t * t * (t * (6 * t - 15) + 10); };
const cta = "gold-bg font-semibold rounded-full px-7 h-12 inline-flex items-center justify-center gap-2 transition hover:brightness-110";
const quiet = "rounded-full px-6 h-12 inline-flex items-center justify-center gap-2 ring-1 ring-[#D4AF37]/50 bg-[#1E0A3E]/60 text-[#F5F0E6] hover:ring-[#F0D278] transition";
const show = (n: HTMLElement | null | undefined, o: number, y = 0) => { if (!n) return; n.style.opacity = o.toFixed(3); n.style.transform = `translate3d(0,${y.toFixed(1)}px,0)`; n.style.visibility = o < .02 ? "hidden" : "visible"; n.inert = o < .5; };

/** One scroll reader for every scene. Runs only while the scene is on screen and still settling, so an idle page costs nothing. */
function useScene(ref: RefObject<HTMLElement | null>, off: boolean, paint: (p: number, wide: boolean, el: HTMLElement) => boolean | void, pin = true) {
  const fn = useRef(paint); fn.current = paint;
  useEffect(() => {
    const el = ref.current; if (!el || off) return;
    let raf = 0, p = -1, seen = false, dead = false;
    const goal = () => { const r = el.getBoundingClientRect(); return pin ? clamp(-r.top / Math.max(1, r.height - el.firstElementChild!.clientHeight)) : clamp((innerHeight - r.top) / (innerHeight + r.height)); };
    const frame = () => { raf = 0; if (dead || !seen) return; const g = goal(); p = p < 0 ? g : p + (g - p) * .13; if (Math.abs(g - p) < .0001) p = g; if (fn.current(p, innerWidth >= 900, el) || p !== g) wake(); };
    const wake = () => { if (!raf && seen && !dead) raf = requestAnimationFrame(frame); };
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) { if (p >= 0 && Math.abs(goal() - p) > .3) p = -1; wake(); } }); io.observe(el);
    addEventListener("scroll", wake, { passive: true }); addEventListener("resize", wake); el.addEventListener("vx:wake", wake);
    return () => { dead = true; cancelAnimationFrame(raf); io.disconnect(); removeEventListener("scroll", wake); removeEventListener("resize", wake); el.removeEventListener("vx:wake", wake); };
  }, [off]);
}
const wakeUp = (r: RefObject<HTMLElement | null>) => r.current?.dispatchEvent(new Event("vx:wake"));
/** Where the page itself stands inside a pinned scene, 0 to 1. */
const scrolled = (el: HTMLElement) => clamp(-el.getBoundingClientRect().top / Math.max(1, el.offsetHeight - el.firstElementChild!.clientHeight));
/** True once a section is close, so its photos are never fetched by someone who doesn't scroll. */
function useNear(ref: RefObject<HTMLElement | null>, margin = "1200px 0px") { const [near, set] = useState(false); useEffect(() => { if (!ref.current) return; const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { set(true); o.disconnect(); } }, { rootMargin: margin }); o.observe(ref.current); return () => o.disconnect(); }, []); return near; }

// ---------------- The hero: her, and the VL cast in gold ----------------
const frames = (wide: boolean) => (wide ? 20 : 25), WIDE = "(min-aspect-ratio: 1/1)";
const plate = (wide: boolean, i: number, hd = false, ext = "avif") => `/film/gold/${wide ? "l" : "p"}${String(i).padStart(2, "0")}${hd ? "h" : ""}.${ext}?v=5`;
/** A still from the gold scene. Tall screens get up to 1440 x 2560, wide ones up to 2560 x 1440, so it is never stretched. `at` is [tall, wide]. */
function Plate({ at, lazy, className = "" }: { at: [number, number]; lazy?: boolean; className?: string }) {
  const set = (w: boolean, ext: string) => `${plate(w, at[w ? 1 : 0], false, ext)} ${w ? 1920 : 1080}w, ${plate(w, at[w ? 1 : 0], true, ext)} ${w ? 2560 : 1440}w`;
  return <picture><source media={WIDE} type="image/avif" srcSet={set(true, "avif")} sizes={COVER.wide} /><source media={WIDE} srcSet={set(true, "webp")} sizes={COVER.wide} /><source type="image/avif" srcSet={set(false, "avif")} sizes={COVER.tall} /><img src={plate(false, at[0], false, "webp")} srcSet={set(false, "webp")} sizes={COVER.tall} alt="" width={1080} height={1920} loading={lazy ? "lazy" : "eager"} className={`vx-plate ${className}`} /></picture>;
}
const COVER = { wide: "max(100vw, 178svh)", tall: "max(100vw, 57svh)" };
const TINY = "data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADrbWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAAAAAAAOcGl0bQAAAAAAAQAAAB5pbG9jAAAAAEQAAAEAAQAAAAEAAAETAAAAJAAAAChpaW5mAAAAAAABAAAAGmluZmUCAAAAAAEAAGF2MDFDb2xvcgAAAABqaXBycAAAAEtpcGNvAAAAFGlzcGUAAAAAAAAAAgAAAAIAAAAQcGl4aQAAAAADCAgIAAAADGF2MUOBAAwAAAAAE2NvbHJuY2x4AAEADQAGgAAAABdpcG1hAAAAAAAAAAEAAQQBAoMEAAAALG1kYXQSAAoIGAA2iAhoNCAyFhxHh4Xd0000wsAAAJA1jjx+k1J43sA=";
/** Holds the whole sequence compressed and only the few frames around the current one unpacked, so full HD stays light on a phone. */
type Reel = { wide: boolean; raw: (Blob | undefined)[]; at: Map<number, ImageBitmap>; busy: Set<number> };

function Hero({ still, price }: { still: boolean; price: number }) {
  const root = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), reel = useRef<Reel>({ wide: false, raw: [], at: new Map(), busy: new Set() }), last = useRef(""), pos = useRef({ f: 0, p: -1 });
  const [ends, setEnds] = useState(false);
  useEffect(() => {
    if (still || (navigator as any).connection?.saveData) return;
    let dead = false; const mq = matchMedia(WIDE);
    const avif = new Promise<string>((ok) => { const m = new Image(); m.onload = () => ok(m.width > 0 ? "avif" : "webp"); m.onerror = () => ok("webp"); m.src = TINY; });
    // Coarse to fine: any scroll position has a close frame almost immediately, then the gaps fill in.
    const load = async () => { const ext = await avif; if (dead) return; const n = frames(mq.matches), order = [0, 8, 4, 6, 2, 1, 3, 5, 7].map((k) => Math.round((k / 8) * (n - 1))); for (let i = 0; i < n; i++) if (!order.includes(i)) order.push(i); reel.current.at.forEach((b) => b.close()); const r: Reel = (reel.current = { wide: mq.matches, raw: [], at: new Map(), busy: new Set() }); last.current = ""; let k = 0; setEnds(true);
      const next = async () => { while (!dead && reel.current === r && k < order.length) { const i = order[k++]; try { const x = await fetch(plate(r.wide, i, false, ext)); if (x.ok) { r.raw[i] = await x.blob(); wakeUp(root); } } catch {} } }; for (let n = 0; n < 4; n++) next(); };
    let begun = false; const begin = () => { if (!begun) { begun = true; load(); } }, idle = () => setTimeout(begin, 3500);
    if (document.readyState === "complete") idle(); else addEventListener("load", idle, { once: true }); addEventListener("scroll", begin, { once: true, passive: true }); addEventListener("touchstart", begin, { once: true, passive: true }); addEventListener("pointermove", begin, { once: true, passive: true }); mq.addEventListener("change", load);
    return () => { dead = true; reel.current.at.forEach((b) => b.close()); reel.current.at.clear(); removeEventListener("load", idle); removeEventListener("scroll", begin); removeEventListener("touchstart", begin); removeEventListener("pointermove", begin); mq.removeEventListener("change", load); };
  }, [still]);
  /** Draws the scene at a scroll position. In motion neighbouring frames melt together; at rest it always lands on one whole frame, because two at once would look soft. */
  const draw = (p: number, el: HTMLElement) => {
    const c = canvas.current, r = reel.current, n = frames(r.wide), s = pos.current; if (!c) return false;
    const want = clamp(p / .9) * (n - 1), moving = Math.abs(p - s.p) > .0004; s.p = p; const to = moving ? want : Math.round(want); s.f += (to - s.f) * (moving ? .5 : .16); if (Math.abs(to - s.f) < .004) s.f = to;
    const i = Math.min(n - 1, Math.floor(s.f + 1e-6)), mix = s.f - i;
    r.at.forEach((b, k) => { if (Math.abs(k - i) > 4) { b.close(); r.at.delete(k); } });
    for (const k of [i, i + 1, i - 1, i + 2, i - 2, i + 3]) if (r.busy.size < 3 && r.raw[k] && !r.at.has(k) && !r.busy.has(k)) { r.busy.add(k); createImageBitmap(r.raw[k]!).then((b) => { if (reel.current === r && root.current) { r.at.set(k, b); wakeUp(root); } else b.close(); }, () => { r.raw[k] = undefined; }).finally(() => r.busy.delete(k)); }
    const rest = !moving && s.f === to, end = rest && (i === 0 ? el.querySelector<HTMLImageElement>(".vx-first") : i === n - 1 ? el.querySelector<HTMLImageElement>(".vx-last") : null), hd = !!end && end.complete && end.naturalWidth > 0;
    el.querySelector<HTMLElement>(".vx-last")?.classList.toggle("on", hd && i > 0);
    let A = r.at.get(i), B = r.at.get(i + 1), m = mix; if (!A || (m > .02 && !B)) { m = 0; if (!A) { let d = 1; while (!A && d < 5) { A = r.at.get(i - d) || r.at.get(i + d); d++; } } }
    if (A) { const key = `${r.wide}${[...r.at].find((x) => x[1] === A)![0]}|${m.toFixed(2)}`; if (key !== last.current) { last.current = key; if (c.width !== A.width || c.height !== A.height) { c.width = A.width; c.height = A.height; } const x = c.getContext("2d", { alpha: false })!; x.globalAlpha = 1; x.drawImage(A, 0, 0); if (m > .02 && B) { x.globalAlpha = m; x.drawImage(B, 0, 0); } } }
    c.style.opacity = hd || !last.current ? "0" : "1"; // at either end the 1440p still takes over
    return s.f !== to || moving;
  };
  useScene(root, still, (p, wide, el) => {
    const q = (s: string) => el.querySelector<HTMLElement>(s);
    const busy = draw(p, el);
    const go = wind(p, .16, .62), her = q(".vx-her")!;
    her.style.transform = `translate3d(${(go * (wide ? 58 : 92)).toFixed(2)}%,${(-p * (wide ? 5 : 9)).toFixed(2)}%,0) scale(${(1 + p * .16).toFixed(4)})`; her.style.opacity = (1 - wind(p, .42, .62)).toFixed(3); her.style.visibility = p > .63 ? "hidden" : "visible";
    show(q(".vx-hero"), 1 - wind(p, .05, .22), -70 * wind(p, 0, .26)); show(q(".vx-vow"), wind(p, .6, .82), 46 * (1 - wind(p, .58, .84)));
    q(".vx-scrim")!.style.opacity = (1 - wind(p, .12, .44) * (wide ? 1 : .72)).toFixed(3);
    return busy;
  });
  return (
    <section ref={root} className={still ? "" : "vx-open"} data-testid="section-hero">
      <div className="vx-stage">
        <Plate at={[0, 0]} className="vx-first" />{!still && ends && <Plate at={[24, 19]} className="vx-last" />}<canvas ref={canvas} className="vx-plate" style={{ opacity: 0 }} aria-hidden="true" />
        <picture><source media="(min-width:900px),(min-resolution:2.5dppx)" srcSet="/film/her-1240.webp" /><img className="vx-her" src="/film/her-860.webp" width={860} height={1334} alt="Smiling nurse in a purple Veroluxus V-neck scrub set, arms crossed, stethoscope around her neck" {...({ fetchpriority: "high" } as any)} /></picture>
        <div className="vx-scrim" />
        <div className="vx-copy vx-hero">
          <h1 className="vx-h1">Dressed for the long shift.</h1>
          <p className="vx-lead">9-pocket jogger set. 36 colors. <b data-testid="text-hero-price">{money(price)}</b></p>
          <div className="vx-row flex gap-3 mt-5">
            <Link href="/shop" className={cta} data-testid="button-shop-now">Shop all scrubs <ArrowRight size={17} /></Link>
            <Link href={SET_LINK} className={quiet} data-testid="button-shop-set"><span>Shop the <span className="max-[899px]:sr-only">9-pocket </span>set</span></Link>
          </div>
          <button onClick={() => window.dispatchEvent(new CustomEvent("vx:open-chat", { detail: { prefill: "I'm looking for " } }))} className="mt-3 min-h-[44px] inline-flex items-center gap-2 text-[14px] text-[#F5F0E6]/85 hover:text-[#F0D278] transition text-left" data-testid="button-hero-assistant"><Sparkles size={15} className="text-[#F0D278] shrink-0" />Tell us what you need</button>
        </div>
        {!still && <div className="vx-copy vx-vow"><h2 className="vx-h1 vx-h1-b">Work in style. Care with confidence.</h2></div>}
      </div>
    </section>
  );
}

// ---------------- Nine pockets, then thirty-six colors, on the real photo ----------------
type Stop = { n: number; sum: number; what: string; note: string; pins: [number, number][]; seams: string[]; cam: [number, number, number] };
const STOPS: Stop[] = [
  { n: 1, sum: 1, what: "One chest pocket", note: "Pen, badge, the good scissors.", pins: [[336, 396]], seams: ["M288 352H384V424L336 440L288 424Z"], cam: [1.42, .56, .235] },
  { n: 2, sum: 3, what: "Two lower pockets", note: "Where your hands go at 3 a.m.", pins: [[196, 640], [380, 650]], seams: ["M152 556L254 566V706L142 700Z", "M318 578H424L442 700L330 722Z"], cam: [1.5, .54, .42] },
  { n: 2, sum: 5, what: "Two side pockets", note: "Phone. Finally, a real one.", pins: [[142, 816], [436, 808]], seams: ["M138 764L142 868", "M440 748L434 868"], cam: [1.42, .55, .56] },
  { n: 2, sum: 7, what: "Two cargo pockets", note: "Tape, flushes, a granola bar.", pins: [[134, 958], [410, 952]], seams: ["M128 906H146L142 1012L118 1008Z", "M400 900L424 896L418 1000L398 1004Z"], cam: [1.46, .52, .665] },
  { n: 2, sum: 9, what: "Two back pockets", note: "Turn around. There are two more.", pins: [], seams: [], cam: [2, .567, .565] },
];
const FROM = .08, STEP = .09, COLOR = .68, mid = (i: number) => (i === 4 ? .58 : FROM + STEP * (i + .55));
/** Her back pockets, traced on the photo of her back once she has turned. */
const BACK_SEAMS = ["M1010 335L1352 317V600Q1352 690 1300 715Q1240 730 1170 732L1090 728Q1060 720 1020 600Q1000 500 1000 420Z", "M787 350Q830 336 880 335Q870 420 872 520Q880 620 888 665Q885 715 830 735L767 757Z"], BACK_PINS = [[1180, 520, 9], [828, 540, 8]];
const behind = (x: number, y: number) => [(434 + (x - 1196) * .503) / 7.62, (1225 + (y - 940) * .503) / 20.94];

/** Paints a card with the visitor's color and hands it to the phone's share sheet. */
async function shareShade(c: Shade) {
  const cv = document.createElement("canvas"), W = (cv.width = 1080), H = (cv.height = 1920), x = cv.getContext("2d")!, art = document.createElement("canvas");
  (await dyer(art, true)).paint(rgb(c.hex)); await Promise.all([document.fonts.load("600 90px Cinzel"), document.fonts.load("500 34px Manrope")]);
  const g = x.createRadialGradient(W / 2, 760, 60, W / 2, 900, 1250); g.addColorStop(0, "#2B1055"); g.addColorStop(1, "#1E0A3E"); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const gold = x.createLinearGradient(0, 260, W, 1000); ["#F0D278", "#D4AF37", "#F0D278"].forEach((k, i) => gold.addColorStop(i / 2, k));
  x.save(); x.translate(50, 330); x.scale(980 / 161.4, 980 / 161.4); x.fillStyle = gold; x.fill(new Path2D(VL_V)); x.fill(new Path2D(VL_L)); x.restore();
  const h = 1560, w = (h * SET_W) / SET_H; x.drawImage(art, (W - w) / 2, 150, w, h);
  const f = x.createLinearGradient(0, 1080, 0, 1480); f.addColorStop(0, "rgba(30,10,62,0)"); f.addColorStop(1, "#1E0A3E"); x.fillStyle = f; x.fillRect(0, 1080, W, H - 1080);
  x.textAlign = "center"; x.fillStyle = "#F5F0E6"; x.font = "500 36px Manrope"; x.fillText("My shift color", W / 2, 1480);
  x.fillStyle = "#F0D278"; let s = 92; const name = c.v.split(" / ")[0].toUpperCase(); try { (x as any).letterSpacing = "6px"; } catch {} do { x.font = `600 ${s}px Cinzel`; s -= 4; } while (x.measureText(name).width > W - 120); x.fillText(name, W / 2, 1590);
  try { (x as any).letterSpacing = "0px"; } catch {} x.fillStyle = "#F5F0E6"; x.font = "500 34px Manrope"; x.fillText("One of 36, at veroluxus.com", W / 2, 1670);
  const blob = await new Promise<Blob>((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error("no image"))), "image/png")), file = new File([blob], `veroluxus-${name.toLowerCase().replace(/\W+/g, "-")}.png`, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], text: "My shift color" }); } catch (e: any) { if (e?.name !== "AbortError") throw e; } return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

function Shades({ list, at, pick, strip }: { list: Shade[]; at: number; pick: (i: number) => void; strip?: React.Ref<HTMLDivElement> }) {
  return (
    <div className={strip ? "vx-dial" : "vx-grid"} role="group" aria-label="Preview a color">
      {strip && <span className="vx-needle" aria-hidden="true" />}
      <div className="vx-strip" ref={strip}>{(strip ? [...list, ...list, ...list] : list).map((c, k) => { const i = k % list.length, copy = !!strip && (k < list.length || k >= 2 * list.length); return <button key={k} type="button" onClick={() => pick(i)} aria-pressed={i === at} aria-label={c.v} title={c.v} tabIndex={copy ? -1 : undefined} aria-hidden={copy || undefined} className="vx-shade"><i style={{ background: c.hex }} /></button>; })}</div>
    </div>
  );
}

function SetScene({ still, price }: { still: boolean; price: number }) {
  const root = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), strip = useRef<HTMLDivElement>(null), near = useNear(root);
  const [at, setAt] = useState(24), [stop, setStop] = useState(-1), [share, setShare] = useState<"" | "busy" | "err">("");
  const m = useRef({ p: 0, dial: -1, picked: null as null | { i: number; p: number }, dye: null as Awaited<ReturnType<typeof dyer>> | null, asked: false, idx: 24, stop: -1, hold: null as null | { i: number; p: number }, off: 0, turn: null as Turner | null, noTurn: false, turning: false }), spin = useRef<HTMLCanvasElement>(null);
  const { data } = useQuery<any>({ queryKey: ["/api/products", String(SET)], enabled: near });
  const list: Shade[] = data?.choices?.find((c: any) => c.name === "Color")?.values || [];
  const now = list[Math.min(at, list.length - 1)], cost = (data?.price ?? price) + (now?.addPrice || 0);
  const dyeOnce = (noGL = false) => { const s = m.current; if (s.asked || !canvas.current) return; s.asked = true; dyer(canvas.current, noGL).then((d) => { s.dye = d; wakeUp(root); if (still) paintStill(24); }).catch(() => {}); };
  const turnOnce = () => { const s = m.current; if (s.turning || !spin.current) return; s.turning = true; const c = spin.current, flat = () => { s.turn = null; s.noTurn = true; wakeUp(root); }; c.addEventListener("webglcontextlost", flat); import("./turn").then((x) => x.turner(c)).then((t) => { s.turn = t; wakeUp(root); }).catch(flat); };
  const paintStill = (i: number) => { const c = list[i]; if (c && m.current.dye) { m.current.dye.paint(rgb(c.hex)); canvas.current?.classList.add("on"); } };

  useScene(root, still, (page, wide, el) => {
    const s = m.current, real = scrolled(el);
    // A tapped pocket plays in place: the scene moves to it while the page stays put, and scrolling on hands it back.
    if (s.hold && Math.abs(real - s.hold.p) > .012) s.hold = null;
    const lead = s.hold ? (s.hold.i === 4 && !s.turn && !s.noTurn ? .465 : mid(s.hold.i)) - page : 0;
    s.off += (lead - s.off) * .09; if (Math.abs(lead - s.off) < .0008) s.off = lead;
    const p = page + s.off, stage = el.firstElementChild as HTMLElement, W = stage.clientWidth, H = stage.clientHeight, q = (x: string) => el.querySelector<HTMLElement>(x); s.p = p;
    // Camera: she stands full length, we move in pocket by pocket, then step back for color.
    const h0 = H * (wide ? 1.14 : 1.02), w0 = h0 * SET_W / SET_H, ax = wide ? .67 : .5, home: [number, number, number] = [1, .52, wide ? .43 : .34];
    let cam = [...home] as number[], y0 = wide ? .5 : .36; const cams = [...STOPS.map((x, i) => (i === 4 ? [x.cam[0], x.cam[1], wide ? .592 : x.cam[2]] : x.cam)), home];
    cams.forEach((c, i) => { const a = i === 5 ? COLOR : FROM + STEP * i, t = wind(p, a - .035, a + .045); cam = cam.map((v, k) => v + (c[k] - v) * t); });
    const z = 1 + (cam[0] - 1) * (wide ? 1.05 : 1); cam[2] = Math.max(cam[2], y0 * H / (h0 * z) + .006); /* the photo is cropped at the hairline, so its edge stays above the frame */
    const fig = q(".vx-figure")!;
    fig.style.width = w0 * 1.5 + "px"; fig.style.transform = `translate3d(${(ax * W - cam[1] * w0 * z).toFixed(1)}px,${(y0 * H - cam[2] * h0 * z).toFixed(1)}px,0) scale(${(z / 1.5).toFixed(4)})`; fig.style.setProperty("--z", (1.5 / z).toFixed(4)); fig.style.opacity = "1";
    q(".vx-bokeh")!.style.transform = `translate3d(${(-(cam[1] - .5) * 60).toFixed(1)}px,${((.4 - cam[2]) * 160).toFixed(1)}px,0) scale(1.15)`;
    const k = s.hold ? s.hold.i : p < FROM ? -1 : p < COLOR - .03 ? (p < .51 ? Math.min(3, Math.floor((p - FROM) / STEP)) : 4) : 5; if (k !== s.stop) { s.stop = k; setStop(k); }
    show(q(".vx-pk"), wind(p, FROM - .01, FROM + .035) * (1 - wind(p, COLOR - .05, COLOR - .01))); show(q(".vx-pk0"), 1 - wind(p, FROM - .04, FROM), -30 * wind(p, FROM - .05, FROM)); show(q(".vx-colors"), wind(p, COLOR - .02, COLOR + .04), 34 * (1 - wind(p, COLOR - .02, COLOR + .05)));
    // For the last two she turns all the way round, and comes back to face us for the colors.
    const deg = 180 * wind(p, .47, .56) + 180 * wind(p, .6, .665), away = deg > .2 && deg < 359.8 && !!s.turn; if (p > .2 || s.hold) turnOnce();
    if (away) s.turn!.paint(deg, (w0 * z * Math.min(devicePixelRatio || 1, 3)) / SET_W); fig.classList.toggle("away", away); fig.classList.toggle("flat", !!s.noTurn && deg > 90 && deg < 270);
    if (s.noTurn) fig.style.setProperty("--turn", `${deg > 90 && deg < 270 ? deg - 180 : deg}deg`); fig.classList.toggle("back", deg > 168 && deg < 192 && (away || !!s.noTurn));
    // Thirty-six colors, tied to the scroll. A tap holds one until you scroll on.
    const n = list.length; if (p > .3) dyeOnce(); if (!n) return s.off !== lead;
    if (s.picked && Math.abs(real - s.picked.p) > .012) s.picked = null;
    const run = clamp((p - COLOR - .04) / (.96 - COLOR)), want = s.picked ? s.picked.i + (s.picked.i < 24 ? n : 0) : 24 + Math.round(run * (n - 1)); // always comes to rest on one whole color
    s.dial = s.dial < 0 ? want : s.dial + (want - s.dial) * .12; if (Math.abs(want - s.dial) < .002) s.dial = want;
    const i = Math.floor(s.dial + 1e-6), f = s.dial - i, A = list[i % n], B = list[(i + 1) % n];
    if (s.dye) { if (p > COLOR - .06) s.dye.paint(rgb(A.hex), rgb(B.hex), clamp((f - .25) / .5)); canvas.current!.classList.toggle("on", p > COLOR); }
    const c = Math.round(s.dial) % n; if (c !== s.idx) { s.idx = c; setAt(c); }
    strip.current?.style.setProperty("--pos", (n + s.dial % n).toFixed(3));
    return s.dial !== want || s.off !== lead;
  });
  useEffect(() => { wakeUp(root); if (still && list.length) { dyeOnce(true); } }, [list.length, still]);
  const pick = (i: number) => { setAt(i); if (still) return paintStill(i); m.current.picked = { i, p: scrolled(root.current!) }; wakeUp(root); };
  const hold = (i: number) => { if (!root.current) return; m.current.hold = { i, p: scrolled(root.current) }; wakeUp(root); };
  // All five pockets by name, from the opening frame on. The opening list hands keyboard focus to the running one when it steps aside.
  const ticks = (opening: boolean) => <div className="vx-ticks" role="group" aria-label="Pockets">{STOPS.map((x, i) => { const [n, kind] = x.what.split(" "); return <button key={x.what} type="button" onClick={(e) => { hold(i); if (opening && !e.detail) setTimeout(() => root.current?.querySelectorAll<HTMLElement>(".vx-pk .vx-ticks button")[i]?.focus({ preventScroll: true }), 900); }} aria-label={x.what} aria-pressed={i === stop} className={i <= stop ? "on" : ""}><i /><span><u>{n} </u>{kind}<u> {x.n > 1 ? "pockets" : "pocket"}</u></span></button>; })}</div>;
  const send = () => { if (!now) return; setShare("busy"); shareShade(now).then(() => setShare(""), () => setShare("err")); };
  const backMarks = <>
    <svg viewBox="0 0 762 2094" className="vx-back-seams" aria-hidden="true"><g transform="translate(-167.588 752.18) scale(.503)">{BACK_SEAMS.map((d) => <path key={d} d={d} className="on" />)}</g></svg>
    {BACK_PINS.map(([x, y, n]) => { const [l, t] = behind(x, y); return <span key={n} className="vx-pin vx-pin-n" style={{ left: `${l}%`, top: `${t}%` }} aria-hidden="true"><i>{n}</i></span>; })}
  </>;
  const figure = (withDye: boolean) => (
    <div className="vx-figure">
      {near ? <img src="/film/set/real.webp?v=4" width={SET_W} height={SET_H} alt="Nurse wearing the Women's 9-Pocket Poplin Jogger Scrub Set, one hand in the lower pocket" /> : null}
      {!still && near && <><img src="/film/set/back.webp?v=4" width={980} height={2360} alt="" className="vx-behind" /><canvas ref={spin} className="vx-spin" aria-hidden="true" /></>}
      {withDye && <canvas ref={canvas} width={SET_W} height={SET_H} aria-hidden="true" />}
      <svg viewBox="0 0 508 1396" aria-hidden="true">{STOPS.map((x, i) => x.seams.map((d) => <path key={d} d={d} className={still || i === stop ? "on" : ""} />))}</svg>
      {!still && backMarks}
      {!still && STOPS.map((x, i) => x.pins.map(([px, py]) => <button key={px + "-" + py} type="button" tabIndex={-1} className={`vx-pin ${i === stop ? "on" : ""} ${stop > 4 ? "off" : ""}`} style={{ left: `${px / 5.08}%`, top: `${py / 13.96}%` }} onClick={() => hold(i)} aria-label={x.what}><i /></button>))}
    </div>
  );
  const cur = STOPS[clamp(stop, 0, 4)];
  const colors = (
    <div className="vx-copy vx-colors">
      <h2 className="vx-h2">It photographs in red. It comes in 36.</h2>
      <p className="vx-shade-name" aria-live={still ? "polite" : "off"}>{now?.v || "Purple"}</p>
      <div className="vx-dial-slot">{list.length > 0 && <Shades list={list} at={at} pick={pick} strip={still ? undefined : strip} />}</div>
      <div className="vx-row flex items-center gap-3 mt-4">
        <Link href={now ? `${SET_LINK}?color=${encodeURIComponent(now.v)}` : SET_LINK} className={cta} data-testid="button-shop-color">Shop the set · {money(cost)} <ArrowRight size={17} /></Link>
        <button type="button" onClick={send} disabled={!now || share === "busy"} className={quiet} data-testid="button-share-color"><Share2 size={16} />{share === "busy" ? "Making it" : <span>Share<span className="max-[899px]:sr-only"> my color</span></span>}</button>
      </div>
      <p className="vx-note">{share === "err" ? "That didn't save. Try once more." : "Color is a digital preview on one photo; fabric may differ slightly. 2X and up cost more."}</p>
    </div>
  );
  if (still) return (
    <section ref={root} className="vx-still" data-testid="section-shift">
      <div className="vx-pair"><div className="vx-both">{figure(false)}<div className="vx-backshot">{near && <img src="/film/set/back.webp?v=4" width={980} height={2360} alt="The back of the same jogger, showing two back pockets" />}<svg viewBox="700 80 980 2360" aria-hidden="true">{BACK_SEAMS.map((d) => <path key={d} d={d} />)}</svg></div></div><div><h2 className="vx-h2">Nine pockets. Every one earns its keep.</h2><ol className="vx-list">{STOPS.map((x) => <li key={x.what}><b>{x.what}</b><span>{x.note}</span></li>)}</ol></div></div>
      <div className="vx-pair">{figure(true)}{colors}</div>
    </section>
  );
  return (
    <section ref={root} className="vx-set" data-testid="section-shift">
      <div className="vx-stage">
        <div className="vx-bokeh" aria-hidden="true" />
        {figure(true)}
        <div className="vx-scrim" />
        <div className="vx-copy vx-pk0"><h2 className="vx-h1 vx-h1-b">Nine pockets. Every one earns its keep.</h2>{ticks(true)}</div>
        <div className="vx-copy vx-pk">
          <p className="vx-count" aria-hidden="true"><b key={cur.sum}>{cur.sum}</b><span>of nine</span></p>
          <div key={cur.what} className="vx-swap"><h3 className="vx-h2">{cur.what}</h3><p className="vx-lead">{cur.note}</p></div>
          {ticks(false)}
        </div>
        {colors}
      </div>
    </section>
  );
}

// ---------------- Clock out: a hoodie you can turn, printed from the original artwork ----------------
const HOODIES = [{ id: "900011", name: "Charting & Chilling", sleeve: "The VL, down both arms." }, { id: "900010", name: "Scrubs Off", sleeve: "A heartbeat down one arm. Never Off Duty down the other." }, { id: "900012", name: "7A To 7P", sleeve: "Linked VL marks, down both arms." }];
const FACES = ["front", "sleeve", "back"] as const, FACE_AT = { front: 0, sleeve: -64, back: 180 };
function OffDuty({ still, items }: { still: boolean; items: Card[] }) {
  const have = HOODIES.filter((h) => items.some((p) => String(p.id) === h.id)), root = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), near = useNear(root);
  const [id, setId] = useState(have[0]?.id), [color, setColor] = useState("Navy"), [face, setFace] = useState(0), [mode, setMode] = useState<"wait" | "live" | "flat">("wait"), [used, setUsed] = useState(false);
  const g = useRef<Garment | null>(null), own = useRef(false), from = useRef<{ x: number; y: number } | null>(null), turned = useRef(0), box = useRef<HTMLDivElement>(null);
  const cur = have.find((h) => h.id === id) || have[0], card = items.find((p) => String(p.id) === cur?.id), pick = useRef({ id: cur?.id, color }); pick.current = { id: cur?.id, color };
  const { data } = useQuery<any>({ queryKey: ["/api/products", String(cur?.id)], enabled: near && !!cur });
  const colors: string[] = (data?.choices?.find((c: any) => c.name === "Color")?.values || []).map((c: any) => c.v).filter((c: string) => OD_COLORS[c]);
  useEffect(() => {
    if (!near || !canvas.current || !cur) return; let dead = false; const c = canvas.current, flat = () => { if (!dead) setMode("flat"); }; c.addEventListener("vx:lost", flat);
    import("./garment").then(({ garment }) => garment(c, (a) => { turned.current = a; const d = Math.abs((((a % 360) + 540) % 360) - 180); setFace(d < 32 ? 0 : d < 122 ? 1 : 2); const n = Math.round(((a % 360) + 360) % 360); box.current?.setAttribute("aria-valuenow", String(n)); }, still)).then(async (x) => { if (dead) return x.stop(); g.current = x; await x.dress(Number(pick.current.id), OD_COLORS[pick.current.color]); if (!dead) { setMode("live"); wakeUp(root); } }).catch(flat);
    return () => { dead = true; c.removeEventListener("vx:lost", flat); g.current?.stop(); g.current = null; };
  }, [near]);
  useEffect(() => { g.current?.dress(Number(cur?.id), OD_COLORS[color]).catch(() => setMode("flat")); }, [cur?.id, color]);
  // Scrolling turns it slowly from front to back. The moment someone takes hold of it, it is theirs and the scroll lets go.
  useScene(root, still || !cur, (p) => { if (!own.current) g.current?.turn(-64 * wind(p, .1, .42) - 116 * wind(p, .52, .88)); });
  if (!cur || !card) return null;
  const mine = () => { own.current = true; if (!used) setUsed(true); };
  const turn = (i: number) => { mine(); setFace(i); g.current?.turn(FACE_AT[FACES[i]]); };
  const drop = () => { if (from.current) { from.current = null; g.current?.drop(); } };
  const line = face === 0 ? "The VL, front and center." : face === 1 ? cur.sleeve : "The back says what the chart can't.";
  const shot = odShot(cur.id, color, mode === "flat" ? (["front", "left", "back"] as const)[face] : "front");
  return (
    <section ref={root} className={still ? "vx-off-still" : "vx-off"} data-testid="section-hoodie">
      <div className="vx-stage">
        <div ref={box} className={`vx-turn ${mode}`} role="slider" tabIndex={0} aria-label={`Turn the ${showTitle(card.title)}`} aria-valuemin={0} aria-valuemax={360} aria-valuenow={0} aria-valuetext={`${color}, ${FACES[face]} view`} data-testid="hoodie-turn"
          onKeyDown={(e) => { const d = e.key === "ArrowLeft" ? -30 : e.key === "ArrowRight" ? 30 : 0; if (d) { e.preventDefault(); mine(); g.current?.nudge(d); } }}
          onPointerDown={(e) => { if (mode !== "live" || e.button) return; from.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { const f = from.current; if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y; if (!dx && !dy) return; if (Math.abs(dx) > 0 && !e.currentTarget.dataset.held) { e.currentTarget.dataset.held = "1"; mine(); g.current?.grab(); } from.current = { x: e.clientX, y: e.clientY }; g.current?.drag(dx, dy); }}
          onPointerUp={(e) => { delete e.currentTarget.dataset.held; drop(); }} onPointerCancel={(e) => { delete e.currentTarget.dataset.held; drop(); }}>
          {near && <img src={shot} width={1400} height={1400} alt={`${showTitle(card.title)} in ${color}, ${FACES[face]}`} draggable={false} />}
          <canvas ref={canvas} aria-hidden="true" />
          {mode === "live" && <span className={`vx-hint ${used ? "off" : ""}`} aria-hidden="true"><Rotate3d size={16} />Drag to turn</span>}
        </div>
        <div className="vx-copy vx-hood">
          <h2 className="vx-h2">Clock out. Turn around.</h2>
          <p key={line} className="vx-lead vx-swap">{line}</p>
          <div className="vx-chips" role="group" aria-label="Choose a view">{FACES.map((f, i) => <button key={f} type="button" className="vx-chip" aria-pressed={face === i} onClick={() => turn(i)} data-testid={`button-view-${f}`}>{f[0].toUpperCase() + f.slice(1)}</button>)}</div>
          <div className="vx-chips" role="group" aria-label="Choose a hoodie">{have.map((h) => <button key={h.id} type="button" className="vx-chip vx-chip-q" aria-pressed={h.id === cur.id} onClick={() => setId(h.id)} data-testid={`button-hoodie-${h.id}`}>{h.name}</button>)}</div>
          <div className="vx-tones" role="group" aria-label="Choose a color">{colors.map((c) => <button key={c} type="button" className="vx-shade" aria-pressed={c === color} aria-label={c} title={c} onClick={() => setColor(c)} data-testid={`button-tone-${colorSlug(c)}`}><i style={{ background: OD_COLORS[c] }} /></button>)}{colors.length > 0 && <span>{color}</span>}</div>
          <Link href={productPath(card)} className={`${cta} mt-3`} data-testid="button-shop-hoodie">Shop this hoodie · {money(card.price)} <ArrowRight size={17} /></Link>
          <p className="vx-note">3D preview made from the original print files. Fabric shade may differ slightly. <a href="/film/3d/CREDITS.txt" className="underline underline-offset-2">3D credit</a></p>
        </div>
      </div>
    </section>
  );
}

function DayOff({ still, items }: { still: boolean; items: Card[] }) {
  const ref = useRef<HTMLElement>(null), worn = items.find((p) => p.id === 900011);
  useScene(ref, still, (p, _w, el) => { el.querySelector<HTMLElement>("img")!.style.transform = `translate3d(0,${((p - .5) * -7).toFixed(2)}%,0) scale(${(1.17 - p * .06).toFixed(4)})`; }, false);
  return (
    <section ref={ref} className="vx-dayoff">
      <picture><source type="image/avif" srcSet="/film/steps-1400.avif 1400w, /film/steps-2400.avif 2400w" sizes="(min-aspect-ratio:1/1) 100vw, 115svh" /><img src="/film/steps-1400.webp" srcSet="/film/steps-900.webp 900w, /film/steps-1400.webp 1400w, /film/steps-2400.webp 2400w" sizes="(min-aspect-ratio:1/1) 100vw, 115svh" width={1400} height={1400} loading="lazy" alt="Man sitting on city steps with coffee and snacks, wearing the navy Charting & Chilling hoodie" /></picture>
      <div className="vx-wrap vx-dayoff-copy"><h2 className="vx-h1 vx-h1-b">Say it on your day off.</h2>{worn && <Link href={productPath(worn)} className="vx-all" data-testid="link-worn">Worn here: {showTitle(worn.title)}, {money(worn.price)} <ArrowRight size={15} /></Link>}</div>
    </section>
  );
}

/** Backs first: that's where the line is. The crewneck prints on the front, so it leads with that. */
function Twelve({ items }: { items: Card[] }) {
  return (
    <section className="vx-wrap pt-10" data-testid="section-off-duty">
      <div className="flex items-end justify-between gap-4 mb-7"><h2 className="vx-h2">Twelve ways to clock out.</h2><Link href="/collections/off-duty" className="vx-all">All Off-Duty <ArrowRight size={15} /></Link></div>
      <div className="vx-rail no-scrollbar">{items.map((p) => {
        const lead = p.id === 900006 || !p.image2 ? p.image : p.image2, other = lead === p.image ? p.image2 : p.image;
        return (
          <Link key={p.id} href={productPath(p)} className="vx-ticket group" data-testid={`card-offduty-${p.id}`}>
            <span className="vx-ticket-img"><img src={img(lead, 640)} srcSet={`${img(lead, 640)} 640w, ${img(lead, 900)} 900w`} sizes="(max-width:416px) 72vw, 300px" alt={`${showTitle(p.title)}, ${lead === p.image ? "front" : "back print"}`} loading="lazy" />{other && <img src={img(other, 320)} alt="" loading="lazy" className="vx-ticket-front" />}</span>
            <span className="block mt-3 text-[15px] leading-snug">{showTitle(p.title)}</span><span className="block mt-1 font-semibold text-[#F0D278]">{money(p.price)}</span>
          </Link>
        );
      })}</div>
    </section>
  );
}

function Closing() {
  return (
    <section className="vx-close">
      <Plate at={[20, 15]} lazy />
      <div className="vx-close-copy"><h2 className="vx-h1 vx-h1-b">Find your next shift.</h2><Link href="/shop" className={`${cta} mt-6`} data-testid="button-shop-final">Shop all scrubs <ArrowRight size={17} /></Link></div>
    </section>
  );
}

export function Home() {
  const { data } = useQuery<HomeData>({ queryKey: ["/api/home"] });
  useMeta(HOME_META);
  const [still, setStill] = useState(false);
  useEffect(() => { const m = matchMedia("(prefers-reduced-motion: reduce)"), f = () => setStill(m.matches); f(); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
  const price = [...(data?.trending || []), ...(data?.fresh || [])].find((p) => p.id === SET)?.price ?? 53.99;
  const head = (t: string, href?: string) => <div className="flex items-end justify-between gap-4 mb-7"><h2 className="vx-h2">{t}</h2>{href && <Link href={href} className="vx-all">View all <ArrowRight size={15} /></Link>}</div>;
  return (
    <div className="vx-home">
      <Hero key={still ? "sh" : "fh"} still={still} price={price} />
      <SetScene key={still ? "s" : "f"} still={still} price={price} />
      {data?.offDuty && <OffDuty key={still ? "so" : "fo"} still={still} items={data.offDuty} />}
      {data?.offDuty && <DayOff key={still ? "sd" : "fd"} still={still} items={data.offDuty} />}
      {data?.offDuty && <Twelve items={data.offDuty} />}
      <section className="vx-wrap pt-24">{head("Trending this week", "/shop")}<div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-8">{data ? data.trending.slice(0, 8).map((p) => <ProductCard key={p.id} p={p} />) : <ProductSkeletons />}</div></section>
      <section className="vx-wrap pt-24">{head("Shop by category")}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">{(data?.categories || []).filter((c) => c.count >= 8 && c.name !== "More").slice(0, 6).map((c) => (
          <Link key={c.name} href={shopHref({ category: c.name })} className="group rounded-xl overflow-hidden ring-1 ring-[#D4AF37]/20 hover:ring-[#D4AF37]/70 transition bg-[#2B1055]" data-testid={`link-category-${c.name}`}>
            <div className="aspect-square product-img"><img src={img(c.image, 400)} alt="" loading="lazy" className="w-full h-full object-contain p-3 group-hover:scale-[1.03] transition-transform duration-700" /></div>
            <div className="p-3"><div className="text-sm font-semibold">{c.name}</div><div className="text-[13px] text-[#F5F0E6]/75">{c.count} styles · from {money(c.from)}</div></div>
          </Link>))}</div></section>
      <section className="vx-wrap pt-24">{head("New arrivals", "/shop?sort=new")}<div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-8">{data ? data.fresh.map((p) => <ProductCard key={p.id} p={p} />) : <ProductSkeletons />}</div></section>
      <div className="vx-wrap"><Reviews list={data?.reviews} title="From verified buyers" showProduct /></div>
      <div className="vx-wrap pt-24"><TrustBar /></div>
      <Closing />
    </div>
  );
}
