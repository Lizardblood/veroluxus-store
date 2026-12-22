/** The order page needs the checkout email. Keep it out of the address bar so ad and analytics tools never receive it. */
const key = (n: string) => "vx_oe_" + n.toUpperCase();
/** Remembers the email for this tab. Returns false when the browser blocks storage. */
export function rememberOrderEmail(number: string, email: string) {
  try { sessionStorage.setItem(key(number), email); return true; } catch { return false; }
}
export function orderEmail(number: string) {
  try { return sessionStorage.getItem(key(number)) || ""; } catch { return ""; }
}
export function hideOrderEmail() {
  const m = window.location.pathname.match(/^\/order\/([^/]+)$/);
  const q = new URLSearchParams(window.location.search);
  const email = q.get("email");
  if (!m || !email || !rememberOrderEmail(m[1], email)) return;
  q.delete("email");
  window.history.replaceState(window.history.state, "", window.location.pathname + (q.toString() ? "?" + q : ""));
}
export const orderHref = (number: string, email: string, paid = false) => {
  const q = new URLSearchParams();
  if (!rememberOrderEmail(number, email)) q.set("email", email);
  if (paid) q.set("paid", "1");
  return `/order/${number}${q.toString() ? "?" + q : ""}`;
};
