/** GroundTruth Pixel v2 ("Veroluxus Website Pixel"). Sends page views, add to cart and purchases only.
 *  Runs beside the Meta Pixel and follows the same rules: never for visitors who opted out or send Global Privacy
 *  Control, never on owner, staff or preview pages. Loads only on veroluxus.com so tests never reach the ad account. */
import { adsOptedOut } from "@/lib/pixel";
declare global { interface Window { gtpx?: any; GTPX_DEBUG?: boolean; GTPX_SUPPRESS_DOM?: boolean } }
const GTID = "11890c64ca4c4dcbbfcf668ce7b5e061";

function allowed() {
  if (!/(^|\.)veroluxus\.com$/.test(window.location.hostname) || adsOptedOut()) return false;
  if (/^\/(admin|staff|preview|downloads)(\/|$)/.test(window.location.pathname)) return false;
  return !new URLSearchParams(window.location.search).has("email"); // the pixel sends the full page address
}

function load() {
  if (window.gtpx) return;
  window.GTPX_DEBUG = false;
  // Its automatic layer records the text of anything clicked, for the life of the tab. That could pick up customer
  // details on order pages and the dashboard, and would keep running after an opt-out.
  window.GTPX_SUPPRESS_DOM = true;
  (function (g: any, r: any, o: any, u: any, n: any, t?: any) {
    g[n] = g[n] || function () { (g[n].q = g[n].q || []).push(arguments); };
    g[n].l = 1 * (new Date() as any);
    t = r.createElement(o); t.async = 1; t.src = u;
    r.getElementsByTagName("head")[0].appendChild(t);
  })(window, document, "script", "https://analytics.groundtruth-data.com/pixel.v2.js", "gtpx");
  window.gtpx("init", { gtid: GTID });
}

function send(...args: any[]) {
  try { if (allowed()) { load(); window.gtpx(...args); } } catch {} // tracking must never interrupt shopping
}
export const gtPageView = () => send("pageview");
export const gtCart = (amount: number) => send("cart", { amount });
export const gtPurchase = (amount: number) => send("purchase", { amount });
