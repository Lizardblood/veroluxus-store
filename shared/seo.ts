import { cleanName, nameNotes, nameTail } from "./names";
export { nameTail };
/** Shared by the browser app and the server renderer: size wording, page addresses, collections and page metadata.
 *  Everything here is customer-facing. Never mention suppliers, costs or logo pricing. */
export const SITE_NAME = "Veroluxus Scrubs";
export const SITE_ORIGIN = "https://www.veroluxus.com";

// ---------- Size wording: always 2X–14X, never 2XL–14XL (plain XL stays XL) ----------
export const prettySize = (s: string) => String(s ?? "").replace(/\b(\d{1,2})\s?XL\b/gi, "$1X");
/** "XXS (Chest 37 Inches ...)" -> "XXS" */
export const sizeName = (s: string) => prettySize(s).split("(")[0].replace(/\s+(length|chest)\b.*$/i, "").trim();
const LETTER = /^(XXS|XS|S|M|L|XL|\d{1,2}X)$/;
export function sizeRange(sizes: string[]): string {
  const n = sizes.map(sizeName);
  const a = n[0], b = n[n.length - 1];
  return a && b && a !== b && LETTER.test(a) && LETTER.test(b) ? `${a} to ${b}` : "";
}
/** Descriptions quote an old size range; show the range this product is really offered in. */
export function prettyText(t: string, range = "") {
  let s = String(t || "");
  if (range) s = s.replace(/\bXX?S\s*(?:to|-|–)\s*\d{1,2}\s?XL?\b/gi, range);
  return prettySize(s).replace(/\s+([.,;])/g, "$1").trim();
}

