/** Which original artwork file prints where, per Off-Duty hoodie. `left` and `right` are the wearer's. Files live in /film/3d and come straight from the print source pack.
 *  A style is missing an entry only when its artwork file was never supplied, and `gaps` says so on the page rather than guessing at it. */
export type Prints = { front: string; back?: string; left?: string; right?: string; gaps?: string };
const P: Record<number, Prints> = {
  900001: { front: "front", gaps: "back" },
  900002: { front: "front", left: "s-ekg", right: "s-never", gaps: "back" },
  900003: { front: "front", back: "b003", left: "s-ekg" },
  900004: { front: "front", gaps: "back and sleeve" },
  900005: { front: "front", back: "b005", gaps: "sleeve" },
  900010: { front: "front", back: "b010", left: "s-ekg", right: "s-never" },
  900011: { front: "front", back: "b011", left: "s-vl", right: "s-vl" },
  900012: { front: "front", back: "b012", left: "s-flourish", right: "s-flourish" },
};
export const printsOf = (id: number | string): Prints | undefined => P[Number(id)];
/** Turns all the way round only when the back artwork exists; a blank back would be untrue. */
export const canTurn = (id: number | string) => !!printsOf(id)?.back;
export const colorSlug = (c: string) => c.toLowerCase().replace(/[^a-z0-9]+/g, "-");
export const OD_COLORS: Record<string, string> = { Black: "#111111", "Oat Gray": "#C9C2B4", "Flower Gray": "#8A8D93", Apricot: "#E8C39E", "Blackish Green": "#1E2B24", Navy: "#1B2A4A" };
export const odShot = (id: number | string, color: string, view: "front" | "back" | "left" | "right", small = false) => `/film/od/${id}-${colorSlug(color)}-${view}${small ? "-s" : ""}.webp`;
export type OdView = { src: string; what: string };
/** One picture per printed side, in exactly the picked color, made from the original print files. Null when this isn't a hoodie color we have rendered. */
export function odViews(id: number | string, color?: string): OdView[] | null {
  const p = printsOf(id); if (!p || !color || !OD_COLORS[color]) return null;
  const v: OdView[] = [{ src: odShot(id, color, "front"), what: "front" }];
  if (p.back) v.push({ src: odShot(id, color, "back"), what: "back" }); if (p.left) v.push({ src: odShot(id, color, "left"), what: "left sleeve" }); if (p.right) v.push({ src: odShot(id, color, "right"), what: "right sleeve" });
  return v;
}
