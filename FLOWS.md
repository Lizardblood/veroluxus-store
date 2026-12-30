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

## Ad pixels

- Meta: `client/src/lib/pixel.ts`. GroundTruth v2: `client/src/lib/groundtruth.ts` (page views, `cart` = item price x quantity, `purchase` = order total).
- `/privacy` opt-out button and Global Privacy Control stop both. GroundTruth never runs on `/admin`, `/staff`, `/preview` or outside veroluxus.com. Its automatic click tracking is off on purpose.

## Ember, contact, reviews, email list

- `server/ember.ts`: event record and signed webhook (`order.created`, `order.paid`, `order.placed`, `order.shipped`, `order.refunded`, `customer.message`), scoped API at `/api/ember/v1`, refund check against Stripe every 5 minutes. Only additive hooks in orders, routes and support; errors never reach checkout.
- Ember buys from RMF itself, then calls `POST /orders/{number}/placed`. The store alerts the owner and `CARE_EMAIL` on every paid order and never emails RMF on its own (dashboard button only).
- Cancelling, refunding, prices, settings and publishing reviews stay with the owner key. Ember signs in at `/staff`.
- `CARE_EMAIL` (`shared/seo.ts`) gets a hidden copy of customer order emails and support messages, and is on every customer reply-to.
- `server/community.ts`: contact form (same path as chat hand-off), reviews (from delivered orders, or added by the owner in `/admin` with photo/video; always start pending, owner publishes; the verified badge needs a matching order number; the block is hidden while empty), email list. Never seed sample reviews.
- Stitched-logo wording shows only when the owner switch is on.
- API responses for admin, Ember and customer endpoints are kept out of the logs.
- Off-Duty policy: one text in `shared/offduty.ts` (`POLICY`), used by the returns page, product pages, checkout, emails and chat. Edit it there only. Scrubs keep their own policy.
- Display names: `shared/names.ts` shortens supplier titles for display; originals stay in the data for URLs and orders. After new products arrive, rerun `npx tsx script/same-names.ts <products.json>` so names that match get a spec line (`nameTail`) telling them apart; it shows on the product page and in the bag, never on shop cards. Names stay fabric, style and pocket count only.
- Color never changes a price. `addPrice` on colors is forced to 0; sizes keep theirs.

## Digital & Print

- Catalog, prices, copy and disclaimer: `shared/digital.ts` (product ids 910001-910010). Server: `server/digital.ts` (files, downloads, planner, owner switches) and `server/print.ts` (Lulu, Printful, tracking). Pages: `client/src/pages/digital.tsx` under `/digital`.
- Hidden in production until the owner opens it in `/admin` > Digital & Print (or `DIGITAL_LIVE=1`). Each printed item has its own switch and starts off. Turn a printed kit on only after its proof is approved. Staging shows everything.
- Off means gone: 404, not in the menu, sitemap or checkout, and the server refuses to sell it.
- Kit files are encrypted in `digital-files/*.enc`. `DIGITAL_FILE_KEY` (Render only, never in the repo) opens them. To rotate it, encrypt the originals again with a new key, commit, then change the key on Render. Never commit the originals.
- Downloads: link is per order, 5 per file, 30 days. A buyer can renew three times, the owner any time from `/admin`.
- Shipping: clothing keeps its own rule and the $75 line counts clothing only. Downloads ship free. Printed items carry the flat charge in `SHIP`.
- Printer keys, set on Render: `LULU_CLIENT_KEY`, `LULU_CLIENT_SECRET`, `LULU_ENV` (`sandbox` or `live`), optional `LULU_KIT_SKU`; `PRINTFUL_API_KEY`. Without them, items wait as "To place" and are ordered by hand. Preview orders never reach a live printer.
- Webhooks: Lulu `/api/print/lulu` (signature checked), Printful `/api/print/printful/:sig` (signed address). Status is also checked every 20 minutes, so a missed webhook only delays tracking.
- If a printer refuses an order, the owner gets an email and the order shows the reason. Check the printer's site first, then use "Send to printer again".
- The All-Specialty Bundle (910004, $59) is the Med-Surg kit plus every specialty add-on, sold on this site only, never on Etsy. It reuses their files. When a new add-on ships, add its files, its key in `ALL.parts` and its name in `FILE_KIT`.
- Badge cards are ordered by hand at Scrub Pocket; print files are linked in `/admin`.
- Never seed reviews, never change the disclaimer wording, and never add a clinical value without its source on the page.
