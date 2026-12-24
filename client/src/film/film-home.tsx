import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowRight, Share2, Sparkles, MoveHorizontal } from "lucide-react";
import { money, img, type Card } from "@/lib/store";
import { ProductCard, ProductSkeletons, TrustBar } from "@/components/brand";
import { Reviews, type Review } from "@/components/reviews";
import { useMeta } from "@/lib/meta";
import { HOME_META, productPath, shopHref } from "@shared/seo";
import { VL_L, VL_V } from "./vl";
import { dyer, rgb, SET_H, SET_W } from "./dye";
import "./film.css";

type HomeData = { reviews?: Review[]; offDuty?: Card[]; trending: Card[]; fresh: Card[]; total: number; categories: { name: string; count: number; from: number; image: string }[] };
const SET = 9879602725146, SET_LINK = `/product/${SET}`;
type Shade = { v: string; hex: string; addPrice?: number };
const HOODIES = [{ id: "900012", tone: "Cream", prints: "Linked VL marks down both sleeves" }, { id: "900010", tone: "Black", prints: "“Never Off Duty” on one sleeve, a heartbeat that runs into the VL on the other" }, { id: "900011", tone: "Navy", prints: "The VL, four times, down each sleeve" }];
const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const SLEEVE = 1.2;
let gl3d: boolean | undefined;
/** Checked once, quietly, before any 3D is downloaded. */
const has3d = () => (gl3d ??= (() => { try { const c = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true }); c?.getExtension("WEBGL_lose_context")?.loseContext(); return !!c; } catch { return false; } })());
/** Slow in, slow out, like a crown being wound. */
const wind = (p: number, a: number, b: number) => { const t = clamp((p - a) / (b - a)); return t * t * t * (t * (6 * t - 15) + 10); };
const cta = "gold-bg font-semibold rounded-full px-7 h-12 inline-flex items-center justify-center gap-2 transition hover:brightness-110";
const quiet = "rounded-full px-6 h-12 inline-flex items-center justify-center gap-2 ring-1 ring-[#D4AF37]/50 bg-[#1E0A3E]/60 text-[#F5F0E6] hover:ring-[#F0D278] transition";

function Mark({ className = "", outline }: { className?: string; outline?: boolean }) {
  return (
    <svg viewBox="-1 -1 163.4 112" className={className} aria-hidden="true">
      <defs><linearGradient id={outline ? "vlo" : "vlf"} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#F0D278" /><stop offset=".5" stopColor="#D4AF37" /><stop offset="1" stopColor="#F0D278" /></linearGradient></defs>
      {[VL_V, VL_L].map((d) => <path key={d.length} d={d} pathLength={1} fill={`url(#${outline ? "vlo" : "vlf"})`} />)}
    </svg>
  );
}
/** Gold stitching over the pockets you can see in the photo. */
const POCKETS: { d: string; at: number }[] = [
  { d: "M288 352H384V424L336 440L288 424Z", at: 0 },
  { d: "M152 556L254 566V706L142 700Z", at: 1 }, { d: "M318 578H424L442 700L330 722Z", at: 1 },
  { d: "M138 764L142 868", at: 2 }, { d: "M440 748L434 868", at: 2 },
  { d: "M128 906H146L142 1012L118 1008Z", at: 3 }, { d: "M400 900L424 896L418 1000L398 1004Z", at: 3 },
];
const LIST = [["1", "chest pocket", "Pen, badge, the good scissors"], ["2", "lower pockets", "Where your hands go at 3 a.m."], ["2", "side pockets", "Phone. Finally, a real one"], ["2", "cargo pockets", "Tape, flushes, a granola bar"], ["2", "back pockets", "Behind her, so not in this photo"]];

