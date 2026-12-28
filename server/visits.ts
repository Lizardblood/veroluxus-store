/** First-party visit counting for the owner dashboard. Totals only: no IP address, cookie or visitor ID is ever stored.
 *  Browsers report their own page views, so in-app browsers, ads, direct visits and in-site navigation all count, and bots that
 *  never run the page don't. Counters are added to (never overwritten), so overlapping deploys can't erase each other's numbers. */
import type { Express, Request, Response, NextFunction } from "express";
import { sqlite } from "./db";
import { pgPool } from "./persist";

const TABLE = (t: string) => `CREATE TABLE IF NOT EXISTS ${t} (day TEXT NOT NULL, kind TEXT NOT NULL, name TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, kind, name))`;
sqlite.exec(TABLE("visits"));
let ready: Promise<any> | null = null;
const table = () => (ready ??= pgPool()!.query(TABLE("vx_visits")).catch((e) => { ready = null; throw e; }));

const ET = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" });
export const etDay = (d: Date | number = Date.now()) => ET.format(d); // YYYY-MM-DD
const shift = (day: string, by: number) => new Date(Date.parse(day + "T12:00:00Z") + by * 864e5).toISOString().slice(0, 10);
const gapDays = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

// ---------- Counting ----------
let pending = new Map<string, number>();
const names = new Map<string, Set<string>>(); // caps how many different names one day can hold
function add(kind: string, name = "", n = 1) {
  const day = etDay(), nk = `${day}|${kind}`;
  let set = names.get(nk);
  if (!set) { for (const k of Array.from(names.keys())) if (!k.startsWith(day)) names.delete(k); names.set(nk, (set = new Set())); }
  if (!set.has(name)) { if (set.size >= 300) name = "Other"; set.add(name); }
  const k = JSON.stringify([day, kind, name]); pending.set(k, (pending.get(k) || 0) + n);
}
let writing: Promise<void> = Promise.resolve();
export function flushVisits() {
  return (writing = writing.then(async () => {
    if (!pending.size) return;
    const batch = pending; pending = new Map();
    const rows = Array.from(batch, ([k, n]) => [...(JSON.parse(k) as string[]), n] as [string, string, string, number]);
    try {
      const pool = pgPool();
      if (pool) {
        await table();
        await pool.query("INSERT INTO vx_visits (day,kind,name,n) SELECT * FROM unnest($1::text[],$2::text[],$3::text[],$4::int[]) ON CONFLICT (day,kind,name) DO UPDATE SET n = vx_visits.n + EXCLUDED.n",
          [rows.map((r) => r[0]), rows.map((r) => r[1]), rows.map((r) => r[2]), rows.map((r) => r[3])]);
      } else {
        const put = sqlite.prepare("INSERT INTO visits (day,kind,name,n) VALUES (?,?,?,?) ON CONFLICT(day,kind,name) DO UPDATE SET n = n + excluded.n");
        sqlite.transaction(() => rows.forEach((r) => put.run(...r)))();
      }
    } catch (e: any) { // keep the numbers and try again on the next pass
      console.error("[visits] save failed:", e.message);
      batch.forEach((n, k) => pending.set(k, (pending.get(k) || 0) + n));
    }
  }));
}

