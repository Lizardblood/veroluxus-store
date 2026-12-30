/** Turns a URL into a finished HTML page: data, metadata, structured data and the rendered React app. */
import type { Request, Response } from "express";
import { catalogVersion, logoPlacements } from "./catalog";
import { configData, homeData, productsData, productData, verification } from "./storefront";
import { COLLECTIONS, collectionBySlug, HOME_META, NOT_FOUND_META, STATIC_META, PRODUCT_PARAMS, SITE_NAME, SITE_ORIGIN, paramsOf, productMeta, productPath, productsQs, shopHref, shopMeta, tidyTitle, plainTitle, type Meta, type QA } from "@shared/seo";
import { GUIDES, guideBySlug, guideMeta } from "@shared/guides";
import { OFF_DUTY } from "@shared/offduty";
import { DOWNLOADS_META, FREE_META, deptMeta, faqFor, kitBySlug, kitMeta, kitPath, kitsOn, offersOn, type Kit } from "@shared/digital";
import { productReviews } from "./community";

export type Page = { status: number; redirect?: string; meta: Meta; data: [unknown[], unknown][]; ld: any[]; ssr: boolean };
const abs = (p: string) => SITE_ORIGIN + p;
const crumbs = (list: [string, string][]) => ({ "@type": "BreadcrumbList", itemListElement: list.map(([name, p], i) => ({ "@type": "ListItem", position: i + 1, name, item: abs(p) })) });
const faqLd = (faq: QA[]) => (faq.length ? [{ "@type": "FAQPage", mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }] : []);
const ORG = { "@type": "OnlineStore", "@id": abs("/#org"), name: SITE_NAME, alternateName: "Veroluxus", url: abs("/"), logo: abs("/icon-512.png?v=2"), image: abs("/og.jpg?v=2"), slogan: "Work in Style. Care with Confidence.", description: "Online store for medical scrubs, scrub sets, lab coats and nursing uniforms in sizes XXS to 14X.", areaServed: "US" };

