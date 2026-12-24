/** Buying guides. Facts come from the live catalog and store policies only. Keep claims checkable. */
import type { QA } from "./seo";
export type Block = { h?: string; p?: string[]; list?: string[]; table?: { head: string[]; rows: string[][]; note?: string } };
export type Guide = { slug: string; title: string; h1: string; description: string; answer: string; updated: string; published?: string; blocks: Block[]; faq: QA[]; collections: string[] };

const SET_CHART = [
  ["XXS", "29–31", "27", "30–33", "30"], ["XS", "32–33", "27.5", "34–35", "30"], ["S", "34–35", "28", "36–37", "30"], ["M", "36–38", "28.5", "38–40", "30"],
  ["L", "39–41", "29", "41–43", "31"], ["XL", "42–45", "29.5", "44–47", "31"], ["2X", "46–49", "30", "48–51", "32"], ["3X", "50–53", "30.5", "52–56", "32"],
  ["4X", "54–57", "31", "56–59", "32"], ["5X", "58–61", "31.5", "60–63", "32"], ["6X", "62–65", "32", "64–67", "32"], ["7X", "66–69", "32.5", "68–71", "32"],
  ["8X", "70–73", "33", "72–75", "32"], ["9X", "74–77", "33.5", "77–78", "32"], ["10X", "78–81", "34", "81–82", "32"], ["11X", "82–85", "34.5", "85–86", "32"], ["12X", "86–89", "35", "89–90", "32"],
];
const BIGGEST = ["13X", "14X"].map((s) => [s, "Ask us", "Ask us", "Ask us", "Ask us"]);
const HEAD = ["Size", "Chest (in)", "Top length (in)", "Hip (in)", "Inseam (in)"];

