import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { useEffect, useRef, useState, type RefObject } from "react";
import { ArrowRight, Share2, Sparkles } from "lucide-react";
import { money, img, type Card } from "@/lib/store";
import { ProductCard, ProductSkeletons, TrustBar } from "@/components/brand";
import { Reviews, type Review } from "@/components/reviews";
import { useMeta } from "@/lib/meta";
import { HOME_META, productPath, shopHref, showTitle } from "@shared/seo";
import { VL_L, VL_V } from "./vl";
import { dyer, rgb, SET_H, SET_W } from "./dye";
import "./film.css";

type HomeData = { reviews?: Review[]; offDuty?: Card[]; trending: Card[]; fresh: Card[]; total: number; categories: { name: string; count: number; from: number; image: string }[] };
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
/** Scrolls to a moment inside a pinned scene. */
const goTo = (el: HTMLElement | null, p: number) => { if (el) window.scrollTo({ top: el.getBoundingClientRect().top + scrollY + p * (el.offsetHeight - el.firstElementChild!.clientHeight) - (el.firstElementChild as HTMLElement).offsetTop, behavior: "smooth" }); };
/** True once a section is close, so its photos are never fetched by someone who doesn't scroll. */
function useNear(ref: RefObject<HTMLElement | null>, margin = "1200px 0px") { const [near, set] = useState(false); useEffect(() => { if (!ref.current) return; const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { set(true); o.disconnect(); } }, { rootMargin: margin }); o.observe(ref.current); return () => o.disconnect(); }, []); return near; }

// ---------------- The hero: her, and the VL cast in gold ----------------
const frames = (wide: boolean) => (wide ? 20 : 25), WIDE = "(min-aspect-ratio: 1/1)";
const plate = (wide: boolean, i: number) => `/film/vl/${wide ? "l" : "p"}${String(i).padStart(2, "0")}.webp`;
function Plate({ at, lazy, className = "" }: { at: number; lazy?: boolean; className?: string }) { const i = (w: boolean) => Math.round(at * (frames(w) - 1)); return <picture><source media={WIDE} srcSet={plate(true, i(true))} /><img src={plate(false, i(false))} alt="" width={720} height={1280} loading={lazy ? "lazy" : "eager"} className={`vx-plate ${className}`} /></picture>; }