const FINAL = new Set(["Patient Wear", "Aprons & Chef", OFF_DUTY]); // no 14-day return
export function productLd(p: NonNullable<ReturnType<typeof productData>>) {
  const cfg = configData();
  const colors = p.choices.find((c: any) => c.name === "Color")?.values.map((v: any) => v.v) || [];
  const free = p.price >= cfg.freeShipOver;
  return {
    "@type": "Product", "@id": abs(productPath(p)) + "#product", name: plainTitle(p.title), url: abs(productPath(p)), sku: String(p.id), image: p.images,
    description: productMeta(p).description + (p.details?.features?.length ? " " + p.details.features.slice(0, 6).join(". ") + "." : ""), category: p.category,
    ...(logoPlacements(p.category).length || p.category === OFF_DUTY ? { brand: { "@type": "Brand", name: "Veroluxus" } } : {}),
    ...(colors.length ? { color: colors.slice(0, 40).join(", ") } : {}),
    audience: { "@type": "PeopleAudience", ...(p.audience === "Women" ? { suggestedGender: "female" } : p.audience === "Unisex" ? { suggestedGender: "unisex" } : { suggestedMaxAge: 16 }) },
    offers: {
      "@type": "Offer", url: abs(productPath(p)), priceCurrency: "USD", price: p.price.toFixed(2), itemCondition: "https://schema.org/NewCondition",
      availability: `https://schema.org/${p.available ? "InStock" : "OutOfStock"}`, seller: { "@id": abs("/#org") },
      shippingDetails: { "@type": "OfferShippingDetails", shippingRate: { "@type": "MonetaryAmount", value: free ? 0 : cfg.shippingFee, currency: "USD" }, shippingDestination: { "@type": "DefinedRegion", addressCountry: "US" } },
      ...(FINAL.has(p.category) ? {} : { hasMerchantReturnPolicy: { "@type": "MerchantReturnPolicy", applicableCountry: "US", returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow", merchantReturnDays: 14, returnMethod: "https://schema.org/ReturnByMail", returnFees: "https://schema.org/ReturnFeesCustomerResponsibility", restockingFee: { "@type": "MonetaryAmount", value: 7.95, currency: "USD" }, merchantReturnLink: abs("/returns") } }),
    },
  };
}

/** Downloads carry no shipping details. Printed items state their making time and delivery charge. */
function kitLd(k: Kit, on: Record<string, boolean>) {
  const list = offersOn(k, on), offers = list.map((o) => ({
    "@type": "Offer", name: `${k.title}, ${o.name}`, url: abs(kitPath(k)), priceCurrency: "USD", price: o.price.toFixed(2), availability: "https://schema.org/InStock", itemCondition: "https://schema.org/NewCondition", seller: { "@id": abs("/#org") },
    ...(o.kind === "digital" ? { availableDeliveryMethod: "https://schema.org/OnlineOnly", description: "Digital download. Nothing is shipped." } : { description: o.make, shippingDetails: { "@type": "OfferShippingDetails", shippingRate: { "@type": "MonetaryAmount", value: o.ship, currency: "USD" }, shippingDestination: { "@type": "DefinedRegion", addressCountry: "US" } } }),
  }));
  return { "@type": "Product", "@id": abs(kitPath(k)) + "#product", name: k.title, url: abs(kitPath(k)), sku: k.code + "-" + k.id, image: k.shots.map((s) => abs(s.src)), description: kitMeta(k, on).description, category: list.every((o) => o.kind === "digital") ? "Digital download" : "Nursing reference and stationery", brand: { "@type": "Brand", name: "Veroluxus" }, offers: offers.length === 1 ? offers[0] : offers };
}

export function resolvePage(path: string, search: string): Page {
  const params = paramsOf(search);
  const cfg: [unknown[], unknown] = [["/api/config"], configData()];
  const page = (p: Partial<Page>): Page => ({ status: 200, meta: NOT_FOUND_META, data: [cfg, ...(p.data || [])], ld: p.ld || [], ssr: true, ...p, ...(p.data ? { data: [cfg, ...p.data] } : {}) });
  const notFound = () => page({ status: 404, data: [] });
  /** Unknown query params (ad click IDs, UTM tags) survive every redirect. */
  const extra = (skip: string[]) => { const q = new URLSearchParams(search); skip.forEach((k) => q.delete(k)); return q.toString(); };
  const join = (href: string, q: string) => href + (q ? (href.includes("?") ? "&" : "?") + q : "");
  if (path.length > 1 && path.endsWith("/")) {
    const t = path.replace(/\/+$/, "") || "/";
    return /^\/(?:[\w-]+(?:\/[\w-]+)*)?$/.test(t) ? page({ status: 301, redirect: join(t, search), data: [] }) : notFound();
  }

  if (path === "/") return page({ meta: HOME_META, data: [[["/api/home"], homeData()]], ld: [ORG, { "@type": "WebSite", "@id": abs("/#site"), url: abs("/"), name: SITE_NAME, alternateName: "Veroluxus", publisher: { "@id": abs("/#org") } }] });

  const col = path.match(/^\/collections\/([a-z0-9-]+)$/);
  if (path === "/shop" || col) {
    const c = col ? collectionBySlug(col[1]) : undefined;
    if (col && !c) return notFound();
    if (!c) { const href = shopHref(params); if (href.startsWith("/collections/")) return page({ status: 301, redirect: join(href, extra(PRODUCT_PARAMS)), data: [] }); }
    const all = { ...params, ...(c?.base || {}) };
    const d = productsData(all);
    if (d.page > 1 && d.page > d.pages) return notFound();
    if (c?.slug === "off-duty" && !d.total) return notFound(); // not launched yet
    const meta = shopMeta(params, c);
    const first = d.page === 1;
    return page({ meta: { ...meta, image: d.items[0]?.image }, data: [[["/api/products", productsQs(all)], d]], ld: meta.noindex ? [] : [
      crumbs([["Home", "/"], ["Shop", "/shop"], ...(c ? [[c.h1, `/collections/${c.slug}`] as [string, string]] : [])]),
      { "@type": "CollectionPage", url: abs(meta.path), name: c?.h1 || "All scrubs & uniforms", description: meta.description, isPartOf: { "@id": abs("/#site") }, mainEntity: { "@type": "ItemList", numberOfItems: d.items.length, itemListElement: d.items.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: abs(productPath(p)), name: plainTitle(p.title) })) } },
      ...(first && c ? faqLd(c.faq) : []),
    ] });
  }
  const pm = path.match(/^\/product\/(\d{1,16})(?:\/([^/]*))?$/);
  if (pm) {
    const p = productData(Number(pm[1]));
    if (!p) return notFound();
    if (path !== productPath(p)) return page({ status: 301, redirect: join(productPath(p), search), data: [] });
    const cat = COLLECTIONS.find((c) => c.base.category === p.category);
    return page({ meta: { ...productMeta(p), noindex: !p.available || undefined }, data: [[["/api/products", pm[1]], p]],
      ld: [crumbs([["Home", "/"], ["Shop", "/shop"], ...(cat ? [[cat.h1, `/collections/${cat.slug}`] as [string, string]] : []), [plainTitle(p.title), productPath(p)]]), productLd(p)] });
  }
  if (/^\/preview\/\d+$/.test(path)) return page({ meta: { path, noindex: true, title: `Private preview | ${SITE_NAME}`, description: "Private preview." }, ssr: false });
  const gm = path.match(/^\/guides\/([a-z0-9-]+)$/);
  if (gm) {
    const g = guideBySlug(gm[1]);
    if (!g) return notFound();
    return page({ meta: guideMeta(g), ld: [crumbs([["Home", "/"], ["Guides", "/guides"], [g.h1, `/guides/${g.slug}`]]), { "@type": "Article", headline: g.h1, description: g.description, dateModified: g.updated, datePublished: g.published || g.updated, url: abs(`/guides/${g.slug}`), image: abs("/og.jpg?v=2"), author: { "@id": abs("/#org") }, publisher: { "@id": abs("/#org") } }, ...faqLd(g.faq)] });
  }
  if (path === "/downloads") return page({ meta: DOWNLOADS_META, ssr: false });
  if (/^\/digital(\/|$)/.test(path)) {
    const d = configData().digital; if (!d?.live) return notFound();
    if (path === "/digital") return page({ meta: { ...deptMeta(d.on), image: "/dp/d1-book.webp" }, ld: [crumbs([["Home", "/"], ["Digital & Print", "/digital"]]), { "@type": "CollectionPage", url: abs("/digital"), name: "Veroluxus Digital & Print", description: deptMeta(d.on).description, mainEntity: { "@type": "ItemList", itemListElement: kitsOn(d.on).map((k, i) => ({ "@type": "ListItem", position: i + 1, url: abs(kitPath(k)), name: k.title })) } }, ...faqLd(faqFor(d.on))] });
    if (path === FREE_META.path) return page({ meta: { ...FREE_META, image: "/dp/flip-clip.webp" }, ld: [crumbs([["Home", "/"], ["Digital & Print", "/digital"], ["Free resources", FREE_META.path]])] });
    const k = kitBySlug(path.slice(9)); if (!k || !offersOn(k, d.on).length) return notFound();
    return page({ meta: kitMeta(k, d.on), data: [[["/api/digital/kit", k.slug], { reviews: productReviews(k.id) }]], ld: [crumbs([["Home", "/"], ["Digital & Print", "/digital"], [k.title, kitPath(k)]]), kitLd(k, d.on)] });
  }
  if (STATIC_META[path]) return page({ meta: STATIC_META[path], ssr: path !== "/admin" && path !== "/staff" && path !== "/checkout", ld: path === "/guides" ? [crumbs([["Home", "/"], ["Guides", "/guides"]]), { "@type": "ItemList", itemListElement: GUIDES.map((g, i) => ({ "@type": "ListItem", position: i + 1, url: abs(`/guides/${g.slug}`), name: g.h1 })) }] : [] });
  if (/^\/order\/[^/]+$/.test(path)) return page({ meta: { path, noindex: true, title: `Your order | ${SITE_NAME}`, description: "Order status." }, ssr: false });
  return notFound();
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const json = (v: unknown) => JSON.stringify(v).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
const ogImg = (src?: string) => (src?.includes("cdn.shopify.com") || src?.includes("/media/") ? `${src}${src.includes("?") ? "&" : "?"}width=1200` : src?.startsWith("/dp/") ? abs(src) : abs("/og.jpg?v=2"));

export function headHtml(p: Page) {
  const m = p.meta, v = verification(), url = abs(m.path), im = ogImg(m.image);
  return [
    `<title>${esc(m.title)}</title>`, `<meta name="description" content="${esc(m.description)}" />`,
    `<meta name="robots" content="${m.noindex ? "noindex, follow" : "index, follow, max-image-preview:large, max-snippet:-1"}" />`,
    p.status === 404 ? "" : `<link rel="canonical" href="${esc(url)}" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`, `<meta property="og:type" content="${m.path.startsWith("/product/") ? "product" : "website"}" />`,
    `<meta property="og:title" content="${esc(m.title)}" />`, `<meta property="og:description" content="${esc(m.description)}" />`, `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:image" content="${esc(im)}" />`, im.includes("/og.jpg") ? `<meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" />` : "", `<meta name="twitter:card" content="summary_large_image" />`,
    m.path === "/" ? `<link rel="preload" as="image" href="/film/her-1240.webp" media="(min-width:900px),(min-resolution:2.5dppx)" type="image/webp" fetchpriority="high" /><link rel="preload" as="image" href="/film/her-860.webp" media="(max-width:899.98px) and (max-resolution:2.49dppx)" type="image/webp" fetchpriority="high" /><link rel="preload" as="image" imagesrcset="/film/gold/l00.avif?v=5 1920w, /film/gold/l00h.avif?v=5 2560w" imagesizes="max(100vw, 178svh)" media="(min-aspect-ratio:1/1)" type="image/avif" /><link rel="preload" as="image" imagesrcset="/film/gold/p00.avif?v=5 1080w, /film/gold/p00h.avif?v=5 1440w" imagesizes="max(100vw, 57svh)" media="(max-aspect-ratio:999/1000)" type="image/avif" />` : "",
    m.path === "/" && v.google ? `<meta name="google-site-verification" content="${esc(v.google)}" />` : "", m.path === "/" && v.bing ? `<meta name="msvalidate.01" content="${esc(v.bing)}" />` : "",
    p.ld.length ? `<script type="application/ld+json">${json({ "@context": "https://schema.org", "@graph": p.ld })}</script>` : "",
  ].filter(Boolean).join("\n    ");
}

type Render = (url: { path: string; search: string }, data: Page["data"]) => string;
const cache = new Map<string, { v: number; t: number; page: Page; html: string }>();
const TRACKING = /^(utm_|fbclid$|gclid$|msclkid$|ttclid$|gbraid$|wbraid$|srsltid$|_)/;

export function pageHandler(getTemplate: (url: string) => Promise<string>, getRender: () => Promise<Render>, useCache = true) {
  return async (req: Request, res: Response, next: (e?: any) => void) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    try {
      const [rawPath, ...qs] = req.originalUrl.split("?"); const search = qs.join("?");
      if (rawPath.startsWith("/api/")) return res.status(404).json({ message: "Not found" });
      if (/\.[a-z0-9]{2,5}$/i.test(rawPath)) return res.status(404).type("text").send("Not found");
      let path = rawPath; try { path = decodeURIComponent(rawPath); } catch {}
      // Rendering ignores ad tags so every campaign link shares one cached page.
      const q = new URLSearchParams(search); for (const k of [...q.keys()]) if (TRACKING.test(k)) q.delete(k);
      const key = path + "?" + q.toString();
      let hit = useCache ? cache.get(key) : undefined;
      if (!hit || hit.v !== catalogVersion || Date.now() - hit.t > 10 * 60_000) {
        const page = resolvePage(path, search);
        let html = "";
        if (!page.redirect) {
          const app = page.ssr ? (await getRender())({ path, search: q.toString() }, page.data) : "";
          html = (await getTemplate(req.originalUrl)).replace("<!--head-->", () => headHtml(page)).replace("<!--app-->", () => app)
            .replace("<!--data-->", () => (page.ssr ? `<script>window.__VX__=${json(page.data)}</script>` : ""));
        }
        hit = { v: catalogVersion, t: Date.now(), page, html };
        if (useCache && !page.redirect && page.ssr && page.status === 200) { if (cache.size > 1200) cache.delete(cache.keys().next().value!); cache.set(key, hit); }
      }
      if (hit.page.redirect) return res.redirect(301, hit.page.redirect);
      if (hit.page.meta.noindex) res.setHeader("X-Robots-Tag", "noindex, follow");
      res.status(hit.page.status).set({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" }).send(hit.html);
    } catch (e) { next(e); }
  };
}