const AUTOMATED = /(?<!cu)bot\b|bot[\/;_-]|crawl|spider|slurp|headless|lighthouse|page ?speed|gtmetrix|pingdom|uptime|facebookexternalhit|meta-external|phantomjs|puppeteer|playwright|selenium|curl\/|wget|python|axios|node-fetch|okhttp|go-http|httpclient|google-read-aloud|adsbot|mediapartners|prerender/i;
const SITES: [RegExp, string][] = [
  [/(^|\.)(facebook|fb)\.(com|me)$/, "Facebook"], [/(^|\.)instagram\.com$/, "Instagram"], [/(^|\.)threads\.(net|com)$/, "Threads"], [/(^|\.)tiktok\.com$/, "TikTok"], [/(^|\.)pinterest\.[a-z.]+$|^pin\.it$/, "Pinterest"],
  [/(^|\.)(twitter|x)\.com$|^t\.co$/, "X (Twitter)"], [/(^|\.)youtube\.com$|^youtu\.be$/, "YouTube"], [/(^|\.)linkedin\.com$|^lnkd\.in$/, "LinkedIn"], [/(^|\.)reddit\.com$/, "Reddit"], [/(^|\.)snapchat\.com$/, "Snapchat"], [/(^|\.)whatsapp\.com$|^wa\.me$/, "WhatsApp"],
  [/(^|\.)(chatgpt|openai)\.com$/, "ChatGPT"], [/(^|\.)perplexity\.ai$/, "Perplexity"], [/^gemini\.google\.com$/, "Gemini"], [/^copilot\.microsoft\.com$/, "Copilot"], [/(^|\.)claude\.ai$/, "Claude"],
  [/^mail\.|(^|\.)outlook\.(com|live\.com|office\.com)$|google\.android\.gm$/, "Email"], [/googlesyndication\.com$|doubleclick\.net$|googleadservices\.com$/, "Google display ads"], [/(^|\.)groundtruth(-data)?\.com$|(^|\.)xad\.com$/, "GroundTruth ads"],
  [/(^|\.)google\.[a-z.]+$|googlequicksearchbox$/, "Google"], [/(^|\.)bing\.com$/, "Bing"], [/(^|\.)duckduckgo\.com$/, "DuckDuckGo"], [/(^|\.)yahoo\.com$/, "Yahoo"], [/(^|\.)ecosia\.org$/, "Ecosia"], [/(^|\.)search\.brave\.com$/, "Brave"],
];
const TAGS: Record<string, string> = { fb: "Facebook", facebook: "Facebook", "facebook.com": "Facebook", ig: "Instagram", instagram: "Instagram", meta: "Facebook", an: "Facebook", msg: "Facebook", tiktok: "TikTok", tt: "TikTok", google: "Google", adwords: "Google", bing: "Bing", youtube: "YouTube", pinterest: "Pinterest", snapchat: "Snapchat", x: "X (Twitter)", twitter: "X (Twitter)", linkedin: "LinkedIn", chatgpt: "ChatGPT", perplexity: "Perplexity",
  groundtruth: "GroundTruth", ground_truth: "GroundTruth", gt: "GroundTruth", xad: "GroundTruth", email: "Email", newsletter: "Email", klaviyo: "Email", resend: "Email", sms: "Text message", text: "Text message", qr: "QR code" };
const str = (v: unknown, n = 200) => (typeof v === "string" ? v.slice(0, n) : "");

