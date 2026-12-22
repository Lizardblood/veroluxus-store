# Site flows

Real page addresses. Public pages are drawn on the server (`server/pages.ts`) and attached in the browser (`client/src/main.tsx`).

- Browse: `/` -> `/shop` or `/collections/:slug` (filters, sort, pages are links) -> `/product/:id/:slug`
- Buy: pick color and size -> bag (saved in the browser) -> `/checkout` -> Stripe -> `/order/:number?paid=1` (Purchase fires once; bag empties)
- Track: `/track` -> `/order/:number`. The email moves to tab storage and never stays in the address bar.
- Guides: `/guides` -> `/guides/:slug` -> collections
- Owner: `/admin` (orders, chats, pricing, Meta Pixel, search and AI visibility)
- Old `/#/...` links go to the matching page. Old filter links and wrong product slugs 301 to the right address. Unknown pages return 404.

## Search

- Copy and page lists: `shared/seo.ts` (collections, titles) and `shared/guides.ts`. Keep claims checkable against the catalog.
- `server/seo.ts` runs after every live catalog sync: refreshes sitemap and feed, checks pages, sends changes to IndexNow.
- `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/feeds/google.xml`
- Never expose supplier name, costs or logo pricing.
