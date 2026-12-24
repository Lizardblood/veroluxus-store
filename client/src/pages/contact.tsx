import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { Mail, MessageCircle, Package, CircleCheck } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useMeta } from "@/lib/meta";
import { CARE_EMAIL, STATIC_META } from "@shared/seo";

const field = "mt-1.5 w-full rounded-xl bg-white/5 ring-1 ring-white/10 px-4 text-sm text-white outline-none focus:ring-[#D4AF37]";
const errText = (e: any) => { const s = String(e?.message || ""); try { return JSON.parse(s.replace(/^\d+:\s*/, "")).message; } catch { return "That didn't go through. Please try again."; } };

export function Contact() {
  useMeta(STATIC_META["/contact"]);
  const [f, setF] = useState({ name: "", email: "", order: "", topic: "Sizing or product question", message: "", website: "" });
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const send = useMutation({ mutationFn: async () => (await apiRequest("POST", "/api/contact", f)).json() });
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-14">
      <h1 className="font-display text-2xl sm:text-3xl gold-text">Contact us</h1>
      <p className="text-white/70 mt-3 max-w-xl leading-relaxed">Questions about fit, an order or a return? Our team replies by email within 1 business day, Monday to Friday.</p>
      <div className="grid grid-cols-1 md:grid-cols-[1fr_1.5fr] gap-8 md:gap-12 mt-9">
        <div className="space-y-6 text-sm">
          <div className="flex gap-3"><Mail size={19} className="text-[#D4AF37] shrink-0 mt-0.5" /><div className="min-w-0"><div className="font-semibold">Email</div><a href={`mailto:${CARE_EMAIL}`} className="text-white/70 underline underline-offset-4 hover:text-white break-all" data-testid="link-contact-email">{CARE_EMAIL}</a></div></div>
          <div className="flex gap-3"><MessageCircle size={19} className="text-[#D4AF37] shrink-0 mt-0.5" /><div><div className="font-semibold">Chat</div><button onClick={() => window.dispatchEvent(new Event("vx:open-chat"))} className="text-white/70 underline underline-offset-4 hover:text-white">Ask about sizes, styles or your order</button></div></div>
          <div className="flex gap-3"><Package size={19} className="text-[#D4AF37] shrink-0 mt-0.5" /><div><div className="font-semibold">Orders and returns</div><p className="text-white/70"><Link href="/track" className="underline underline-offset-4 hover:text-white">Track an order</Link> or read the <Link href="/returns" className="underline underline-offset-4 hover:text-white">return policy</Link></p></div></div>
        </div>
        {send.isSuccess ? (
          <div className="rounded-2xl ring-1 ring-[#D4AF37]/30 bg-[#D4AF37]/[0.05] p-7" role="status" data-testid="contact-sent">
            <CircleCheck className="text-[#D4AF37]" size={30} /><h2 className="font-semibold text-lg mt-3">Your message is with our team</h2>
            <p className="text-white/70 text-sm mt-2">Reference {send.data.ticket}. We'll reply to {f.email} within 1 business day.</p>
          </div>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); send.mutate(); }} className="space-y-4 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block text-white/70">Name<input required value={f.name} onChange={set("name")} maxLength={80} autoComplete="name" className={`${field} h-12`} data-testid="input-contact-name" /></label>
              <label className="block text-white/70">Email<input required type="email" value={f.email} onChange={set("email")} autoComplete="email" className={`${field} h-12`} data-testid="input-contact-email" /></label>
              <label className="block text-white/70">Topic<select value={f.topic} onChange={set("topic")} className={`${field} h-12 [&>option]:bg-[#2B1055]`}>{["Sizing or product question", "Order or delivery", "Return or exchange", "Damaged or wrong item", "Something else"].map((t) => <option key={t}>{t}</option>)}</select></label>
              <label className="block text-white/70">Order number (optional)<input value={f.order} onChange={set("order")} maxLength={20} className={`${field} h-12`} /></label>
            </div>
            <label className="block text-white/70">Message<textarea required minLength={5} maxLength={4000} rows={6} value={f.message} onChange={set("message")} className={`${field} py-3`} data-testid="input-contact-message" /></label>
            <input value={f.website} onChange={set("website")} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
            {send.isError && <p className="text-red-300" role="alert">{errText(send.error)}</p>}
            <button disabled={send.isPending} className="gold-bg font-semibold rounded-full px-8 h-12 w-full sm:w-auto disabled:opacity-50" data-testid="button-contact-send">{send.isPending ? "Sending…" : "Send message"}</button>
          </form>
        )}
      </div>
    </div>
  );
}

export function EmailSignup() {
  const [email, setEmail] = useState(""), [website, setWebsite] = useState("");
  const m = useMutation({ mutationFn: () => apiRequest("POST", "/api/subscribe", { email, website }) });
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-12">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 md:items-center">
        <div><h2 className="font-display text-lg text-white">New colors and arrivals, by email</h2><p className="text-sm text-white/60 mt-1.5">Occasional emails from Veroluxus. Opt out anytime. <Link href="/privacy" className="underline underline-offset-4 hover:text-white">Privacy</Link></p></div>
        {m.isSuccess ? <p className="text-[#F0D278] md:text-right" role="status" data-testid="text-subscribed">You're on the list. Thank you.</p> : (
          <form onSubmit={(e) => { e.preventDefault(); m.mutate(); }} className="min-w-0">
            <div className="flex gap-2">
              <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" aria-label="Email address" autoComplete="email" className="flex-1 min-w-0 h-12 rounded-full bg-white/5 ring-1 ring-white/15 px-5 text-sm outline-none focus:ring-[#D4AF37]" data-testid="input-subscribe" />
              <button disabled={m.isPending} className="gold-bg font-semibold rounded-full px-6 h-12 text-sm shrink-0 disabled:opacity-50" data-testid="button-subscribe">Sign up</button>
            </div>
            <input value={website} onChange={(e) => setWebsite(e.target.value)} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
            {m.isError && <p className="text-red-300 text-sm mt-2" role="alert">{errText(m.error)}</p>}
          </form>
        )}
      </div>
    </div>
  );
}
