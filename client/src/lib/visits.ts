/** Counts visits for the owner dashboard. Totals only: nothing that identifies the visitor is sent, and nothing goes to an outside
 *  company. The browser remembers just the date of its last visit and how the current one started. */
type Src = { r?: string; us?: string; um?: string; gc?: 1; fc?: 1 };
type Visit = { t: number; d: string; s: Src; p: string; done: string };
const KEY = "vx_visit", OWNER = "vx_owner", IDLE = 30 * 60_000;
const HIDDEN = /^\/(admin|staff|preview|downloads)(\/|$)/;
let mem: Visit | null = null; // used when the browser blocks storage
let first = true, timer = 0;

const read = (): Visit | null => { try { const v = JSON.parse(localStorage.getItem(KEY) || "null"); return v && typeof v.t === "number" && v.s ? v : mem; } catch { return mem; } };
const save = (v: Visit) => { mem = v; try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} };
const isOwner = () => { try { return localStorage.getItem(OWNER) === "1"; } catch { return false; } };
/** Called after the owner or staff sign in, so their own browsing isn't counted as shoppers. */
export const markOwner = () => { try { localStorage.setItem(OWNER, "1"); } catch {} };
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

function source(): Src {
  const q = new URLSearchParams(window.location.search), s: Src = {};
  try { const u = new URL(document.referrer); if (u.hostname !== window.location.hostname) s.r = `${u.protocol}//${u.hostname}`; } catch {} // the site only, never the page
  const us = q.get("utm_source"), um = q.get("utm_medium");
  if (us) s.us = us.slice(0, 40);
  if (um) s.um = um.slice(0, 40);
  if (q.has("gclid") || q.has("gbraid") || q.has("wbraid")) s.gc = 1;
  if (q.has("fbclid")) s.fc = 1;
  return s;
}
function send(body: Record<string, unknown>) {
  fetch("/api/visit", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, p: window.location.pathname, ...(navigator.webdriver ? { w: 1 } : {}) }) }).catch(() => {});
}
/** Reports something once per visit. */
function once(v: Visit, mark: string, body: Record<string, unknown>) {
  if (v.done.includes(mark)) return;
  v.done += mark; save(v); send({ ...body, s: v.s });
}
/** Runs when the page is really on screen, so pages a browser or app loads ahead of time aren't counted. */
function whenVisible(f: () => void) {
  if (document.visibilityState === "visible") return f();
  const h = () => { if (document.visibilityState === "visible") { document.removeEventListener("visibilitychange", h); f(); } };
  document.addEventListener("visibilitychange", h);
}
function watch() { // ten seconds on screen counts as a real look
  if (timer) return;
  let left = 10;
  timer = window.setInterval(() => {
    if (document.visibilityState !== "visible" || --left > 0) return;
    clearInterval(timer); timer = 0;
    const v = read(); if (v && !isOwner() && !HIDDEN.test(window.location.pathname)) once(v, "e", { e: 1 });
  }, 1000);
}
function count() {
  const path = window.location.pathname;
  if (HIDDEN.test(path) || isOwner()) return;
  const now = Date.now(), old = read(), from = first ? source() : {};
  first = false;
  const tagged = !!(from.us || from.gc) && (from.us !== old?.s.us || from.um !== old?.s.um || from.gc !== old?.s.gc); // a different ad or campaign link starts a new visit
  const fresh = !old || now - old.t > IDLE || tagged;
  const v: Visit = fresh ? { t: now, d: today(), s: from, p: path, done: "" } : { ...old!, t: now };
  save(v);
  send({ v: 1, s: v.s, ...(fresh ? { n: 1, d: old?.d } : {}) });
  if (!fresh && path !== v.p) once(v, "e", { e: 1 }); // moved to a second page
  if (/^\/product\/|^\/digital\/(?!free-resources)/.test(path)) once(v, "p", { f: "p" });
  if (path === "/checkout") once(v, "c", { f: "c" });
  if (!v.done.includes("e")) watch();
}
export function visitPage() { try { whenVisible(() => { try { count(); } catch {} }); } catch {} }
export function visitBag() { try { const v = read(); if (v && !isOwner() && !HIDDEN.test(window.location.pathname)) once(v, "b", { f: "b" }); } catch {} }
