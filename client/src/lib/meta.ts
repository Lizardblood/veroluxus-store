import { useEffect } from "react";
import { SITE_ORIGIN, type Meta } from "@shared/seo";

/** Keeps title, description, canonical and robots right as shoppers move between pages. The first page comes from the server. */
export function useMeta(m?: Meta | null) {
  useEffect(() => {
    if (!m) return;
    document.title = m.title;
    const set = (sel: string, make: () => HTMLElement, attr: string, v: string) => { let e = document.head.querySelector<HTMLElement>(sel); if (!e) { e = make(); document.head.appendChild(e); } e.setAttribute(attr, v); };
    const meta = (k: string, n: string) => () => { const e = document.createElement("meta"); e.setAttribute(k, n); return e; };
    set('meta[name="description"]', meta("name", "description"), "content", m.description);
    set('meta[name="robots"]', meta("name", "robots"), "content", m.noindex ? "noindex, follow" : "index, follow, max-image-preview:large, max-snippet:-1");
    set('link[rel="canonical"]', () => { const e = document.createElement("link"); e.setAttribute("rel", "canonical"); return e; }, "href", SITE_ORIGIN + m.path);
    set('meta[property="og:title"]', meta("property", "og:title"), "content", m.title);
    set('meta[property="og:url"]', meta("property", "og:url"), "content", SITE_ORIGIN + m.path);
  }, [m?.title, m?.path, m?.description, m?.noindex]);
}