function SetFigure({ canvasRef, stitched, eager }: { canvasRef?: React.Ref<HTMLCanvasElement>; stitched?: boolean; eager?: boolean }) {
  return (
    <div className={`vx-figure ${stitched ? "is-stitched" : ""}`}>
      <img src="/film/set-purple.webp" width={SET_W} height={SET_H} alt="Nurse wearing the Women's 9-Pocket Poplin Jogger Scrub Set, one hand in the lower pocket" {...(eager ? { fetchpriority: "high" } as any : { loading: "lazy" })} />
      <canvas ref={canvasRef} width={SET_W} height={SET_H} aria-hidden="true" />
      <svg viewBox={`0 0 ${SET_W} ${SET_H}`} aria-hidden="true">{POCKETS.map((p) => <g key={p.d} data-at={p.at}><path d={p.d} /></g>)}</svg>
    </div>
  );
}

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
      <div className="vx-strip" ref={strip}>{list.map((c, i) => <button key={c.v} type="button" onClick={() => pick(i)} aria-pressed={i === at} aria-label={c.v} title={c.v} className="vx-shade"><i style={{ background: c.hex }} /></button>)}</div>
    </div>
  );
}

// ---------------- Act one: the shift ----------------
function Shift({ still, price }: { still: boolean; price: number }) {
  const root = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), mark = useRef<HTMLCanvasElement>(null), strip = useRef<HTMLDivElement>(null), stillCanvas = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(false), [at, setAt] = useState(24), [share, setShare] = useState<"" | "busy" | "err">("");
  const picked = useRef<{ i: number; p: number } | null>(null), progress = useRef(0), colors = useRef<Shade[]>([]);
  useEffect(() => { const go = () => setNear(true); const t = window.setTimeout(go, 2500); addEventListener("scroll", go, { once: true, passive: true }); return () => { clearTimeout(t); removeEventListener("scroll", go); }; }, []);
  const { data } = useQuery<any>({ queryKey: ["/api/products", String(SET)], enabled: near });
  const list: Shade[] = data?.choices?.find((c: any) => c.name === "Color")?.values || [];
  colors.current = list;
  const now = list[Math.min(at, list.length - 1)], cost = (data?.price ?? price) + (now?.addPrice || 0);

  // Still version: tapping a color dyes the second photo, with no motion.
  useEffect(() => { if (!still || !list.length || !stillCanvas.current) return; let on = true; const el = stillCanvas.current as any; (el._dye ||= dyer(el, true)).then((d: any) => { if (on) { d.paint(rgb(list[at].hex)); el.classList.add("on"); } }).catch(() => {}); return () => { on = false; }; }, [still, list.length, at]);

  useEffect(() => {
    const el = root.current; if (!el || still) return;
    let raf = 0, dead = false, p = -1, seen = true, idx = 24, dial = -1, dye: Awaited<ReturnType<typeof dyer>> | null = null, asked = false, vl: any = null, tilt = { x: 0, y: 0 }, aim = { x: 0, y: 0 };
    const q = (s: string) => el.querySelector<HTMLElement>(s)!, fig = q(".vx-actor"), back = q(".vx-mark"), hero = q(".vx-hero"), pock = q(".vx-pockets"), shade = q(".vx-colors"), clock = q(".vx-clock b"), rows = [...pock.querySelectorAll<HTMLElement>("li")], seams = [...el.querySelectorAll<HTMLElement>(".vx-actor g")], glow = q(".vx-glow"), scrim = q(".vx-scrim");
    const show = (n: HTMLElement, o: number, y = 0) => { n.style.opacity = o.toFixed(3); n.style.transform = `translate3d(0,${y.toFixed(1)}px,0)`; n.style.visibility = o < .02 ? "hidden" : "visible"; };
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && !raf) raf = requestAnimationFrame(frame); }); io.observe(el);
    const move = (e: PointerEvent) => { if (e.pointerType === "mouse") aim = { x: e.clientX / innerWidth - .5, y: e.clientY / innerHeight - .5 }; };
    addEventListener("pointermove", move, { passive: true });
    let lastT = -1, odd = false;
    function frame(t: number) {
      raf = 0; if (dead || !seen) return;
      const r = el!.getBoundingClientRect(), goal = clamp(-r.top / Math.max(1, r.height - innerHeight));
      p = p < 0 ? goal : p + (goal - p) * .14; if (Math.abs(goal - p) < .00005) p = goal; progress.current = p;
      tilt.x += (aim.x - tilt.x) * .04; tilt.y += (aim.y - tilt.y) * .04;
      const wide = innerWidth >= 900, a = wind(p, .05, .2), b = wind(p, .47, .58), out = wind(p, .955, 1);
      // Camera: full figure, in to the pockets, back out for color.
      const z = 1 + a * (wide ? .34 : .36) - b * (wide ? .36 : .44), dx = (wide ? 0 : a * 13 - b * 13), dy = a * (wide ? 3 : 5) - b * (wide ? 2 : 10);
      fig.style.transform = `translate3d(${(dx + tilt.x * 1.6).toFixed(3)}%,${dy.toFixed(3)}%,0) scale(${z.toFixed(4)})`;
      const m = 1 - a * .78 + b * .62; back.style.opacity = m.toFixed(3); back.style.transform = `translate3d(${(-tilt.x * 2.4).toFixed(2)}%,${(-a * 5 + b * 3).toFixed(2)}%,0) scale(${(1 + a * .22 - b * .16).toFixed(4)})`;
      glow.style.opacity = (.75 + b * .25).toFixed(3);
      show(hero, 1 - wind(p, .035, .12), -46 * wind(p, .02, .13)); scrim.style.opacity = (1 - wind(p, .08, .18) + (wide ? 0 : wind(p, .16, .24) * .96)).toFixed(3);
      show(pock, wind(p, .16, .22) * (1 - wind(p, .45, .5)), 34 * (1 - wind(p, .15, .24)) - 30 * wind(p, .44, .51)); show(shade, wind(p, .52, .6), 34 * (1 - wind(p, .51, .61)));
      hero.inert = p > .1; pock.inert = p < .16 || p > .49; shade.inert = p < .55;
      rows.forEach((n, i) => { n.style.setProperty("--k", wind(p, .19 + i * .046, .235 + i * .046).toFixed(3)); });
      seams.forEach((g) => { const i = Number(g.dataset.at); g.style.setProperty("--k", (wind(p, .19 + i * .046, .25 + i * .046)).toFixed(3)); g.style.opacity = (1 - wind(p, .45, .5)).toFixed(2); });
      const mins = Math.round((420 + 720 * p) / 5) * 5; if (mins !== lastT) { lastT = mins; const h = Math.floor(mins / 60); clock.textContent = `${((h + 11) % 12) + 1}:${String(mins % 60).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; }
      // Thirty-six colors, tied to the scroll. A tap holds one until you scroll on.
      const n = colors.current.length;
      if (n && !asked && p > .02) { asked = true; dyer(canvas.current!).then((d) => { if (!dead) { dye = d; } }).catch(() => {}); }
      if (n) {
        if (picked.current && Math.abs(p - picked.current.p) > .012) picked.current = null;
        const run = clamp((p - .6) / .35), order = (24 + run * (n - 1)), want = picked.current ? picked.current.i + (picked.current.i < 24 ? n : 0) : order;
        dial = dial < 0 || !picked.current ? want : dial + (want - dial) * .12; if (Math.abs(want - dial) < .002) dial = want;
        const i = Math.floor(dial + 1e-6), f = dial - i, A = colors.current[i % n], B = colors.current[(i + 1) % n];
        if (dye) { dye.paint(rgb(A.hex), rgb(B.hex), clamp((f - .25) / .5)); if (!canvas.current!.classList.contains("on")) canvas.current!.classList.add("on"); }
        const near = Math.round(dial) % n; if (near !== idx) { idx = near; setAt(near); }
        if (strip.current) { const pos = dial % n; strip.current.style.setProperty("--pos", pos.toFixed(3)); }
      }
      const moving = Math.abs(goal - p) > .00005; odd = !odd; // at rest the metal only drifts, so half the frames are plenty
      if (vl && (moving || odd) && !vl.draw({ turn: tilt.x * .5 + a * .85 - b * .85 - out * .3, tilt: tilt.y * .18, lift: 0 }, t, moving)) { vl.dispose(); vl = null; gl3d = false; back.classList.remove("is-3d"); }
      const busy = vl || moving || picked.current || Math.abs(aim.x - tilt.x) > .001;
      if (busy) raf = requestAnimationFrame(frame);
    }
    const wake = () => { if (!raf && seen) raf = requestAnimationFrame(frame); }; addEventListener("scroll", wake, { passive: true }); addEventListener("resize", wake); el.addEventListener("vx:wake", wake); wake();
    // Three.js arrives last, once the page is idle, and never on slow connections or small-memory phones.
    const nav = navigator as any, lite = nav.connection?.saveData || /2g/.test(nav.connection?.effectiveType || "") || (nav.deviceMemory && nav.deviceMemory < 3) || (nav.hardwareConcurrency && nav.hardwareConcurrency < 4);
    const start = () => { if (dead || lite || !has3d()) return; import("./scenes").then(({ markScene }) => { if (dead || !mark.current) return; vl = markScene(mark.current); requestAnimationFrame(() => { back.classList.add("is-3d"); wake(); }); }).catch(() => {}); };
    const idle = () => ("requestIdleCallback" in window ? requestIdleCallback(start, { timeout: 2500 }) : setTimeout(start, 900)); if (document.readyState === "complete") idle(); else addEventListener("load", idle, { once: true });
    return () => { dead = true; cancelAnimationFrame(raf); io.disconnect(); removeEventListener("pointermove", move); removeEventListener("scroll", wake); removeEventListener("resize", wake); removeEventListener("load", idle); vl?.dispose(); };
  }, [still]);
  useEffect(() => { root.current?.dispatchEvent(new Event("vx:wake")); }, [list.length]);
  const pick = (i: number) => { setAt(i); picked.current = { i, p: progress.current }; root.current?.dispatchEvent(new Event("vx:wake")); };
  const send = () => { if (!now) return; setShare("busy"); shareShade(now).then(() => setShare(""), () => setShare("err")); };

  const heroCopy = (
    <div className="vx-hero">
      <h1 className="vx-h1">Dressed for the long shift.</h1>
      <p className="vx-lead">Women's 9-Pocket Jogger Set. 36 colors, XXS to 14X. <b data-testid="text-hero-price">{money(price)}</b></p>
      <div className="flex flex-wrap gap-3 mt-5">
        <Link href="/shop" className={cta} data-testid="button-shop-now">Shop all scrubs <ArrowRight size={17} /></Link>
        <Link href={SET_LINK} className={quiet} data-testid="button-shop-set">Shop this set</Link>
      </div>
      <button onClick={() => window.dispatchEvent(new CustomEvent("vx:open-chat", { detail: { prefill: "I'm looking for " } }))} className="mt-3 min-h-[44px] inline-flex items-center gap-2 text-[14px] text-[#F5F0E6]/85 hover:text-[#F0D278] transition text-left" data-testid="button-hero-assistant"><Sparkles size={15} className="text-[#F0D278] shrink-0" />Tell us what you need</button>
    </div>
  );
  const pocketCopy = (
    <div className="vx-pockets">
      <h2 className="vx-h2">Nine pockets. Every one earns its keep.</h2>
      <ol>{LIST.map(([n, a, b]) => <li key={a}><b>{n}</b><span>{a}<small>{b}</small></span></li>)}</ol>
    </div>
  );
  const colorCopy = (
    <div className="vx-colors">
      <h2 className="vx-h2">Thirty-six ways to walk in.</h2>
      <p className="vx-shade-name" aria-live={still ? "polite" : "off"}>{now?.v || "Purple"}</p>
      <div className="vx-dial-slot">{list.length > 0 && <Shades list={list} at={at} pick={pick} strip={still ? undefined : strip} />}</div>
      <div className="flex flex-wrap items-center gap-3 mt-4">
        <Link href={SET_LINK} className={cta} data-testid="button-shop-color">Shop the set · {money(cost)} <ArrowRight size={17} /></Link>
        <button type="button" onClick={send} disabled={!now || share === "busy"} className={quiet} data-testid="button-share-color"><Share2 size={16} />{share === "busy" ? "Making it" : "Share my color"}</button>
      </div>
      <p className="vx-note">{share === "err" ? "That didn't save. Try once more." : "Color previewed on one photo; fabric may differ slightly. 2X and up cost more."}</p>
    </div>
  );
  if (still) return (
    <section className="vx-still">
      <div className="vx-stage"><div className="vx-glow" /><div className="vx-mark"><Mark /></div><div className="vx-actor"><SetFigure eager /></div><div className="vx-scrim" />{heroCopy}</div>
      <div className="vx-pair"><div className="vx-crop"><SetFigure stitched /></div>{pocketCopy}</div>
      <div className="vx-pair"><SetFigure canvasRef={stillCanvas} />{colorCopy}</div>
    </section>
  );
  return (
    <section ref={root} className="vx-shift" data-testid="section-shift">
      <div className="vx-stage">
        <div className="vx-glow" />
        <div className="vx-mark"><Mark /><canvas ref={mark} aria-hidden="true" /></div>
        <div className="vx-actor"><SetFigure canvasRef={canvas} eager /></div>
        <div className="vx-scrim" />
        <div className="vx-clock" aria-hidden="true"><b>7:00 AM</b></div>
        {heroCopy}{pocketCopy}{colorCopy}
      </div>
    </section>
  );
}

// ---------------- Act two: clock out ----------------
function OffDuty({ still, items }: { still: boolean; items: Card[] }) {
  const have = HOODIES.filter((h) => items.some((p) => String(p.id) === h.id));
  const root = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), api = useRef<any>(null), angle = useRef({ drag: 0, now: 0, goal: 0, v: 0, held: false, p: 0 });
  const [id, setId] = useState(have[0]?.id), [face, setFace] = useState<"front" | "sleeve" | "back">("front"), [flat, setFlat] = useState(true);
  const cur = have.find((h) => h.id === id) || have[0], card = items.find((p) => String(p.id) === cur?.id);
  const ids = useRef(id); ids.current = cur?.id;
  useEffect(() => { if (api.current && cur) api.current.show(cur.id).then(() => root.current?.dispatchEvent(new Event("vx:wake"))).catch(() => {}); }, [cur?.id]);
  useEffect(() => {
    const el = root.current; if (!el || !cur) return;
    let raf = 0, dead = false, seen = false, asked = false, was = "", stage = el.querySelector<HTMLElement>(".vx-turn")!, card3d = el.querySelector<HTMLElement>(".vx-flip")!, copy = el.querySelector<HTMLElement>(".vx-hood-copy")!, sweep = el.querySelector<HTMLElement>(".vx-sweep")!;
    const s = angle.current;
    const begin = () => { if (asked) return; asked = true; if (still || (navigator as any).connection?.saveData || !has3d()) return; import("./scenes").then(async ({ hoodieScene }) => { if (dead || !canvas.current) return; const h = hoodieScene(canvas.current); try { await h.show(ids.current!); } catch { h.dispose(); return; } if (dead) return h.dispose(); api.current = h; setFlat(false); wake(); have.forEach((x) => h.preload(x.id)); }).catch(() => {}); };
    const far = new IntersectionObserver(([e]) => { if (e.isIntersecting) { begin(); far.disconnect(); } }, { rootMargin: "900px 0px" }); far.observe(el);
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }); io.observe(el);
    function frame() {
      raf = 0; if (dead || !seen) return;
      const r = el!.getBoundingClientRect(), p = still ? 0 : clamp(-r.top / Math.max(1, r.height - innerHeight)); s.p = p;
      if (!s.held) { s.drag += s.v; s.v *= .94; if (Math.abs(s.v) < .0004) s.v = 0; }
      // Rests on the front, slows at the sleeve, arrives on the back and holds.
      s.goal = wind(p, .06, .34) * SLEEVE + wind(p, .5, .8) * (Math.PI - SLEEVE) - .1 + s.drag;
      s.now += (s.goal - s.now) * (s.held ? .35 : .09); const live = Math.abs(s.goal - s.now) > .0006 || s.v !== 0 || s.held;
      const see = s.now - .3 * Math.sin(2 * s.now); // lingers on the views worth seeing, passes edge-on quickly
      if (api.current && !api.current.draw(-see, .03 + Math.sin(see) * .02)) { api.current.dispose(); api.current = null; gl3d = false; setFlat(true); }
      if (!api.current) card3d.style.transform = `rotateY(${(-see * 180 / Math.PI).toFixed(2)}deg)`;
      const c = Math.cos(s.now), f = c > .72 ? "front" : c < -.35 ? "back" : "sleeve"; if (f !== was) { was = f; setFace(f as any); }
      if (!still) { sweep.style.transform = `translate3d(${(-60 + p * 120).toFixed(2)}%,0,0)`; copy.style.setProperty("--in", wind(p, 0, .06).toFixed(3)); }
      if (live) raf = requestAnimationFrame(frame);
    }
    function wake() { if (!raf && seen && !dead) raf = requestAnimationFrame(frame); }
    let x0 = 0;
    const down = (e: PointerEvent) => { s.held = true; x0 = e.clientX; s.v = 0; stage.setPointerCapture(e.pointerId); wake(); }, drag = (e: PointerEvent) => { if (!s.held) return; const d = -(e.clientX - x0) / Math.min(420, stage.clientWidth) * 2.6; x0 = e.clientX; s.drag += d; s.v = clamp(d, -.06, .06); wake(); }, up = () => { s.held = false; wake(); };
    stage.addEventListener("pointerdown", down); stage.addEventListener("pointermove", drag); stage.addEventListener("pointerup", up); stage.addEventListener("pointercancel", up);
    addEventListener("scroll", wake, { passive: true }); addEventListener("resize", wake); el.addEventListener("vx:wake", wake);
    return () => { dead = true; cancelAnimationFrame(raf); far.disconnect(); io.disconnect(); removeEventListener("scroll", wake); removeEventListener("resize", wake); stage.removeEventListener("pointerdown", down); stage.removeEventListener("pointermove", drag); stage.removeEventListener("pointerup", up); stage.removeEventListener("pointercancel", up); api.current?.dispose(); api.current = null; };
  }, [still, have.length]);
  if (!cur || !card) return null;
  const turnTo = (f: number) => { const s = angle.current, base = s.goal - s.drag, T = Math.PI * 2; let d = f - base; d += Math.round((s.goal - (base + d)) / T) * T; s.drag = d; s.v = 0; root.current?.dispatchEvent(new Event("vx:wake")); };
  return (
    <section ref={root} className={`vx-off ${still ? "vx-off-still" : ""}`} data-testid="section-hoodie">
      <div className="vx-stage">
        <div className="vx-sweep" />
        <div className={`vx-turn ${face === "sleeve" ? "is-side" : ""}`} aria-label={`${card.title}, shown from the ${face}. Drag to turn it.`} role="img">
          <div className="vx-flip" style={{ opacity: flat ? 1 : 0 } as CSSProperties}><img src={`/film/${cur.id}-front.webp`} alt="" width={1024} height={1024} loading="lazy" draggable={false} /><img src={`/film/${cur.id}-back.webp`} alt="" width={1024} height={1024} loading="lazy" draggable={false} /></div>
          <canvas ref={canvas} aria-hidden="true" style={{ opacity: flat ? 0 : 1 }} />
        </div>
        <img key={cur.id} src={`/film/${cur.id}-sleeve.webp`} width={400} height={400} alt={`Sleeve print close-up, ${card.title}`} loading="lazy" className={`vx-loupe ${face === "sleeve" ? "on" : ""}`} />
        <div className="vx-hood-copy">
          <h2 className="vx-h2 vx-h2-line">Clock out. Turn around.</h2>
          <p className="vx-lead vx-hood-line">{face === "front" ? "The VL, front and center." : face === "sleeve" ? cur.prints + "." : "The back says what the chart can't."}</p>
          <div className="flex gap-2 mt-4" role="group" aria-label="Turn the hoodie">{([["front", 0], ["sleeve", SLEEVE], ["back", Math.PI]] as const).map(([f, a]) => <button key={f} type="button" className="vx-chip" aria-pressed={face === f} onClick={() => turnTo(a)}>{f[0].toUpperCase() + f.slice(1)}</button>)}<span className="vx-drag"><MoveHorizontal size={16} />Drag</span></div>
          <div className="flex gap-2 mt-2" role="group" aria-label="Choose a hoodie">{have.map((h) => <button key={h.id} type="button" className="vx-chip" aria-pressed={h.id === cur.id} onClick={() => setId(h.id)}>{h.tone}</button>)}</div>
          <div className="mt-4 leading-snug"><span className="font-semibold">{card.title}</span> <b className="text-[#F0D278] whitespace-nowrap ml-1">{money(card.price)}</b></div>
          <Link href={productPath(card)} className={`${cta} mt-3`} data-testid="button-shop-hoodie">Shop this hoodie <ArrowRight size={17} /></Link>
        </div>
      </div>
    </section>
  );
}

/** Backs first: that's where the line is. The crewneck prints on the front, so it leads with that. */
function Twelve({ items }: { items: Card[] }) {
  return (
    <section className="vx-wrap pt-24" data-testid="section-off-duty">
      <div className="flex items-end justify-between gap-4 mb-7"><h2 className="vx-h2">Say it on your day off.</h2><Link href="/collections/off-duty" className="vx-all">All Off-Duty <ArrowRight size={15} /></Link></div>
      <div className="vx-rail no-scrollbar">{items.map((p) => {
        const lead = p.id === 900006 || !p.image2 ? p.image : p.image2, other = lead === p.image ? p.image2 : p.image;
        return (
          <Link key={p.id} href={productPath(p)} className="vx-ticket group" data-testid={`card-offduty-${p.id}`}>
            <span className="vx-ticket-img"><img src={img(lead, 640)} srcSet={`${img(lead, 400)} 400w, ${img(lead, 640)} 640w`} sizes="(max-width:640px) 72vw, 300px" alt={`${p.title}, ${lead === p.image ? "front" : "back print"}`} loading="lazy" />{other && <img src={img(other, 200)} alt="" loading="lazy" className="vx-ticket-front" />}</span>
            <span className="block mt-3 text-[15px] leading-snug">{p.title}</span><span className="block mt-1 font-semibold text-[#F0D278]">{money(p.price)}</span>
          </Link>
        );
      })}</div>
    </section>
  );
}

function Signature({ still }: { still: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current; if (!el || still) return; let raf = 0;
    const run = () => { raf = 0; const r = el.getBoundingClientRect(); if (r.top > innerHeight || r.bottom < 0) return; const p = clamp((innerHeight * .95 - r.top) / (innerHeight * .75)); el.style.setProperty("--line", wind(p, 0, .7).toFixed(3)); el.style.setProperty("--fill", wind(p, .55, 1).toFixed(3)); };
    const s = () => { if (!raf) raf = requestAnimationFrame(run); }; addEventListener("scroll", s, { passive: true }); run(); return () => { removeEventListener("scroll", s); cancelAnimationFrame(raf); };
  }, [still]);
  return (
    <section ref={ref} className="vx-sign">
      <div className="vx-pulse"><svg viewBox="0 0 600 120" preserveAspectRatio="none" aria-hidden="true"><path pathLength={1} d="M0 66H210L228 66L240 40L254 92L272 8L292 110L306 54L316 66H470L484 50L496 66H600" /></svg><Mark /></div>
      <h2 className="vx-h2">Work in style. Care with confidence.</h2>
      <Link href="/shop" className={`${cta} mt-7`} data-testid="button-shop-final">Find your next shift <ArrowRight size={17} /></Link>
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
      <Shift key={still ? "s" : "f"} still={still} price={price} />
      {data?.offDuty && <OffDuty key={still ? "so" : "fo"} still={still} items={data.offDuty} />}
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
      <Signature still={still} />
    </div>
  );
}