export function sourceOf(s: any, ua: string): string {
  const tag = str(s?.us, 40).toLowerCase().trim().replace(/[^a-z0-9 ._-]/g, ""), medium = str(s?.um, 40).toLowerCase();
  const paid = /cpc|cpm|ppc|paid|display|banner|programmatic|(^|[^a-z])ads?([^a-z]|$)/.test(medium);
  if (tag) {
    const site = SITES.find(([re]) => re.test(tag))?.[1];
    const name = TAGS[tag] || site || `Tagged link: ${tag}`;
    if (name === "GroundTruth") return "GroundTruth ads";
    return paid && !/ ads$/.test(name) ? `${name} ads` : name;
  }
  if (s?.gc) return "Google ads";
  let host = ""; try { host = new URL(str(s?.r)).hostname.replace(/^www\./, "").toLowerCase(); } catch {}
  if (/(^|\.)veroluxus\.com$|(^|\.)stripe\.com$/.test(host)) host = "";
  const site = SITES.find(([re]) => re.test(host))?.[1];
  if (site) return site;
  // Social apps often hide where the tap came from, but identify themselves in the browser name.
  if (/Instagram/i.test(ua)) return "Instagram";
  if (/FBAN|FBAV|FB_IAB/.test(ua) || s?.fc) return "Facebook";
  if (/musical_ly|BytedanceWebview|TikTok/i.test(ua)) return "TikTok";
  if (/Pinterest\//i.test(ua)) return "Pinterest";
  if (/Snapchat/i.test(ua)) return "Snapchat";
  return host ? host.slice(0, 80) : "Direct or untagged link";
}
/** Order numbers, preview links and made-up addresses never reach the counters. */
export function pageOf(p: string) {
  p = p.split(/[?#]/)[0].replace(/(.)\/+$/, "$1");
  if (/^\/(admin|staff|preview)(\/|$)/.test(p)) return null;
  if (/^\/order\//.test(p)) return "/order";
  return /^\/(?:|shop|checkout|track|policies|returns|terms|privacy|contact|guides|(?:collections|guides)\/[a-z0-9-]{1,80}|product\/\d{1,16}(?:\/[a-z0-9-]{0,120})?)$/.test(p) ? p : "Page not found";
}
const STEPS: Record<string, string> = { p: "product", b: "bag", c: "checkout" };
const hits = new Map<string, { n: number; t: number }>();

export function visitRoutes(app: Express, admin: (q: Request, r: Response, n: NextFunction) => any) {
  app.post("/api/visit", (req, res) => {
    res.status(204).end(); // never make a shopper wait
    try {
      const site = req.headers["sec-fetch-site"], ua = String(req.headers["user-agent"] || ""), b = req.body || {};
      if (site && site !== "same-origin") return;
      const ip = String(req.headers["x-forwarded-for"] || req.ip || "").split(",")[0].trim(), now = Date.now(), h = hits.get(ip); // memory only, for flood control
      if (hits.size > 5000) hits.clear();
      if (h && now - h.t < 600_000) { if (++h.n > 600) return; } else hits.set(ip, { n: 1, t: now });
      if (!ua || AUTOMATED.test(ua) || b.w) { if (b.n) add("automated"); return; }
      const page = pageOf(str(b.p, 300)); if (!page) return;
      const src = sourceOf(b.s, ua);
      if (b.n) {
        const today = etDay(), last = str(b.d, 10);
        const gap = /^20\d\d-\d\d-\d\d$/.test(last) && last <= today ? Math.min(gapDays(last, today), 99) : -1; // -1: first time in this browser
        add("visit"); add("source", src); add("landing", page); add("gap", String(gap));
        add("device", /iPad|Tablet|Android(?!.*Mobile)/i.test(ua) ? "Tablet" : /Mobi|iPhone|Android/i.test(ua) ? "Phone" : "Computer");
      }
      if (b.v) add("view");
      if (b.e) { add("engaged"); add("engagedSource", src); }
      if (STEPS[b.f]) add("step", STEPS[b.f]);
    } catch (e: any) { console.error("[visits]", e.message); }
  });
  app.get("/api/admin/traffic", admin, async (_req, res) => {
    try { res.json(await traffic()); } catch (e: any) { console.error("[visits] read failed:", e.message); res.status(500).json({ message: "Visitor numbers couldn't load. Try Refresh." }); }
  });
  setInterval(flushVisits, 10_000).unref();
}

// ---------- Dashboard ----------
type Row = { day: string; kind: string; name: string; n: number };
async function traffic() {
  await flushVisits();
  const today = etDay(), from = shift(today, -29), pool = pgPool();
  if (pool) await table();
  const rows: Row[] = pool ? (await pool.query("SELECT day,kind,name,n FROM vx_visits WHERE day >= $1", [from])).rows : (sqlite.prepare("SELECT * FROM visits WHERE day >= ?").all(from) as any);
  const since: string | null = pool ? (await pool.query("SELECT min(day) d FROM vx_visits")).rows[0].d : (sqlite.prepare("SELECT min(day) d FROM visits").get() as any).d;
  const orders = (sqlite.prepare("SELECT created_at FROM orders WHERE status NOT IN ('pending_payment','cancelled') AND payment_mode <> 'test'").all() as any[]).map((o) => etDay(new Date(o.created_at)));
  const period = (a: string, b: string) => {
    const R = rows.filter((r) => r.day >= a && r.day <= b);
    const sum = (kind: string, name?: string) => R.reduce((s, r) => s + (r.kind === kind && (name === undefined || r.name === name) ? r.n : 0), 0);
    const list = (kind: string) => { const o: Record<string, number> = {}; for (const r of R) if (r.kind === kind) o[r.name] = (o[r.name] || 0) + r.n; return Object.entries(o).sort((x, y) => y[1] - x[1]); };
    const stayed = Object.fromEntries(list("engagedSource"));
    return {
      // A browser is counted once per period: only when its previous visit was before the period began.
      visitors: R.reduce((s, r) => s + (r.kind === "gap" && (r.name === "-1" || shift(r.day, -Number(r.name)) < a) ? r.n : 0), 0),
      visits: sum("visit"), views: sum("view"), engaged: sum("engaged"), automated: sum("automated"),
      steps: { product: sum("step", "product"), bag: sum("step", "bag"), checkout: sum("step", "checkout"), orders: orders.filter((d) => d >= a && d <= b && !!since && d >= since).length },
      sources: list("source").slice(0, 25).map(([n, c]) => [n, c, stayed[n] || 0]), landing: list("landing").slice(0, 15), devices: list("device"),
    };
  };
  return {
    since, today,
    periods: { today: period(today, today), yesterday: period(shift(today, -1), shift(today, -1)), week: period(shift(today, -6), today), month: period(from, today) },
    days: Array.from({ length: 14 }, (_, i) => shift(today, i - 13)).map((d) => ({ day: d, visits: rows.reduce((s, r) => s + (r.day === d && r.kind === "visit" ? r.n : 0), 0) })),
  };
}
