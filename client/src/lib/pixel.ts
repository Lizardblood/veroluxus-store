/** Meta Pixel. Loads only when an ID is configured, and never for visitors who opted out or send Global Privacy Control. */
declare global { interface Window { fbq?: any; _fbq?: any } }
const OPT = "vx_ads_optout";
let ready = false;
const pending: any[][] = []; // events fired before the pixel finished loading

export const adsOptedOut = () => {
  try { return localStorage.getItem(OPT) === "1" || (navigator as any).globalPrivacyControl === true; } catch { return false; }
};
export function setAdsOptOut(out: boolean) {
  try { out ? localStorage.setItem(OPT, "1") : localStorage.removeItem(OPT); } catch {}
  if (out && window.fbq) window.fbq("consent", "revoke");
  if (out) document.cookie = "gtpx_state=; path=/; max-age=0"; // GroundTruth's visitor ID
}

export function initPixel(id?: string | null) {
  if (ready || !id || adsOptedOut() || typeof window === "undefined") return;
  ready = true;
  /* eslint-disable */
  (function (f: any, b: any, e: any, v: any) {
    if (f.fbq) return; const n: any = (f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); });
    if (!f._fbq) f._fbq = n; n.push = n; n.loaded = true; n.version = "2.0"; n.queue = [];
    const t = b.createElement(e); t.async = true; t.src = v; const s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
  })(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
  window.fbq("init", id);
  window.fbq("track", "PageView");
  pending.splice(0).forEach((a) => window.fbq(...a));
}

export function track(event: string, params: Record<string, any>, eventID?: string) {
  if (adsOptedOut()) return;
  const args = eventID ? ["track", event, params, { eventID }] : ["track", event, params];
  if (!ready || !window.fbq) { if (pending.length < 20) pending.push(args); return; }
  window.fbq(...args);
}
export function pageView() { if (ready && window.fbq) window.fbq("track", "PageView"); }

/** _fbp / _fbc cookies, passed to the server so the Conversions API can match the same browser. */
export function fbIds() {
  const c = (n: string) => document.cookie.split("; ").find((x) => x.startsWith(n + "="))?.split("=")[1];
  let fbc = c("_fbc");
  const clid = new URLSearchParams(window.location.search).get("fbclid");
  if (!fbc && clid) fbc = `fb.1.${Date.now()}.${clid}`;
  return { fbp: c("_fbp"), fbc };
}