function Hero({ still, price }: { still: boolean; price: number }) {
  const root = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), reel = useRef<{ wide: boolean; at: (HTMLImageElement | undefined)[] }>({ wide: false, at: [] }), last = useRef("");
  useEffect(() => {
    if (still || (navigator as any).connection?.saveData) return;
    let dead = false; const mq = matchMedia(WIDE);
    // Coarse to fine: any scroll position has a close frame almost immediately, then the gaps fill in.
    const load = () => { if (dead) return; const n = frames(mq.matches), order = [0, 8, 4, 6, 2, 1, 3, 5, 7].map((k) => Math.round((k / 8) * (n - 1))); for (let i = 0; i < n; i++) if (!order.includes(i)) order.push(i); const r = (reel.current = { wide: mq.matches, at: [] as (HTMLImageElement | undefined)[] }); last.current = ""; let k = 0;
      const next = () => { if (dead || reel.current !== r || k >= order.length) return; const i = order[k++], m = new Image(); m.onload = () => { m.decode().catch(() => {}).then(() => { r.at[i] = m; wakeUp(root); next(); }); }; m.onerror = next; m.src = plate(r.wide, i); }; for (let n = 0; n < 4; n++) next(); };
    let begun = false; const begin = () => { if (!begun) { begun = true; load(); } }, idle = () => setTimeout(begin, 1400);
    if (document.readyState === "complete") idle(); else addEventListener("load", idle, { once: true }); addEventListener("scroll", begin, { once: true, passive: true }); addEventListener("touchstart", begin, { once: true, passive: true }); mq.addEventListener("change", load);
    return () => { dead = true; removeEventListener("load", idle); removeEventListener("scroll", begin); removeEventListener("touchstart", begin); mq.removeEventListener("change", load); };
  }, [still]);
  const draw = (at: number) => {
    const c = canvas.current, r = reel.current.at; if (!c) return;
    const n = frames(reel.current.wide), f = at * (n - 1), i = Math.min(n - 1, Math.floor(f)); let mix = f - i, a = r[i]; const b = r[i + 1];
    if (!a || (mix > 0 && !b)) { mix = 0; let d = 1; while (!a && d < n) { a = r[i - d] || r[i + d]; d++; } } if (!a) return;
    const key = `${a.src}|${mix.toFixed(2)}`; if (key === last.current) return; last.current = key;
    if (c.width !== a.naturalWidth || c.height !== a.naturalHeight) { c.width = a.naturalWidth; c.height = a.naturalHeight; }
    const x = c.getContext("2d", { alpha: false })!; x.globalAlpha = 1; x.drawImage(a, 0, 0); if (mix > .02 && b) { x.globalAlpha = mix; x.drawImage(b, 0, 0); } c.style.opacity = "1";
  };
  useScene(root, still, (p, wide, el) => {
    const q = (s: string) => el.querySelector<HTMLElement>(s);
    draw(clamp(p / .9));
    const go = wind(p, .16, .62), her = q(".vx-her")!;
    her.style.transform = `translate3d(${(go * (wide ? 58 : 92)).toFixed(2)}%,${(-p * (wide ? 5 : 9)).toFixed(2)}%,0) scale(${(1 + p * .16).toFixed(4)})`; her.style.opacity = (1 - wind(p, .42, .62)).toFixed(3); her.style.visibility = p > .63 ? "hidden" : "visible";
    show(q(".vx-hero"), 1 - wind(p, .05, .22), -70 * wind(p, 0, .26)); show(q(".vx-vow"), wind(p, .6, .82), 46 * (1 - wind(p, .58, .84)));
    q(".vx-scrim")!.style.opacity = (1 - wind(p, .14, .5) * .72).toFixed(3);
  });
  return (
    <section ref={root} className={still ? "" : "vx-open"} data-testid="section-hero">
      <div className="vx-stage">
        <Plate at={still ? .5 : 0} /><canvas ref={canvas} className="vx-plate" style={{ opacity: 0 }} aria-hidden="true" />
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
  { n: 2, sum: 9, what: "Two back pockets", note: "Behind her, so not in this photo.", pins: [], seams: [], cam: [1, .52, .34] },
];
const FROM = .09, STEP = .1, mid = (i: number) => FROM + STEP * (i + .55), COLOR = .62;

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
  const m = useRef({ p: 0, dial: -1, picked: null as null | { i: number; p: number }, dye: null as Awaited<ReturnType<typeof dyer>> | null, asked: false, idx: 24, stop: -1 });
  const { data } = useQuery<any>({ queryKey: ["/api/products", String(SET)], enabled: near });
  const list: Shade[] = data?.choices?.find((c: any) => c.name === "Color")?.values || [];
  const now = list[Math.min(at, list.length - 1)], cost = (data?.price ?? price) + (now?.addPrice || 0);
  const dyeOnce = (noGL = false) => { const s = m.current; if (s.asked || !canvas.current) return; s.asked = true; dyer(canvas.current, noGL).then((d) => { s.dye = d; wakeUp(root); if (still) paintStill(24); }).catch(() => {}); };
  const paintStill = (i: number) => { const c = list[i]; if (c && m.current.dye) { m.current.dye.paint(rgb(c.hex)); canvas.current?.classList.add("on"); } };

  useScene(root, still, (p, wide, el) => {
    const s = m.current, stage = el.firstElementChild as HTMLElement, W = stage.clientWidth, H = stage.clientHeight, q = (x: string) => el.querySelector<HTMLElement>(x); s.p = p;
    // Camera: she stands full length, we move in pocket by pocket, then step back for color.
    const h0 = H * (wide ? 1.14 : 1.02), w0 = h0 * SET_W / SET_H, ax = wide ? .67 : .5, home: [number, number, number] = [1, .52, wide ? .43 : .34];
    let cam = [...home] as number[], y0 = wide ? .5 : .36; const cams = [...STOPS.map((x, i) => (i === 4 ? home : x.cam)), home];
    cams.forEach((c, i) => { const t = wind(p, FROM + STEP * i - .035, FROM + STEP * i + .045); cam = cam.map((v, k) => v + (c[k] - v) * t); });
    const z = 1 + (cam[0] - 1) * (wide ? 1.05 : 1); cam[2] = Math.max(cam[2], y0 * H / (h0 * z) + .006); /* the photo is cropped at the hairline, so its edge stays above the frame */
    const fig = q(".vx-figure")!;
    fig.style.width = w0 * 1.5 + "px"; fig.style.transform = `translate3d(${(ax * W - cam[1] * w0 * z).toFixed(1)}px,${(y0 * H - cam[2] * h0 * z).toFixed(1)}px,0) scale(${(z / 1.5).toFixed(4)})`; fig.style.setProperty("--z", (1.5 / z).toFixed(4)); fig.style.opacity = "1";
    q(".vx-bokeh")!.style.transform = `translate3d(${(-(cam[1] - .5) * 60).toFixed(1)}px,${((.4 - cam[2]) * 160).toFixed(1)}px,0) scale(1.15)`;
    const k = p < FROM ? -1 : p < COLOR - .03 ? Math.min(4, Math.floor((p - FROM) / STEP)) : 5; if (k !== s.stop) { s.stop = k; setStop(k); }
    show(q(".vx-pk"), wind(p, FROM - .01, FROM + .035) * (1 - wind(p, COLOR - .05, COLOR - .01))); show(q(".vx-pk0"), 1 - wind(p, FROM - .04, FROM), -30 * wind(p, FROM - .05, FROM)); show(q(".vx-colors"), wind(p, COLOR - .02, COLOR + .04), 34 * (1 - wind(p, COLOR - .02, COLOR + .05)));
    // Thirty-six colors, tied to the scroll. A tap holds one until you scroll on.
    const n = list.length; if (p > .3) dyeOnce(); if (!n) return;
    if (s.picked && Math.abs(p - s.picked.p) > .012) s.picked = null;
    const run = clamp((p - COLOR - .04) / (.96 - COLOR)), want = s.picked ? s.picked.i + (s.picked.i < 24 ? n : 0) : 24 + Math.round(run * (n - 1)); // always comes to rest on one whole color
    s.dial = s.dial < 0 ? want : s.dial + (want - s.dial) * .12; if (Math.abs(want - s.dial) < .002) s.dial = want;
    const i = Math.floor(s.dial + 1e-6), f = s.dial - i, A = list[i % n], B = list[(i + 1) % n];
    if (s.dye) { if (p > COLOR - .06) s.dye.paint(rgb(A.hex), rgb(B.hex), clamp((f - .25) / .5)); canvas.current!.classList.toggle("on", p > COLOR); }
    const c = Math.round(s.dial) % n; if (c !== s.idx) { s.idx = c; setAt(c); }
    strip.current?.style.setProperty("--pos", (n + s.dial % n).toFixed(3));
    return s.dial !== want;
  });
  useEffect(() => { wakeUp(root); if (still && list.length) { dyeOnce(true); } }, [list.length, still]);
  const pick = (i: number) => { setAt(i); if (still) return paintStill(i); m.current.picked = { i, p: m.current.p }; wakeUp(root); };
  const send = () => { if (!now) return; setShare("busy"); shareShade(now).then(() => setShare(""), () => setShare("err")); };
  const figure = (withDye: boolean) => (
    <div className="vx-figure">
      {near ? <img src="/film/set/real.webp" width={SET_W} height={SET_H} alt="Nurse wearing the Women's 9-Pocket Poplin Jogger Scrub Set, one hand in the lower pocket" /> : null}
      {withDye && <canvas ref={canvas} width={SET_W} height={SET_H} aria-hidden="true" />}
      <svg viewBox="0 0 508 1396" aria-hidden="true">{STOPS.map((x, i) => x.seams.map((d) => <path key={d} d={d} className={still || i === stop ? "on" : ""} />))}</svg>
      {!still && STOPS.map((x, i) => x.pins.map(([px, py]) => <button key={px + "-" + py} type="button" tabIndex={-1} className={`vx-pin ${i === stop ? "on" : ""} ${stop > 4 ? "off" : ""}`} style={{ left: `${px / 5.08}%`, top: `${py / 13.96}%` }} onClick={() => goTo(root.current, mid(i))} aria-label={x.what}><i /></button>))}
    </div>
  );
  const cur = STOPS[clamp(stop, 0, 4)];
  const colors = (
    <div className="vx-copy vx-colors">
      <h2 className="vx-h2">It photographs in red. It comes in 36.</h2>
      <p className="vx-shade-name" aria-live={still ? "polite" : "off"}>{now?.v || "Purple"}</p>
      <div className="vx-dial-slot">{list.length > 0 && <Shades list={list} at={at} pick={pick} strip={still ? undefined : strip} />}</div>
      <div className="vx-row flex items-center gap-3 mt-4">
        <Link href={SET_LINK} className={cta} data-testid="button-shop-color">Shop the set · {money(cost)} <ArrowRight size={17} /></Link>
        <button type="button" onClick={send} disabled={!now || share === "busy"} className={quiet} data-testid="button-share-color"><Share2 size={16} />{share === "busy" ? "Making it" : <span>Share<span className="max-[899px]:sr-only"> my color</span></span>}</button>
      </div>
      <p className="vx-note">{share === "err" ? "That didn't save. Try once more." : "Color is a digital preview on one photo; fabric may differ slightly. 2X and up cost more."}</p>
    </div>
  );
  if (still) return (
    <section ref={root} className="vx-still" data-testid="section-shift">
      <div className="vx-pair">{figure(false)}<div><h2 className="vx-h2">Nine pockets. Every one earns its keep.</h2><ol className="vx-list">{STOPS.map((x) => <li key={x.what}><b>{x.what}</b><span>{x.note}</span></li>)}</ol></div></div>
      <div className="vx-pair">{figure(true)}{colors}</div>
    </section>
  );
  return (
    <section ref={root} className="vx-set" data-testid="section-shift">
      <div className="vx-stage">
        <div className="vx-bokeh" aria-hidden="true" />
        {figure(true)}
        <div className="vx-scrim" />
        <div className="vx-copy vx-pk0"><h2 className="vx-h1 vx-h1-b">Nine pockets. Every one earns its keep.</h2></div>
        <div className="vx-copy vx-pk">
          <p className="vx-count" aria-hidden="true"><b key={cur.sum}>{cur.sum}</b><span>of nine</span></p>
          <div key={cur.what} className="vx-swap"><h3 className="vx-h2">{cur.what}</h3><p className="vx-lead">{cur.note}</p></div>
          <div className="vx-ticks" role="group" aria-label="Pockets">{STOPS.map((x, i) => <button key={x.what} type="button" onClick={() => goTo(root.current, mid(i))} aria-label={x.what} aria-pressed={i === stop} className={i <= stop ? "on" : ""} style={{ flexGrow: x.n }}><i /></button>)}</div>
        </div>
        {colors}
      </div>
    </section>
  );
}

