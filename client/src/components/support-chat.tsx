import { useEffect, useRef, useState } from "react";
import { useLocation, Link } from "wouter";
import { productPath, showTitle } from "@shared/seo";
import { MessageCircle, X, Send, Package, Ruler, Truck, RotateCcw, User, Loader2, Sparkles } from "lucide-react";
import { money, img } from "@/lib/store";

type P = { id: number; url?: string; title: string; price: number; image: string };
type M = { role: "user" | "assistant"; content: string; products?: P[]; order?: any; ask?: "handoff"; ticket?: string; orderForm?: boolean };
const KEY = "vx_chat_v2";
const HINT_KEY = "vx_chat_hint";
const GREETING: M = { role: "assistant", content: "Welcome to Veroluxus. Skip the scrolling: tell me what you're looking for (style, color, fabric, size or budget) and I'll find the best matches. I can also track an order, help with sizing, or connect you with our team." };
const FIND = "I'm looking for ";
const QUICK = [
  { icon: Sparkles, label: "Find it for me", msg: "", prefill: FIND },
  { icon: Package, label: "Track my order", msg: "Where is my order?" },
  { icon: Ruler, label: "Sizing help", msg: "How do your sizes fit?" },
  { icon: Truck, label: "Shipping times", msg: "How long does shipping take?" },
  { icon: RotateCcw, label: "Returns & exchanges", msg: "I need help with a return or exchange." },
  { icon: User, label: "Talk to a person", msg: "I'd like to talk to a person." },
];