export const GUIDES: Guide[] = [
  { slug: "scrub-size-guide", h1: "Scrub Size Guide: XXS to 14X in Inches", title: "Scrub Size Chart & Guide, XXS to 14X", updated: "2026-12-22",
    description: "Scrub size chart in inches from XXS to 12X, with chest, hip, top length and inseam. How to measure, and what to do between sizes.",
    answer: "Choose a scrub top by your chest and scrub pants by your hips, both measured in inches at the fullest point. On our standard set chart a Medium fits a 36–38 inch chest and 38–40 inch hips, and a 2X fits a 46–49 inch chest and 48–51 inch hips.",
    blocks: [
      { h: "Standard scrub set size chart", p: ["These are body measurements, not the measurements of the garment. This is the chart used by most of our sets. Some styles have their own, so check the product page before you order."], table: { head: HEAD, rows: [...SET_CHART, ...BIGGEST], note: "Many styles come in 13X and 14X, but the supplier prints no measurements for them. Send us your measurements in chat and we'll confirm the fit first." } },
      { h: "How to measure", list: ["Chest: wrap a soft tape around the fullest part, under your arms, and keep it level.", "Hips: stand with your feet together and measure around the fullest part, not the waistband.", "Inseam: measure pants that already fit you, from the crotch seam to the hem.", "Measure over thin clothing, and write the numbers down before you look at the chart."] },
      { h: "When your top and bottom sizes differ", p: ["A set comes in one size for both pieces. If your chest is in one row and your hips are in another, buy a top and pants separately. If you still want a set, choose the larger of the two sizes."] },
      { h: "2X or 2XL?", p: ["They mean the same thing. We write every extended size as 2X, 3X and so on up to 14X. XL is still XL."] },
    ],
    faq: [
      { q: "Should I size up in scrubs?", a: "Size up if you are between two rows on the chart, especially in poplin, which has no stretch. Unisex styles already fit relaxed." },
      { q: "What size scrubs fit a 50 inch chest?", a: "On our standard chart a 50 to 53 inch chest is a 3X." },
      { q: "Can I exchange for a different size?", a: "Sizes up to 3X can be exchanged within 14 days of delivery if unworn and unwashed with tags. Sizes 4X and up are made to order and final sale." },
    ], collections: ["scrub-sets", "plus-size-scrubs", "scrub-pants"] },
  { slug: "scrub-fabric-guide", h1: "Scrub Fabric Guide: Poplin, Stretch or Microfiber?", title: "Scrub Fabrics Compared: Poplin, Stretch, Microfiber", updated: "2026-12-22",
    description: "Poplin, stretch and microfiber scrubs compared by fabric content, stretch and feel, using the blends in our own catalog.",
    answer: "Choose poplin for a crisp cotton blend with no stretch, stretch for a cotton-rich fabric that moves with you, and microfiber for a smooth, light polyester. The exact blend is listed in the details of each product.",
    blocks: [
      { h: "The blends we carry", table: { head: ["Fabric", "Usual blend in our catalog", "Stretch", "Choose it if"], rows: [
        ["Poplin", "65% polyester, 35% cotton", "None", "You like a crisp, classic scrub"],
        ["Stretch", "60% cotton, 36% polyester, 4% spandex", "Yes", "You bend and lift all day and want cotton"],
        ["Microfiber", "100% polyester", "Little", "You want something smooth and light"],
        ["Microfiber stretch", "97% polyester, 3% spandex", "Some", "You want light fabric with some give"],
        ["Denim", "100% cotton", "None", "You want a sturdy workwear look"],
      ], note: "A few styles use other blends. The product page is always the final word." } },
      { h: "If you run warm", p: ["Fabrics with more cotton absorb moisture, while polyester microfiber is thinner and lighter. People differ on which feels cooler, so try one of each before you fill a week's rotation."] },
      { h: "Sizing by fabric", p: ["Fabric without spandex will not give at the chest or hips. Between sizes in poplin or denim, go up."] },
      { h: "Looking after them", p: ["Follow the care notes on the garment. Washing dark colors separately at first and skipping very high dryer heat helps blends with spandex keep their shape."] },
    ],
    faq: [
      { q: "Which scrubs have the most cotton?", a: "Among our scrub fabrics, denim styles are 100% cotton and most stretch styles are 60% cotton. Most poplin is 35% cotton." },
      { q: "Do microfiber scrubs contain cotton?", a: "Most of ours do not. They are 100% polyester, or 97% polyester with 3% spandex. A few styles use other blends, so check the details." },
    ], collections: ["poplin-scrubs", "stretch-scrubs", "microfiber-scrubs"] },
  { slug: "plus-size-scrubs-guide", h1: "Plus Size Scrubs: Choosing from 2X to 14X", title: "Plus Size Scrubs Guide: 2X to 14X Measurements", updated: "2026-12-22",
    description: "Chest and hip measurements for 2X to 12X scrubs, how 13X and 14X work, and what final sale means before you order extended sizes.",
    answer: "Our plus size scrubs run from 2X to 14X. A 4X fits a 54–57 inch chest and 56–59 inch hips, and a 10X fits a 78–81 inch chest and 81–82 inch hips. Sizes 4X and up are made to order and final sale, so measure first.",
    blocks: [
      { h: "2X to 14X measurements", table: { head: HEAD, rows: [...SET_CHART.slice(6), ...BIGGEST], note: "Standard set chart, body measurements in inches. Some styles stop at 9X or 12X, so check the size buttons." } },
      { h: "Ordering 13X or 14X", p: ["Many styles offer 13X and 14X, but the printed measurements stop at 12X. Before you order either one, tap “Need help?” and send your chest and hip measurements along with the style you like."] },
      { h: "Why 4X and up are final sale", p: ["These sizes are cut to order for you, so they can't go back on a shelf. If yours arrives damaged, defective or in the wrong size or color, tell us within 7 days of delivery with photos and we'll replace or refund it."] },
      { h: "Choosing a cut", list: ["Unisex tops hang straight and leave more ease at the waist.", "Women's styles are shaped at the waist, so match your chest first and look at the photos for the cut.", "If your hips and chest are more than one row apart, order separates."] },
    ],
    faq: [
      { q: "Do plus size scrubs cost more?", a: "Some styles add a charge for larger sizes. If so, the amount is shown on the size button before you add the item to your bag." },
      { q: "What is the largest scrub size you sell?", a: "14X, on many of our sets, tops, pants, jackets and lab coats." },
    ], collections: ["plus-size-scrubs", "unisex-scrubs", "scrub-jackets"] },
  { slug: "lab-coat-buying-guide", h1: "How to Choose a Lab Coat", title: "How to Choose a Lab Coat: Fabric, Cuffs & Closures", updated: "2026-12-22",
    description: "Poplin, twill or microfiber, snaps or buttons, knit cuffs, side access and pockets: how to choose a lab coat for school, clinic or lab.",
    answer: "Decide on three things: fabric (poplin is lighter, twill has a denser weave, microfiber is smooth), closure (snaps open faster than buttons) and cuffs (knit cuffs hold the sleeve at the wrist). Then choose your size by chest.",
    blocks: [
      { h: "Fabric", list: ["Poplin: a lighter plain weave and the widest choice in our range.", "Twill: a denser diagonal weave with a more structured look.", "Microfiber: smooth polyester with a soft drape.", "Disposable: single-use coats for visitors and short tasks."] },
      { h: "Details in the title", table: { head: ["You'll see", "What it means"], rows: [
        ["Snap buttons", "Press closures that open quickly"], ["Covered placket", "Fabric hides the snaps for a clean front"], ["Rib or knit cuff", "A stretch band at the wrist"],
        ["Side access opening", "A slit to reach your scrub or trouser pockets"], ["No pocket", "For workplaces that don't allow pockets"], ["Consultation coat", "A dressier cut for meeting patients"]] } },
      { h: "Check your workplace rules", p: ["Schools and labs often set rules on length, cuffs, pockets and flame resistance. Our coats are general professional apparel. They are not certified protective equipment and are not sold as flame resistant."] },
    ],
    faq: [
      { q: "Should a lab coat be bigger than my scrub size?", a: "It should close comfortably over what you wear underneath. If your chest is at the top of a size range or you wear layers, go up one size." },
      { q: "Do you sell children's lab coats?", a: "Yes, in poplin and twill with snaps or buttons, plus a disposable style." },
    ], collections: ["lab-coats", "scrub-jackets", "kids-scrubs"] },
  { slug: "scrub-styles-explained", h1: "Scrub Styles Explained: V-Neck, Mock Wrap, Jogger and Cargo", title: "Scrub Styles Explained: Necklines, Pants & Pockets", updated: "2026-12-22",
    description: "V-neck or mock wrap, jogger or straight leg, and how many pockets you need. A plain-language guide to scrub styles.",
    answer: "V-neck tops are the straight, classic cut. Mock wraps cross at the front and look more fitted. Joggers taper to a cuff at the ankle, straight legs suit any shoe, and cargo pants add pockets on the thigh.",
    blocks: [
      { h: "Tops", list: ["V-neck: simple, easy to layer and the widest choice of colors.", "Mock wrap: a crossed front that shapes the waist. Nothing to tie.", "Zip or snap front: comes off without going over your head."] },
      { h: "Pants", list: ["Jogger: tapered with a cuff, so the hem stays clear of the floor.", "Straight leg: room at the knee and ankle.", "Flare: fitted at the thigh and wider at the hem.", "Cargo: extra pockets on the side of the leg."] },
      { h: "Counting pockets", p: ["Titles give the pocket count for each piece. In “top 3, pants 6”, look at where they are: pencil slots, chest pockets, side pockets and cargo pockets are used in different ways. Think about what you carry before choosing the highest number."] },
      { h: "Solids and prints", p: ["Many workplaces assign a color to each role. Check your dress code before you order prints or a new color."] },
    ],
    faq: [
      { q: "Are jogger scrubs professional?", a: "Many workplaces allow them, but dress codes differ. Ask your manager if your unit specifies straight-leg pants." },
      { q: "What is a mock wrap scrub top?", a: "It is a top with a crossed front that looks wrapped but is sewn in place, so there is nothing to tie or adjust." },
    ], collections: ["scrub-tops", "jogger-scrubs", "scrub-sets"] },
];
export const guideBySlug = (s: string) => GUIDES.find((g) => g.slug === s);
export const guideMeta = (g: Guide) => ({ path: `/guides/${g.slug}`, title: `${g.title} | Veroluxus Scrubs`, description: g.description });