// ---------------- Clock out: front, sleeve, back, in real photographs ----------------
const HOODIES = [{ id: "900012", tone: "Cream", sleeve: "Linked VL marks, all the way down." }, { id: "900010", tone: "Black", sleeve: "A heartbeat that runs into the VL." }, { id: "900011", tone: "Navy", sleeve: "The VL, four times over." }];
const FACES = ["front", "sleeve", "back"] as const, REST = [.1, .49, .9];
function OffDuty({ still, items }: { still: boolean; items: Card[] }) {
  const have = HOODIES.filter((h) => items.some((p) => String(p.id) === h.id)), root = useRef<HTMLElement>(null), near = useNear(root), x0 = useRef<number | null>(null);
  const [id, setId] = useState(have[0]?.id), [face, setFace] = useState(0), was = useRef(0);
  const cur = have.find((h) => h.id === id) || have[0], card = items.find((p) => String(p.id) === cur?.id);
  useScene(root, still || !cur, (p, _w, el) => {
    // Each view holds, then gives way to the next. The camera only ever pushes in; the photograph itself is never bent.
    // It is a clean step: one photo leaves before the next arrives, so two prints are never on screen together.
    const from = [0, .3, .68]; el.querySelectorAll<HTMLElement>("[data-face]").forEach((n) => { n.style.transform = `scale(${(1.005 + clamp((p - from[Number(n.dataset.face)]) / .4) * .07).toFixed(4)})`; });
    el.querySelector<HTMLElement>(".vx-light")!.style.transform = `translate3d(${(-120 + p * 300).toFixed(1)}%,0,0) rotate(14deg)`;
    const f = p > .68 ? 2 : p > .3 ? 1 : 0; if (f !== was.current) { was.current = f; setFace(f); }
  });
  useEffect(() => { wakeUp(root); }, [near, id]);
  if (!cur || !card) return null;
  const turn = (i: number) => { const f = clamp(i, 0, 2); if (still) setFace(f); else goTo(root.current, REST[f]); };
  const line = face === 0 ? "The VL, front and center." : face === 1 ? cur.sleeve : "The back says what the chart can't.";
  return (
    <section ref={root} className={still ? "vx-off-still" : "vx-off"} data-testid="section-hoodie">
      <div className="vx-stage">
        <div className="vx-shots" onPointerDown={(e) => { x0.current = e.clientX; }} onPointerUp={(e) => { if (x0.current != null && Math.abs(e.clientX - x0.current) > 40) turn(face + (e.clientX < x0.current ? 1 : -1)); x0.current = null; }}>
          {near && have.map((h) => <div key={h.id} className={`vx-shot ${h.id === cur.id ? "on" : ""}`} aria-hidden={h.id !== cur.id}>{FACES.map((f, i) => <img key={f} data-face={i} src={`/film/hoodie/${h.id}-${f}.webp`} width={1200} height={1200} draggable={false} loading={h.id === cur.id ? "eager" : "lazy"} alt={h.id === cur.id ? `${showTitle(card.title)}, ${f === "sleeve" ? "sleeve print" : f}` : ""} className={i === face ? "on" : ""} />)}</div>)}
          <div className="vx-light" aria-hidden="true" />
        </div>
        <div className="vx-scrim" />
        <div className="vx-copy vx-hood">
          <h2 className="vx-h2">Clock out. Turn around.</h2>
          <p key={line} className="vx-lead vx-swap">{line}</p>
          <div className="flex flex-wrap gap-2 mt-4" role="group" aria-label="Choose a view">{FACES.map((f, i) => <button key={f} type="button" className="vx-chip" aria-pressed={face === i} onClick={() => turn(i)} data-testid={`button-view-${f}`}>{f[0].toUpperCase() + f.slice(1)}</button>)}</div>
          <div className="flex flex-wrap gap-2 mt-2" role="group" aria-label="Choose a hoodie">{have.map((h) => <button key={h.id} type="button" className="vx-chip vx-chip-q" aria-pressed={h.id === cur.id} onClick={() => setId(h.id)} data-testid={`button-hoodie-${h.id}`}>{h.tone}</button>)}</div>
          <div className="mt-4 leading-snug"><span className="font-semibold">{showTitle(card.title)}</span> <b className="text-[#F0D278] whitespace-nowrap ml-1">{money(card.price)}</b></div>
          <Link href={productPath(card)} className={`${cta} mt-3`} data-testid="button-shop-hoodie">Shop this hoodie <ArrowRight size={17} /></Link>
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
      <img src="/film/steps-1400.webp" srcSet="/film/steps-900.webp 900w, /film/steps-1400.webp 1400w" sizes="(min-aspect-ratio:1/1) 100vw, 115svh" width={1400} height={1400} loading="lazy" alt="Man sitting on city steps with coffee and snacks, wearing the navy Charting & Chilling hoodie" />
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
            <span className="vx-ticket-img"><img src={img(lead, 640)} srcSet={`${img(lead, 400)} 400w, ${img(lead, 640)} 640w`} sizes="(max-width:640px) 72vw, 300px" alt={`${showTitle(p.title)}, ${lead === p.image ? "front" : "back print"}`} loading="lazy" />{other && <img src={img(other, 200)} alt="" loading="lazy" className="vx-ticket-front" />}</span>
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
      <Plate at={.8} lazy />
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