// ---------- Addresses ----------
export const slugify = (s: string) => {
  const w = s.toLowerCase().replace(/\([^)]*\)/g, " ").replace(/[’']/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
  let out = ""; for (const x of w) { if ((out + "-" + x).length > 72) break; out += (out ? "-" : "") + x; }
  return out || "item";
};
export const productPath = (p: { id: number; title: string }) => `/product/${p.id}/${slugify(p.title)}`;

// ---------- Collections ----------
export type QA = { q: string; a: string };
export type Collection = {
  slug: string; base: Record<string, string>; label: string; h1: string; title: string; description: string; intro: string;
  about: { h: string; p: string }[]; faq: QA[]; guides: string[]; related: string[];
};
const FINAL_SALE: QA = { q: "Can I return extended sizes?", a: "Sizes 4X and up are made to order, so they are final sale unless they arrive defective or are not what you ordered. Sizes up to 3X can be returned within 14 days of delivery if unworn and unwashed with tags." };
const TWO_X: QA = { q: "Is 2X the same as 2XL?", a: "Yes. We label extended sizes 2X, 3X and so on up to 14X. A 2X here is the size other stores may call 2XL or XXL. Use the body measurements on the product page to choose." };
const SHIP: QA = { q: "How much is shipping?", a: "Shipping within the United States is $5.95, and free on orders over $75. You get a tracking email as soon as your order ships." };

export const COLLECTIONS: Collection[] = [
  { slug: "scrub-sets", base: { category: "Scrub Sets" }, label: "Scrub sets", h1: "Scrub Sets", title: "Scrub Sets for Women & Men, XXS to 14X",
    description: "Matching scrub tops and pants in poplin, stretch and microfiber. Joggers, V-necks, mock wraps and prints, most styles XXS to 14X.",
    intro: "Matching top and pants, sold together in one size, one color and one price.",
    about: [
      { h: "What comes in a set", p: "Each set is one scrub top and one pair of scrub pants in the size and color you pick. The title of every style lists its neckline and pocket count, because that is the difference you notice on shift." },
      { h: "Set or separates?", p: "Top and pants in a set share one size. If your chest and hips fall in different rows of the size chart, buy a top and pants separately so each one fits." },
    ], faq: [TWO_X, FINAL_SALE, SHIP], guides: ["scrub-size-guide", "scrub-styles-explained"], related: ["jogger-scrubs", "scrub-tops", "scrub-pants"] },
  { slug: "scrub-tops", base: { category: "Tops" }, label: "Tops", h1: "Scrub Tops", title: "Scrub Tops: V-Neck, Mock Wrap & Printed",
    description: "V-neck, mock wrap, zip-front and printed scrub tops for women and men. Most styles run XXS to 14X in solids and prints.",
    intro: "V-necks, mock wraps, zip fronts and prints to pair with any scrub pant.",
    about: [
      { h: "Choosing a neckline", p: "A V-neck is the classic straight cut. A mock wrap crosses at the front for a shaped look without ties to manage. A front zip or snaps let you take the top off without pulling it over your head." },
      { h: "Check top length", p: "Tops get about half an inch longer with each size, from 27 inches in XXS to 35 inches in 12X on our standard chart." },
    ], faq: [TWO_X, FINAL_SALE, SHIP], guides: ["scrub-styles-explained", "scrub-size-guide"], related: ["scrub-pants", "printed-scrubs", "womens-scrubs"] },
  { slug: "scrub-pants", base: { category: "Pants" }, label: "Pants", h1: "Scrub Pants", title: "Scrub Pants: Joggers, Cargo & Straight Leg",
    description: "Scrub pants in jogger, cargo, straight and flare cuts. Poplin, stretch and microfiber, most styles XXS to 14X with drawstring or elastic waists.",
    intro: "Joggers, cargos, straight legs and flares, plus scrub skirts.",
    about: [
      { h: "Fit from the hip", p: "Choose scrub pants by your hip measurement rather than your waist, since most waists are elastic or drawstring." },
      { h: "Inseam", p: "On our standard set chart the inseam is 30 inches for XXS to M, 31 inches for L and XL, and 32 inches from 2X up. Some pants run differently, so check the chart on the style you like." },
    ], faq: [TWO_X, FINAL_SALE, SHIP], guides: ["scrub-size-guide", "scrub-styles-explained"], related: ["jogger-scrubs", "scrub-tops", "scrub-sets"] },
  { slug: "scrub-jackets", base: { category: "Jackets" }, label: "Jackets", h1: "Scrub Jackets", title: "Scrub Jackets & Warm-Ups for Nurses",
    description: "Scrub jackets with snaps or zip fronts, long or short sleeves and roomy pockets. Solids and prints, most styles XXS to 14X.",
    intro: "A layer for cold units, with snap or zip fronts and pockets you can reach.",
    about: [
      { h: "Layering over scrubs", p: "Our standard jacket chart uses the same chest measurements as our tops. If you plan to wear the jacket closed over a scrub top all shift, consider going up one size." },
      { h: "Cuffs", p: "Styles listed with a rib cuff have a knit band at the wrist that keeps sleeves in place. Straight cuffs are easier to push up." },
    ], faq: [TWO_X, FINAL_SALE, SHIP], guides: ["scrub-size-guide", "scrub-fabric-guide"], related: ["lab-coats", "scrub-sets", "scrub-tops"] },
  { slug: "lab-coats", base: { category: "Lab Coats" }, label: "Lab coats", h1: "Lab Coats", title: "Lab Coats for Women, Men & Kids, up to 14X",
    description: "Lab coats in poplin, twill and microfiber with snaps or buttons, knit cuffs and three-pocket styles. Women's, unisex and kids' cuts.",
    intro: "Poplin, twill and microfiber coats with snap or button fronts.",
    about: [
      { h: "Pick the details that matter", p: "Snap fronts open quickly. Rib or knit cuffs stay put over gloves. Side-access openings let you reach your scrub pockets without unbuttoning. No-pocket coats are there for workplaces that don't allow them." },
      { h: "General workwear", p: "These coats are professional apparel. They are not certified protective equipment." },
    ], faq: [{ q: "Do you have kids' lab coats?", a: "Yes. Children's lab coats come in poplin and twill, with snaps or buttons, for school science days and dress-up." }, TWO_X, SHIP], guides: ["lab-coat-buying-guide", "scrub-size-guide"], related: ["scrub-jackets", "kids-scrubs", "scrub-sets"] },
  { slug: "patient-gowns", base: { category: "Patient Wear" }, label: "Patient wear", h1: "Patient Gowns & Drapes", title: "Patient Gowns, XXS to 9X, & Exam Drapes",
    description: "Cloth patient gowns in sizes XXS to 9X, open front or back, in solids and prints. Plus mammography gowns, children's gowns and exam drapes.",
    intro: "Cloth gowns and drapes for clinics, home care and recovery at home. Most adult gowns come in XXS to 9X.",
    about: [
      { h: "Open front or open back", p: "Both are here, and the title of each gown says which one it is. Sleeves are half, three-quarter or full length. Most gowns have no pockets; one printed style has a chest pocket." },
      { h: "Sizes in inches", p: "On our standard adult gown chart, XXS is 37 inches at the chest and 39 inches long, 3X is 59 by 46, 5X is 66 by 48.5 and 9X is 83 by 49. A few styles measure slightly differently, so go by the size list on the product page." },
      { h: "Fabrics", p: "Poplin gowns are 65% polyester and 35% cotton. Microfiber gowns are 100% polyester. Stretch and microfiber stretch gowns add a little spandex for give." },
      { h: "Before you order", p: "Patient gowns are hygiene items and can't be returned once opened, so check the measurements on the product page first. They are general-use garments, not certified protective gowns." },
    ],
    faq: [
      { q: "Do you have plus size patient gowns?", a: "Yes. Most adult gowns go up to 9X, listed at 83 inches at the chest and 49 inches long. Extended sizes 4X and up are made to order and final sale." },
      { q: "How do the gowns close?", a: "They tie. Some styles are also listed with a Velcro option; if you need Velcro, tap “Need help?” before you order so we can confirm it for that gown." },
      { q: "Do you have gowns for children?", a: "Yes, two open-back styles that tie at two points, one solid and one printed. Each comes in two sizes: 33 inch chest by 26 inches long, and 41 inch chest by 35 inches long." },
      { q: "What sizes are the mammography gowns?", a: "They open at the front, tie closed and are 29 inches long, with a choice of a 50 inch or 80 inch chest." },
      SHIP,
    ], guides: ["scrub-fabric-guide"], related: ["plus-size-scrubs", "lab-coats", "scrub-caps"] },
  { slug: "nursing-dresses", base: { category: "Dresses" }, label: "Dresses", h1: "Nursing Dresses", title: "Nursing Scrub Dresses with Pockets",
    description: "Scrub dresses for nurses and clinic staff, with pockets, zip or V-neck styles and extended sizing.",
    intro: "Traditional nursing dresses for clinics, ceremonies and dress codes that call for one.",
    about: [{ h: "Fit", p: "Choose by chest measurement first, then check the listed length on the product page." }],
    faq: [TWO_X, SHIP], guides: ["scrub-size-guide"], related: ["womens-scrubs", "scrub-jackets"] },
  { slug: "aprons-chef-wear", base: { category: "Aprons & Chef" }, label: "Aprons & chef wear", h1: "Aprons & Chef Wear", title: "Aprons & Chef Wear for Food Service",
    description: "Aprons and chef wear for kitchens and food service teams. Shipped in the US, free over $75.",
    intro: "Work-ready aprons and kitchen wear.",
    about: [{ h: "Good to know", p: "Aprons are hygiene items and can't be returned once opened." }], faq: [SHIP], guides: ["scrub-fabric-guide"], related: ["barber-jackets-capes", "scrub-caps"] },
  { slug: "scrub-caps", base: { category: "More" }, label: "Scrub caps & extras", h1: "Scrub Caps & Accessories", title: "Scrub Caps, Bouffants & Accessories",
    description: "Scrub caps and bouffants in solid colors and prints, plus stethoscopes and shift accessories.",
    intro: "Caps in solids and prints, plus the small things a shift needs.",
    about: [{ h: "Tie-back or bouffant?", p: "A classic scrub cap sits close to the head. A bouffant has a fuller shape with more room for long or thick hair." }],
    faq: [SHIP], guides: ["scrub-fabric-guide"], related: ["scrub-sets", "printed-scrubs"] },
  { slug: "womens-scrubs", base: { audience: "Women" }, label: "Women", h1: "Women's Scrubs", title: "Women's Scrubs: Sets, Joggers & Tops, XXS to 14X",
    description: "Women's scrub sets, joggers, mock wrap tops, jackets and lab coats, tailored through the waist. Most styles XXS to 14X.",
    intro: "Tailored through the waist, in more sizes than most brands carry.",
    about: [
      { h: "Women's or unisex fit", p: "Women's styles are shaped through the waist. Unisex styles hang straighter and fit relaxed. If you like room to move, try a unisex cut in the same size." },
      { h: "Popular cuts", p: "Mock wrap tops give a fitted look. Jogger sets taper to a cuff at the ankle, so the hem stays off the floor." },
    ], faq: [TWO_X, FINAL_SALE, SHIP], guides: ["scrub-styles-explained", "scrub-size-guide"], related: ["jogger-scrubs", "plus-size-scrubs", "scrub-sets"] },
  { slug: "unisex-scrubs", base: { audience: "Unisex" }, label: "Unisex", h1: "Unisex & Men's Scrubs", title: "Men's & Unisex Scrubs, XXS to 14X",
    description: "Relaxed-fit unisex scrubs for men and women. Sets, V-neck tops, cargo pants, jackets and lab coats, most styles XXS to 14X.",
    intro: "Relaxed cuts for men and women, with straight lines and room through the chest.",
    about: [{ h: "How unisex sizes fit", p: "Unisex styles fit relaxed. Choose by chest for tops and hip for pants, and use the inches on the product page rather than your usual letter size." }],
    faq: [TWO_X, FINAL_SALE, SHIP], guides: ["scrub-size-guide", "scrub-fabric-guide"], related: ["scrub-sets", "scrub-pants", "lab-coats"] },
  { slug: "kids-scrubs", base: { audience: "Kids" }, label: "Kids", h1: "Kids' Scrubs & Lab Coats", title: "Kids' Scrubs & Lab Coats, 6 Months to 16 Years",
    description: "Real cloth scrub sets, jogger sets and lab coats for kids, most in sizes 6 months to 16 years. For career days, dress-up and little helpers.",
    intro: "Real scrubs and lab coats in children's sizes, most from 6 months to 16 years.",
    about: [
      { h: "Sizing for kids", p: "Children's sizes are listed by age in months and years. Between two sizes, choose the larger one." },
      { h: "What the sets are made of", p: "The poplin and printed sets are 65% polyester and 35% cotton. The microfiber jogger set is 100% polyester. The pull-on sets have a V-neck top with two lower pockets, and pants with an elastic waistband and one back pocket." },
      { h: "Lab coats", p: "Children's lab coats have full sleeves, one chest pocket and two lower pockets, with snaps or plastic buttons. Twill comes in white and black; poplin comes in many more colors." },
    ],
    faq: [
      { q: "Are these real scrubs or a costume?", a: "They are cloth scrubs with working pockets, cut in children's sizes. The one exception is the disposable lab coat, which is made from lightweight non-woven fabric and says so in its title." },
      { q: "What sizes do kids' scrubs come in?", a: "Most sets, tops, pants and lab coats come in 6, 12, 18 and 24 months, then 3, 4, 6, 8, 10, 12, 14 and 16 years. The printed set skips 4 years." },
      { q: "Can we match in the same color?", a: "Often. The children's poplin set comes in 36 solid colors, and many adult poplin sets come in the same color names. Compare the color list on both product pages before you order." },
      SHIP,
    ], guides: ["lab-coat-buying-guide"], related: ["lab-coats", "printed-scrubs"] },
  { slug: "stretch-scrubs", base: { fabric: "Stretch" }, label: "Stretch", h1: "Stretch Scrubs", title: "Stretch Scrubs That Move with You",
    description: "Stretch scrub sets, tops and pants. Most are a cotton, polyester and spandex blend. Joggers, cargos and V-necks in extended sizes.",
    intro: "Most of these are a soft cotton-rich blend: 60% cotton, 36% polyester, 4% spandex.",
    about: [{ h: "Who it suits", p: "Choose stretch if you bend, lift and kneel all day, or if stiff cotton blends bother you. The fabric line in each product's details gives its exact blend." }],
    faq: [{ q: "Are all your stretch scrubs the same fabric?", a: "No. Most are 60% cotton, 36% polyester and 4% spandex, and a few use other blends. The exact fabric is in the details on each product page." }, TWO_X, SHIP], guides: ["scrub-fabric-guide"], related: ["microfiber-scrubs", "jogger-scrubs", "poplin-scrubs"] },
  { slug: "microfiber-scrubs", base: { fabric: "Microfiber" }, label: "Microfiber", h1: "Microfiber Scrubs", title: "Microfiber Scrubs: Soft & Lightweight",
    description: "Lightweight microfiber scrubs in 100% polyester or 97% polyester with 3% spandex. Sets, joggers, jackets and lab coats.",
    intro: "Smooth, lightweight polyester. Styles named “microfiber stretch” add 3% spandex.",
    about: [{ h: "Two versions", p: "Plain microfiber is 100% polyester. Microfiber stretch is 97% polyester and 3% spandex for a little give. Both contain no cotton in most styles, so pick poplin or stretch if you prefer some cotton." }],
    faq: [TWO_X, SHIP], guides: ["scrub-fabric-guide"], related: ["stretch-scrubs", "scrub-sets", "lab-coats"] },
  { slug: "poplin-scrubs", base: { fabric: "Poplin" }, label: "Poplin", h1: "Poplin Scrubs", title: "Poplin Scrubs: Cotton-Blend Classics",
    description: "Classic poplin scrubs, mostly 65% polyester and 35% cotton. Crisp, breathable and available in up to 37 solid colors.",
    intro: "The classic scrub fabric: crisp, breathable and mostly 65% polyester, 35% cotton.",
    about: [{ h: "Sizing poplin", p: "Poplin is woven without stretch. If you are between two sizes on the chart, take the larger one." }],
    faq: [TWO_X, SHIP], guides: ["scrub-fabric-guide", "scrub-size-guide"], related: ["stretch-scrubs", "printed-scrubs", "scrub-sets"] },
  { slug: "printed-scrubs", base: { fabric: "Printed" }, label: "Printed", h1: "Printed Scrubs", title: "Printed Scrubs: Florals, Hearts & Fun Prints",
    description: "Printed scrub tops, sets and jackets in florals, hearts and playful patterns. Cotton-blend poplin, most styles XXS to 14X.",
    intro: "Florals, hearts, awareness ribbons and playful patterns on cotton-blend poplin.",
    about: [{ h: "Wearing prints", p: "If your unit allows only one patterned piece, pair a printed top or jacket with solid pants in one of the print's colors." }],
    faq: [TWO_X, SHIP], guides: ["scrub-styles-explained", "scrub-fabric-guide"], related: ["scrub-tops", "scrub-jackets", "kids-scrubs"] },
  { slug: "denim-scrubs", base: { fabric: "Denim" }, label: "Denim", h1: "Denim Scrubs", title: "Denim Scrubs in 100% Cotton",
    description: "Denim-look scrubs in 100% cotton for a workwear feel on shift.", intro: "100% cotton denim with scrub pockets and scrub comfort.",
    about: [{ h: "Before the first shift", p: "Wash denim separately the first few times. Dark cotton denim can release color." }], faq: [TWO_X, SHIP], guides: ["scrub-fabric-guide"], related: ["poplin-scrubs", "scrub-sets"] },
  { slug: "jogger-scrubs", base: { q: "jogger" }, label: "Joggers", h1: "Jogger Scrubs", title: "Jogger Scrubs & Jogger Scrub Sets",
    description: "Jogger scrub pants and jogger sets with tapered legs and cuffed ankles, in stretch, microfiber and poplin.",
    intro: "Tapered legs and cuffed ankles that keep the hem off the floor.",
    about: [
      { h: "Set or pants only", p: "You can buy joggers as a full set or as pants only. The first words of each title tell you which one you are looking at." },
      { h: "Fit", p: "Joggers follow the leg more closely than straight scrub pants. If you are between sizes, go up." },
    ], faq: [TWO_X, FINAL_SALE, SHIP], guides: ["scrub-styles-explained", "scrub-size-guide"], related: ["scrub-pants", "stretch-scrubs", "womens-scrubs"] },
  { slug: "plus-size-scrubs", base: { plus: "1" }, label: "Plus size", h1: "Plus Size Scrubs, 2X to 14X", title: "Plus Size Scrubs in 2X to 14X",
    description: "Plus size scrub sets, tops, pants, jackets and lab coats in 2X, 4X, 6X, 10X and up to 14X, with body measurements to 12X and fit checks for 13X and 14X.",
    intro: "Every style on this page is offered in 10X or larger, and many go to 14X.",
    about: [
      { h: "Measure before you order", p: "Sizes 4X and up are made to order and final sale. Compare your chest and hips with the size chart on the product page before you choose." },
      { h: "13X and 14X", p: "Our charts list body measurements up to 12X. For 13X or 14X, tap “Need help?” with your measurements and we'll confirm the fit before you order." },
      { h: "If a size costs more", p: "Some styles add a charge for larger sizes. When they do, the exact amount is shown on the size button before you add to your bag." },
    ], faq: [TWO_X, FINAL_SALE, { q: "What are the measurements for a 6X?", a: "On our standard scrub set chart a 6X fits a 62 to 65 inch chest and 64 to 67 inch hips. Always check the chart on the style you are buying." }], guides: ["plus-size-scrubs-guide", "scrub-size-guide"], related: ["scrub-sets", "womens-scrubs", "unisex-scrubs"] },
  { slug: "barber-jackets-capes", base: { q: "barber" }, label: "Barber & salon", h1: "Barber Jackets & Capes", title: "Barber Jackets & Capes, Jackets XXS to 14X",
    description: "Barber jackets in sizes XXS to 14X with zip or snap fronts, plus barber capes. Poplin, microfiber, stretch and denim for barbers and stylists.",
    intro: "Jackets and capes for barbers and stylists. Every jacket comes in XXS to 14X.",
    about: [
      { h: "Choosing a jacket", p: "Look at the front closure, sleeve and collar in the title. Sleeveless styles leave your arms free. Collarless styles sit flatter under a cape or apron." },
      { h: "Pockets and closures", p: "Collared jackets have two or three pockets and close with a zipper or snaps. Two styles have zippers on the lower pockets too. The sleeveless collarless jackets have two front pockets and snaps." },
      { h: "Jacket sizes in inches", p: "On our standard jacket chart an L fits a 39 to 41 inch chest, 3X fits 50 to 53, 6X fits 62 to 65 and 12X fits 86 to 89. The chart stops at 12X, so for 13X or 14X tap “Need help?” with your measurements before you order." },
      { h: "Cape sizes", p: "Capes come in three sizes. Poplin and microfiber capes measure 58 by 54, 60 by 57 or 58 by 39 inches. Stretch capes measure 58 by 50, 60 by 50 or 58 by 39 inches." },
    ],
    faq: [
      { q: "Do you have big and tall barber jackets?", a: "Every barber jacket comes in sizes up to 14X. Length grows with size: on most styles it runs from 29 inches in L to 35 inches in 12X. We don't have separate tall lengths." },
      { q: "Which fabric should I pick?", a: "Poplin is 65% polyester and 35% cotton and has the most colors. Microfiber is 100% polyester, and microfiber stretch adds 3% spandex. Stretch is a cotton, polyester and spandex blend. The denim jacket is 100% cotton." },
      TWO_X, FINAL_SALE, SHIP,
    ], guides: ["scrub-fabric-guide", "scrub-size-guide"], related: ["aprons-chef-wear", "microfiber-scrubs"] },
  { slug: "off-duty", base: { category: "Off-Duty" }, label: "Off-Duty", h1: "Off-Duty", title: "Off-Duty: Nurse Hoodies, Crewneck & Tees",
    description: "Heavyweight hoodies, a crewneck and oversized tees for nurses and caregivers after clock-out. Gold VL monogram, printed for you when you order.",
    intro: "Hoodies, a crewneck and oversized tees for the hours that are yours.",
    about: [
      { h: "Printed when you order", p: "Each piece is printed for you after you check out. The delivery estimate on the product page includes the time that takes." },
      { h: "Check the measurements first", p: "Off-Duty has its own size charts, and they differ from our scrubs. Compare the chart with a hoodie or tee you already like. Returns work differently too; the terms are on each product page." },
    ], faq: [SHIP], guides: [], related: ["scrub-sets", "scrub-jackets", "jogger-scrubs"] },
];
export const collectionBySlug = (s: string) => COLLECTIONS.find((c) => c.slug === s);
const FACETS = ["category", "audience", "fabric"] as const;
export const collectionFor = (k: string, v: string) => COLLECTIONS.find((c) => Object.keys(c.base).length === 1 && c.base[k] === v);

/** The one address for a set of filters: a collection page when a single filter is on, otherwise /shop?... */
export function shopHref(p: Record<string, string>) {
  const on = Object.entries(p).filter(([k, v]) => v && !["sort", "page"].includes(k));
  const c = on.length === 1 ? collectionFor(on[0][0], on[0][1]) : undefined;
  const qs = new URLSearchParams();
  if (!c) on.forEach(([k, v]) => qs.set(k, v));
  if (p.sort && p.sort !== "trending") qs.set("sort", p.sort);
  if (p.page && p.page !== "1") qs.set("page", p.page);
  const s = qs.toString();
  return (c ? `/collections/${c.slug}` : "/shop") + (s ? `?${s}` : "");
}
export const PRODUCT_PARAMS = ["q", "category", "audience", "fabric", "plus", "sort", "page"];
/** Query string for /api/products. The server preloads under this exact key. */
export function productsQs(p: Record<string, string>) {
  const qs = new URLSearchParams();
  for (const k of PRODUCT_PARAMS) if (p[k]) qs.set(k, p[k]);
  return qs.toString();
}
export const paramsOf = (search: string) => Object.fromEntries(new URLSearchParams(search)) as Record<string, string>;

// ---------- Page metadata ----------
export type Meta = { title: string; description: string; path: string; noindex?: boolean; image?: string };
const brand = (t: string) => `${t} | ${SITE_NAME}`;
const cut = (s: string, n: number) => { const t = s.replace(/\s+/g, " ").trim(); if (t.length <= n) return t; return t.slice(0, n + 1).replace(/[\s,;:&–-]+\S*$/, ""); };

export const HOME_META: Meta = { path: "/", title: "Medical Scrubs, Scrub Sets & Lab Coats, XXS to 14X | Veroluxus Scrubs",
  description: "Premium medical scrubs, jogger sets, lab coats and nursing uniforms in poplin, stretch and microfiber. Sizes XXS to 14X. Free US shipping over $75." };

export function shopMeta(params: Record<string, string>, c?: Collection): Meta {
  const page = Math.max(1, Number(params.page) || 1);
  const suffix = page > 1 ? `, page ${page}` : "";
  const pq = page > 1 ? `?page=${page}` : "";
  if (c) return { path: `/collections/${c.slug}${pq}`, title: brand(c.title + suffix), description: c.description + (page > 1 ? ` Page ${page}.` : "") };
  const filtered = ["q", "plus", ...FACETS].some((k) => params[k]);
  return { path: `/shop${filtered ? "" : pq}`, noindex: filtered || undefined, title: brand(filtered ? `${params.q ? `Search: ${cut(params.q, 40)}` : "Filtered scrubs"}` : `Shop All Medical Scrubs & Uniforms${suffix}`),
    description: `Every Veroluxus style in one place: scrub sets, tops, pants, jackets and lab coats in sizes XXS to 14X.${page > 1 ? ` Page ${page}.` : ""}` };
}

type P = { id: number; title: string; category: string; audience: string; fabric: string; price: number; image: string; choices?: { name: string; values: { v: string }[] }[]; details?: { features: string[] } | null };
export const tidyTitle = (t: string) => t.replace(/\s*\(([^)]*)\)/g, " ($1)").replace(/\s+([,-])\s*/g, (_, x) => (x === "," ? ", " : " - ")).replace(/([a-z])- /g, "$1 - ").replace(/\s+/g, " ").replace(/[\s,-]+$/, "").trim();
/** The supplier runs pocket lists together ("6-Pocket Pant 2 side pockets 2 Back pockets"). For display only: links, orders and the API keep the original. */
const NINE = /^Poplin Women's Jogger Scrub Set - 9 Pockets, Half Sleeves/;
/** Pocket lines read alike everywhere. On the 9-pocket set the breakdown lives here instead of in its name. Display only. */
/** Anything the spec line says that the details list doesn't already. */
const tailNotes = (title: string) => { const said = nameNotes(title).join(" | ").toLowerCase(); return nameTail(title).split(", ").filter((x) => x && !/^style \d|^\d+-pocket top/i.test(x) && !said.includes(x.toLowerCase())).map((x) => x.replace(/^(\d+) (cargo|back|side)$/i, (_, n, k) => `${n} ${k} pocket${+n > 1 ? "s" : ""}`)); };
export const tidyFeatures = (title: string, f: string[]) => {
  const even = f.map((x) => x.replace(/^(\d+) (Chest|Lower|Side|Back|Cargo|Coin|Front|Inner)( Pockets?)?/i, (m) => m.toLowerCase()));
  return NINE.test(title) ? ["9 pockets in all", "Top, 3 pockets: 1 chest, 2 lower", "Pants, 6 pockets: 2 side, 2 back, 2 cargo", ...even.filter((x) => !/^\d+ \w+ pockets?$/.test(x))] : cleanName(title) ? [...nameNotes(title), ...tailNotes(title), ...even.filter((x) => !nameNotes(title).some((n) => n.toLowerCase() === x.toLowerCase()) && !/^(\d+ \w+ pockets?|full sleeves?|half sleeves?)$/i.test(x))] : even;
};
export const showTitle = (t: string) => NINE.test(t) ? "Poplin Women's Jogger Scrub Set — 9 Pockets" : cleanName(t) || tidyTitle(t);
/** The same clean name everywhere people and search engines read it. */
export const plainTitle = showTitle;
const searchTitle = (raw: string) => { const t = plainTitle(raw); return t.length <= 120 ? t : cut(t.replace(/\s*\(\s*/g, ", ").replace(/\s*\)/g, ""), 120); };
export function productMeta(p: P): Meta {
  const sizes = p.choices?.find((c) => c.name === "Size")?.values.map((v) => v.v) || [];
  const colors = p.choices?.find((c) => c.name === "Color")?.values.length || 0;
  const range = sizeRange(sizes);
  const bits = [colors > 1 ? `${colors} colors` : "", range ? `sizes ${range}` : ""].filter(Boolean).join(", ");
  return { path: productPath(p), image: p.image, title: brand(searchTitle(p.title)),
    description: cut(`${searchTitle(p.title)}.${nameTail(p.title) ? ` ${nameTail(p.title)}.` : ""}${bits ? ` ${bits[0].toUpperCase() + bits.slice(1)}.` : ""} From $${p.price.toFixed(2)}, free US shipping over $75.`, 200) };
}
/** Customer-care inbox: shown on the site, used for replies, and copied on order and support emails. */
export const CARE_EMAIL = "veroluxus.scrubs@gmail.com";
/** Women's 9-pocket poplin jogger set, the product our ads feature. */
export const LOGO_COPY_PRODUCT = 9879602725146;
export const STATIC_META: Record<string, Meta> = {
  "/contact": { path: "/contact", title: brand("Contact Us"), description: "Email Veroluxus Scrubs customer care about sizing, orders, returns or anything else. We reply within 1 business day." },
  "/staff": { path: "/staff", noindex: true, title: brand("Staff sign-in"), description: "Staff sign-in." },
  "/policies": { path: "/policies", title: brand("Shipping & Sizing"), description: "US shipping costs and times, how our XXS to 14X sizing works, and how to get help choosing a size." },
  "/returns": { path: "/returns", title: brand("Return & Refund Policy"), description: "Return unworn scrubs within 14 days of delivery. How to start a return or exchange, final sale items, fees and refund timing." },
  "/terms": { path: "/terms", title: brand("Terms of Use"), description: "The terms that apply when you order from Veroluxus Scrubs: pricing, payment, shipping, returns, final sale sizes and site use." },
  "/privacy": { path: "/privacy", title: brand("Privacy Policy"), description: "What information Veroluxus Scrubs collects, how it is used, and your privacy choices." },
  "/track": { path: "/track", title: brand("Track Your Order"), description: "Check the status of your Veroluxus order with your order number and email." },
  "/guides": { path: "/guides", title: brand("Scrub Buying Guides"), description: "Practical guides to scrub sizing, fabrics, styles and lab coats, written from the measurements and materials in our own catalog." },
  "/checkout": { path: "/checkout", noindex: true, title: brand("Checkout"), description: "Secure checkout." },
  "/admin": { path: "/admin", noindex: true, title: brand("Owner dashboard"), description: "Owner sign-in." },
};
export const NOT_FOUND_META: Meta = { path: "/", noindex: true, title: brand("Page not found"), description: "This page isn't available." };