async function post(body: any) {
  const r = await fetch("/api/support/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return r.json();
}

export function SupportChat() {
  const [loc] = useLocation();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<M[]>(() => { try { return JSON.parse(sessionStorage.getItem(KEY) || "") as M[]; } catch { return [GREETING]; } });
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const openChat = (prefill?: string) => {
    setOpen(true); setHint(false);
    try { localStorage.setItem(HINT_KEY, String(Date.now())); } catch {}
    if (prefill) setInput((v) => v || prefill);
    setTimeout(() => { const el = inputRef.current; if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 250);
  };
  // One gentle, dismissible hint per week so shoppers know they can just describe what they want.
  useEffect(() => {
    let seen = 0; try { seen = Number(localStorage.getItem(HINT_KEY) || 0); } catch {}
    if (Date.now() - seen < 7 * 864e5) return;
    if (loc === "/") return; // the homepage hero already offers this
    const show = setTimeout(() => setHint(true), 4500);
    return () => clearTimeout(show);
  }, [loc === "/"]);
  useEffect(() => {
    if (!hint) return;
    const hide = setTimeout(() => dismissHint(), 14000);
    return () => clearTimeout(hide);
  }, [hint]);
  const dismissHint = () => { setHint(false); try { localStorage.setItem(HINT_KEY, String(Date.now())); } catch {} };
  useEffect(() => {
    const h = (e: Event) => openChat((e as CustomEvent).detail?.prefill);
    window.addEventListener("vx:open-chat", h);
    return () => window.removeEventListener("vx:open-chat", h);
  }, []);
  useEffect(() => { sessionStorage.setItem(KEY, JSON.stringify(msgs.slice(-40))); end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs, open, busy]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", k);
    const mobile = window.matchMedia("(max-width: 639px)").matches;
    if (mobile) document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = ""; };
  }, [open]);
  if (/^\/(admin|staff)/.test(loc)) return null;
  // Sit above the sticky "Add to bag" bar on mobile product pages.
  const lift = loc.startsWith("/product/") ? "bottom-[96px] md:bottom-6" : "bottom-5 md:bottom-6";

  const history = (list: M[]) => list.filter((m) => m.content && m.content !== GREETING.content).map((m) => ({ role: m.role, content: m.content }));
  const apply = (r: any, base: M[]) => {
    const a: M = { role: "assistant", content: r.text || "", products: r.products, order: r.order && !r.order.needForm ? r.order : undefined, ask: r.ask, ticket: r.ticket, orderForm: !!r.order?.needForm };
    setMsgs([...base, a]);
  };
  const send = async (text: string) => {
    const t = text.trim(); if (!t || busy) return;
    const next = [...msgs, { role: "user" as const, content: t }];
    setMsgs(next); setInput(""); setBusy(true);
    try { apply(await post({ messages: history(next) }), next); }
    catch { setMsgs([...next, { role: "assistant", content: "I'm having trouble connecting. Please try again in a moment.", ask: "handoff" }]); }
    finally { setBusy(false); }
  };
  const submitForm = async (form: any, label: string) => {
    const next = [...msgs, { role: "user" as const, content: label }];
    setMsgs(next); setBusy(true);
    try { apply(await post({ messages: history(next), form }), next); } finally { setBusy(false); }
  };
  const fresh = msgs.length <= 1;

  return (
    <>
      {!open && hint && loc !== "/" && !loc.startsWith("/checkout") && (
        <div className={`fixed right-4 md:right-6 ${loc.startsWith("/product/") ? "bottom-[156px] md:bottom-[88px]" : "bottom-[76px] md:bottom-[88px]"} z-40 w-[min(272px,calc(100vw-32px))] rounded-2xl bg-[#2B1055]/95 backdrop-blur ring-1 ring-[#D4AF37]/35 shadow-[0_16px_40px_-12px_rgba(0,0,0,.7)] p-3.5 pr-9 chat-hint`} role="status" data-testid="chat-hint">
          <button onClick={dismissHint} className="absolute top-2 right-2 w-7 h-7 rounded-full grid place-items-center text-white/45 hover:text-white hover:bg-white/5" aria-label="Dismiss" data-testid="button-chat-hint-close"><X size={14} /></button>
          <button onClick={() => openChat(FIND)} className="text-left block" data-testid="button-chat-hint">
            <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[#F0D278]"><Sparkles size={14} />Skip the searching</div>
            <div className="text-[12.5px] text-white/70 leading-snug mt-1">Tell me what you need, like “navy stretch joggers, size M”, and I'll find your best matches.</div>
          </button>
        </div>
      )}
      {!open && (
        <button onClick={() => openChat()} aria-label="Chat with Veroluxus customer care"
          className={`fixed right-4 md:right-6 ${lift} z-40 h-12 w-12 md:h-14 md:w-auto md:pl-4 md:pr-5 rounded-full gold-bg shadow-[0_10px_30px_-8px_rgba(227,182,81,.55)] ring-1 ring-black/10 flex items-center justify-center gap-2 hover:brightness-110 active:scale-95 transition`}
          data-testid="button-chat-open">
          <MessageCircle size={21} strokeWidth={2.2} />
          <span className="hidden md:inline text-sm font-semibold">Need help?</span>
        </button>
      )}
      {open && (
        <div className="fixed z-[60] inset-0 sm:inset-auto sm:right-6 sm:bottom-6 sm:w-[390px] sm:h-[min(640px,calc(100vh-48px))] flex flex-col bg-[#2B1055] sm:rounded-2xl ring-1 ring-white/10 shadow-2xl overflow-hidden" role="dialog" aria-label="Customer care chat" data-testid="panel-chat">
          <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/10 bg-gradient-to-b from-[#2B1055] to-[#2B1055]">
            <div className="w-10 h-10 rounded-full gold-bg grid place-items-center font-display text-base font-bold">V</div>
            <div className="flex-1 min-w-0">
              <div className="font-display text-[15px] gold-text">Veroluxus Care</div>
              <div className="text-[11px] text-white/55 flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />Instant answers, any time</div>
            </div>
            <button onClick={() => setOpen(false)} className="w-9 h-9 rounded-full grid place-items-center text-white/70 hover:text-white hover:bg-white/5" aria-label="Close chat" data-testid="button-chat-close"><X size={18} /></button>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5 overscroll-contain">
            {msgs.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : ""}>
                {m.content && <div className={`max-w-[85%] text-[14px] leading-relaxed whitespace-pre-line px-3.5 py-2.5 rounded-2xl ${m.role === "user" ? "gold-bg rounded-br-md" : "bg-white/[0.06] text-white/90 rounded-bl-md"}`}>{m.content}</div>}
                {m.products && m.products.length > 0 && (
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {m.products.slice(0, 4).map((p) => (
                      <Link key={p.id} href={p.url ? new URL(p.url).pathname : productPath(p)} onClick={() => window.matchMedia("(max-width: 639px)").matches && setOpen(false)} className="rounded-xl overflow-hidden ring-1 ring-white/10 hover:ring-[#D4AF37] transition bg-white/[0.03]">
                        <div className="aspect-[4/5] product-img"><img src={img(p.image, 300)} alt="" className="w-full h-full object-contain p-1.5" /></div>
                        <div className="p-2"><div className="text-[11.5px] leading-snug line-clamp-2 text-white/85">{showTitle(p.title)}</div><div className="text-[12px] font-semibold text-[#D4AF37] mt-1">{money(p.price)}</div></div>
                      </Link>
                    ))}
                  </div>
                )}
                {m.order && (
                  <div className="mt-2 rounded-xl ring-1 ring-[#D4AF37]/30 bg-[#D4AF37]/[0.06] p-3 text-[13px] space-y-1">
                    <div className="flex justify-between"><b>{m.order.number}</b><span className="text-[#F0D278] capitalize">{m.order.status}</span></div>
                    {m.order.items?.map((x: string, j: number) => <div key={j} className="text-white/70 text-[12px]">{x}</div>)}
                    {m.order.tracking && <div className="text-white/80 text-[12px] pt-1">Tracking: <b>{m.order.carrier} {m.order.tracking}</b></div>}
                  </div>
                )}
                {m.orderForm && i === msgs.length - 1 && <OrderForm onSubmit={(n, e) => submitForm({ number: n, email: e }, `Order ${n.toUpperCase()}`)} busy={busy} />}
                {m.ask === "handoff" && i === msgs.length - 1 && <HandoffForm onSubmit={(h) => submitForm({ handoff: h }, "Sent my details to the team")} busy={busy} />}
              </div>
            ))}
            {fresh && (
              <div className="flex flex-wrap gap-2 pt-1">
                {QUICK.map((q) => <button key={q.label} onClick={() => (q as any).prefill ? openChat((q as any).prefill) : send(q.msg)} className={`inline-flex items-center gap-1.5 text-[12.5px] px-3 py-2 rounded-full ring-1 transition ${(q as any).prefill ? "ring-[#D4AF37]/60 text-[#F0D278] bg-[#D4AF37]/[0.08]" : "ring-white/15 hover:ring-[#D4AF37] hover:text-[#F0D278]"}`} data-testid={`button-chat-quick-${q.label}`}><q.icon size={14} />{q.label}</button>)}
              </div>
            )}
            {busy && <div className="flex items-center gap-2 text-white/50 text-[13px]"><Loader2 size={14} className="animate-spin" />Typing…</div>}
            <div ref={end} />
          </div>

          <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="p-3 border-t border-white/10 flex items-end gap-2 bg-[#2B1055]" style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}>
            <textarea ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }}
              rows={1} maxLength={1500} placeholder="Describe what you need, or ask anything…" className="flex-1 resize-none max-h-28 bg-white/[0.06] rounded-xl px-3.5 py-2.5 text-[16px] sm:text-[14px] outline-none ring-1 ring-transparent focus:ring-[#D4AF37]/60 placeholder:text-white/35" data-testid="input-chat" />
            <button type="submit" disabled={!input.trim() || busy} className="h-11 w-11 shrink-0 rounded-xl gold-bg grid place-items-center disabled:opacity-40" aria-label="Send" data-testid="button-chat-send"><Send size={17} /></button>
          </form>
        </div>
      )}
    </>
  );
}

const field = "w-full bg-white/[0.06] rounded-lg px-3 py-2.5 text-[16px] sm:text-[13.5px] outline-none ring-1 ring-white/10 focus:ring-[#D4AF37]/60 placeholder:text-white/35";
function OrderForm({ onSubmit, busy }: { onSubmit: (n: string, e: string) => void; busy: boolean }) {
  const [n, setN] = useState(""); const [e, setE] = useState("");
  return (
    <form onSubmit={(ev) => { ev.preventDefault(); if (n && e) onSubmit(n.trim(), e.trim()); }} className="mt-2 rounded-xl ring-1 ring-white/10 p-3 space-y-2 bg-white/[0.02]" data-testid="form-chat-order">
      <input value={n} onChange={(x) => setN(x.target.value)} placeholder="Order number (VX…)" className={field} autoCapitalize="characters" required />
      <input value={e} onChange={(x) => setE(x.target.value)} placeholder="Checkout email" type="email" className={field} required />
      <button disabled={busy} className="w-full h-10 rounded-lg gold-bg text-sm font-semibold disabled:opacity-50">Find my order</button>
    </form>
  );
}
function HandoffForm({ onSubmit, busy }: { onSubmit: (h: any) => void; busy: boolean }) {
  const [h, setH] = useState({ name: "", email: "", order: "", message: "" });
  const set = (k: string) => (x: any) => setH({ ...h, [k]: x.target.value });
  return (
    <form onSubmit={(ev) => { ev.preventDefault(); if (h.email && h.message) onSubmit({ ...h, topic: "Customer request" }); }} className="mt-2 rounded-xl ring-1 ring-white/10 p-3 space-y-2 bg-white/[0.02]" data-testid="form-chat-handoff">
      <div className="grid grid-cols-2 gap-2"><input value={h.name} onChange={set("name")} placeholder="Name" className={field} /><input value={h.order} onChange={set("order")} placeholder="Order # (optional)" className={field} /></div>
      <input value={h.email} onChange={set("email")} placeholder="Email for our reply" type="email" className={field} required />
      <textarea value={h.message} onChange={set("message")} placeholder="How can we help?" rows={3} className={`${field} resize-none`} required />
      <button disabled={busy} className="w-full h-10 rounded-lg gold-bg text-sm font-semibold disabled:opacity-50">Send to our team</button>
    </form>
  );
}
