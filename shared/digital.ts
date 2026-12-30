/** Veroluxus Digital & Print: the whole catalog, its prices and its wording. Shared by the pages, checkout and emails.
 *  These items never enter the `products` table, so the scrubs catalog, its prices and its shipping rules are untouched. */
import type { Meta, QA } from "./seo";

export const DIGITAL_MIN = 910001, DIGITAL_MAX = 910099;
export const isDept = (id: number) => id >= DIGITAL_MIN && id <= DIGITAL_MAX;
export const EDITION = "2027 Edition";
export const DISCLAIMER = "Veroluxus digital and print products are educational and organisational reference tools for licensed healthcare professionals and students. They are not medical advice and do not replace your facility's policies, clinical judgement, or current drug references. Always verify doses, ranges, and protocols against your employer's formulary and policy before acting. Reference values are sourced to published guidelines cited in the product.";
export const LICENSE = "Single-user license — print as many copies as you need for your own shifts. Please don't share the files; send your coworkers here instead.";
export const UPDATES = "Re-issued annually in a new edition. Digital buyers receive the current edition's updates free.";
export const CREDIBILITY = "Every range and algorithm is sourced to a published clinical guideline, cited on the card itself.";
export const DIGITAL_REFUND = "Downloads are delivered straight away, so they can't be returned. If a file won't open or downloads corrupted, we re-send or refund — no hassle.";
export const PRINT_REFUND = "If a printed item arrives damaged, misprinted or wrong, we replace it free.";
export const PREVIEW_NOTE = "Preview — watermark removed in download / print";
export const DL_LIMIT = 5, DL_DAYS = 30;

/** Who makes a printed item. Never shown to customers. */
export type Maker = "Lulu" | "Printful" | "ScrubPocket";
export type Comp = { supplier: Maker; sku: string; title: string; qty: number };
/** One thing you can put in the bag. `ship` is the delivery charge for each one, stated on the page. */
export type Offer = { v: number; key: string; kind: "digital" | "print"; label: string; name: string; price: number; files?: string[]; comps?: Comp[]; make?: string; ship?: number; max: number };
export type Inside = { t: string; n?: string; d: string };
export type Kit = {
  id: number; slug: string; code: string; title: string; h1: string; tagline: string; short: string; meta: string;
  hero: string; shots: { src: string; alt: string }[]; previews: { src: string; alt: string }[];
  insideNote: string; inside: Inside[]; offers: Offer[]; note?: string; clinical: boolean; brain: boolean; related: string[]; audience: string;
};

const shot = (f: string, alt: string) => ({ src: `/dp/${f}.webp`, alt });
const pv = (k: string, alts: string[]) => alts.map((alt, i) => ({ src: `/dp/${k}-p${i + 1}.webp`, alt }));
const kitPrint = (sku: string, title: string): Comp => ({ supplier: "Lulu", sku, title, qty: 1 });
const PAD: Comp = { supplier: "Printful", sku: "pad", title: "Report-Sheet Pad, 40 sheets, letter size", qty: 1 };
const CARD = (k: "vitals" | "labs" | "sbar", n: string): Comp => ({ supplier: "ScrubPocket", sku: k, title: `Badge card: ${n}`, qty: 1 });
const CARDS = [CARD("vitals", "Adult Vital Signs"), CARD("labs", "Electrolytes & Kidney"), CARD("sbar", "SBAR & Before You Call")];
export const SHIP = { kit: 13.74, pad: 6.49, cards: 1.99 };
const MADE_KIT = "Printed to order — produced in 3–5 business days, then shipped.";
const MADE_PAD = "Printed to order — produced in 4–7 business days, then shipped.";
const MADE_CARD = "Made to order — usually ships in 5–7 business days once your order is placed with the printer.";
export const PRINT_SPEC = "Full color on premium coated paper, 8.5 × 11 in, 60 pages, with a coil binding that lies flat and folds back on a clipboard.";

export const KITS: Kit[] = [
  {
    id: 910001, slug: "first-90-days-med-surg-shift-kit", code: "D1", audience: "New med-surg nurses",
    title: "First 90 Days: Med-Surg Shift Kit", h1: "First 90 Days: Med-Surg Shift Kit",
    tagline: "Walk in with a plan. Walk out on time.",
    short: "Report sheets, call scripts, charting phrases and a 12-week tracker for your first med-surg job.",
    meta: "60-page med-surg shift kit for new nurses: 4, 5 and 6-patient report sheets, SBAR scripts, 24 charting phrases, a 90-day tracker and badge cards. Download or printed.",
    hero: "d1-book",
    shots: [shot("d1-book", "First 90 Days Med-Surg Shift Kit with a coil binding, beside a stethoscope"), shot("d1-clip", "4-patient report sheet on a clipboard"), shot("d1-tablet", "The fillable report sheet open on a tablet, with sample entries typed in"), shot("d1-fan", "Pages from the kit: call scripts, dot phrases, a tracker week and the flip-schedule planner")],
    previews: pv("d1", ["4-patient report sheet", "5-patient med-surg timeline", "SBAR worksheet", "Call the Provider scripts 1 and 2", "Head-to-toe charting phrases", "Tracker, week 2", "Skills sign-off", "Badge cards, set 1", "Flip-schedule planner", "The sleep protocol"]),
    insideNote: "60 pages in six parts.",
    inside: [
      { t: "Report sheets", n: "9 pages", d: "Layouts for 4, 5 and 6 patients, each with a shift timeline for the back. Plus a single-patient deep sheet and the ten questions to ask in report." },
      { t: "SBAR and Call the Provider", n: "10 pages", d: "A worksheet, a worked example, a two-minute checklist, ten call scripts and an order read-back log." },
      { t: "Dot-phrase pack", n: "7 pages", d: "24 charting phrases you can adapt. The download adds a text file, so you can copy and paste." },
      { t: "90-day orientation tracker", n: "19 pages", d: "One page a week for 12 weeks, three skills pages with preceptor sign-offs, and day 30, 60 and 90 reviews." },
      { t: "Badge cards", n: "5 pages", d: "12 double-sided cards to print and cut. Every range carries its source." },
      { t: "Night-shift module", n: "4 pages", d: "A flip-schedule planner, a sleep protocol and a four-week log." },
    ],
    offers: [
      { v: 1, key: "d1", kind: "digital", label: "Download", name: "Download", price: 29, files: ["d1-digital.pdf", "d1-fill.pdf", "d1-dot-phrases.txt"], max: 1 },
      { v: 2, key: "p1", kind: "print", label: "Printed Edition", name: "Printed Edition", price: 74.99, comps: [kitPrint("d1", "First 90 Days: Med-Surg Shift Kit, Printed Edition")], make: MADE_KIT, ship: SHIP.kit, max: 4 },
      { v: 3, key: "bump", kind: "digital", label: "Download", name: "Download, added at checkout", price: 19, files: ["d1-digital.pdf", "d1-fill.pdf", "d1-dot-phrases.txt"], max: 1 },
    ],
    clinical: true, brain: true, related: ["all-specialty-bundle", "full-shift-bundle", "badge-cards"],
  },
  {
    id: 910002, slug: "er-add-on", code: "D2", audience: "Emergency nurses",
    title: "Emergency Add-On", h1: "Emergency Add-On",
    tagline: "Rooms turn over. Your sheet keeps up.",
    short: "Room-based report sheets, a resuscitation sheet, triage notes and six ER call scripts.",
    meta: "20-page ER add-on for nurses: four-room report sheet, resuscitation sheet, triage notes, six call scripts, 12 charting phrases and ER badge cards. Instant download.",
    hero: "er-clip",
    shots: [shot("er-clip", "Four-room ER report sheet on a clipboard"), shot("er-fan", "ER add-on pages fanned out"), shot("er-tablet", "Triage notes open on a tablet")],
    previews: pv("er", ["ER report sheet, four rooms", "Triage notes", "Admitted, still in the ER", "Chest pain and stroke scripts", "ER skills sign-off", "ER badge cards"]),
    insideNote: "20 pages. Works beside the Med-Surg Shift Kit or on its own.",
    inside: [
      { t: "ER sheets", n: "5 pages", d: "A four-room report sheet with its timeline, a resuscitation sheet, triage notes, and a sheet for admitted patients still waiting on a bed." },
      { t: "Call scripts", n: "3 pages", d: "Chest pain, stroke alert, sepsis time zero, breathing getting worse, handing off to the floor, and when someone isn't safe." },
      { t: "Dot phrases", n: "3 pages", d: "12 phrases for arrival, time-critical care and discharge. Text file included." },
      { t: "Skills and first 90 days", n: "3 pages", d: "Two sign-off pages for your preceptor and a ramp-up plan." },
      { t: "ER badge cards", n: "2 pages", d: "6 double-sided cards to print and cut, each with its source." },
    ],
    offers: [{ v: 1, key: "er", kind: "digital", label: "Download", name: "Download", price: 14, files: ["er-digital.pdf", "er-fill.pdf", "er-dot-phrases.txt"], max: 1 }],
    clinical: true, brain: true, related: ["all-specialty-bundle", "first-90-days-med-surg-shift-kit", "icu-add-on"],
  },
  {
    id: 910003, slug: "icu-add-on", code: "D2", audience: "Intensive care nurses",
    title: "ICU Add-On", h1: "ICU Add-On",
    tagline: "Two patients. A hundred numbers. One page each.",
    short: "Two-patient report, an hourly sheet, a line and ventilator check, and six ICU call scripts.",
    meta: "20-page ICU add-on for nurses: two-patient report and hourly sheets, drip, line and ventilator check, rounds goals, six call scripts and ICU badge cards. Instant download.",
    hero: "icu-clip",
    shots: [shot("icu-clip", "Two-patient ICU report sheet on a clipboard"), shot("icu-fan", "ICU add-on pages fanned out"), shot("icu-tablet", "The drips, lines and ventilator sheet open on a tablet")],
    previews: pv("icu", ["ICU report sheet, two patients", "ICU hourly sheet", "Drips, lines and ventilator", "Daily goals for rounds", "Pressure falling and ventilator scripts", "ICU badge cards"]),
    insideNote: "20 pages. Works beside the Med-Surg Shift Kit or on its own.",
    inside: [
      { t: "ICU sheets", n: "5 pages", d: "A two-patient report sheet with its hourly page, a one-to-one sheet, a drip, line and ventilator check, and daily goals for rounds." },
      { t: "Call scripts", n: "3 pages", d: "Pressure falling on a drip, ventilator problems, agitation, bleeding, neuro changes, and when the family needs a real conversation." },
      { t: "Dot phrases", n: "3 pages", d: "12 phrases for assessments, changes and transfers. Text file included." },
      { t: "Skills and first 90 days", n: "3 pages", d: "Two sign-off pages for your preceptor and a ramp-up plan." },
      { t: "ICU badge cards", n: "2 pages", d: "6 double-sided cards to print and cut, each with its source." },
    ],
    offers: [{ v: 1, key: "icu", kind: "digital", label: "Download", name: "Download", price: 14, files: ["icu-digital.pdf", "icu-fill.pdf", "icu-dot-phrases.txt"], max: 1 }],
    clinical: true, brain: true, related: ["all-specialty-bundle", "first-90-days-med-surg-shift-kit", "er-add-on"],
  },
  {
    id: 910004, slug: "all-specialty-bundle", code: "D3", audience: "Nurses who move between units",
    title: "All-Specialty Bundle", h1: "All-Specialty Bundle",
    tagline: "Med-surg, ER and ICU. One download.",
    short: "The full Med-Surg Shift Kit with the Emergency and ICU add-ons. Sold only here on our site.",
    meta: "The First 90 Days Med-Surg Shift Kit with the Emergency and ICU add-ons: 100 pages of report sheets, call scripts, charting phrases and badge cards. Instant download.",
    hero: "all-fan",
    shots: [shot("all-fan", "Covers of the Med-Surg Shift Kit, the Emergency Add-On and the ICU Add-On"), shot("d1-clip", "Med-Surg Shift Kit: 4-patient report sheet on a clipboard"), shot("er-clip", "Emergency Add-On: four-room report sheet on a clipboard"), shot("icu-clip", "ICU Add-On: two-patient report sheet on a clipboard")],
    previews: [["d1-p1", "Med-surg: 4-patient report sheet"], ["d1-p4", "Med-surg: call scripts 1 and 2"], ["er-p1", "ER: report sheet, four rooms"], ["er-p2", "ER: triage notes"], ["icu-p1", "ICU: report sheet, two patients"], ["icu-p2", "ICU: hourly sheet"]].map(([f, alt]) => shot(f, alt)),
    insideNote: "100 pages across three kits, each in its own files.",
    inside: [
      { t: "First 90 Days: Med-Surg Shift Kit", n: "60 pages · $29 alone", d: "Report sheets for 4, 5 and 6 patients, ten call scripts, 24 charting phrases, a 12-week tracker, 12 badge cards and the night-shift module." },
      { t: "Emergency Add-On", n: "20 pages · $14 alone", d: "Room-based report sheets, a resuscitation sheet, triage notes, six call scripts, 12 charting phrases and 6 badge cards." },
      { t: "ICU Add-On", n: "20 pages · $14 alone", d: "Two-patient and hourly sheets, a drip, line and ventilator check, six call scripts, 12 charting phrases and 6 badge cards." },
    ],
    offers: [{ v: 1, key: "all", kind: "digital", label: "Download", name: "Download", price: 59, files: ["d1", "er", "icu"].flatMap((k) => [`${k}-digital.pdf`, `${k}-fill.pdf`, `${k}-dot-phrases.txt`]), max: 1 }],
    clinical: true, brain: true, related: ["first-90-days-med-surg-shift-kit", "er-add-on", "icu-add-on"],
  },
  {
    id: 910005, slug: "specialty-badge-card-report-sheet-pack", code: "D4", audience: "Nurses who float",
    title: "Badge-Card and Report-Sheet Pack", h1: "Specialty Badge-Card and Report-Sheet Pack",
    tagline: "Just the sheets and cards, across three units.",
    short: "13 report sheets and 24 badge cards for med-surg, ER and ICU, without the rest of the kit.",
    meta: "13 nurse report sheets and 24 double-sided badge cards for med-surg, ER and ICU in one download. Printable and fillable PDF.",
    hero: "pack-fan",
    shots: [shot("pack-fan", "Med-surg, ER and ICU report sheets fanned out"), shot("pack-clip", "4-patient report sheet on a clipboard"), shot("pack-tablet", "The admitted, still in the ER sheet open on a tablet")],
    previews: pv("pack", ["4-patient report sheet", "6-patient report sheet", "ER report sheet", "ICU hourly sheet", "Med-surg badge cards", "ER badge cards"]),
    insideNote: "27 pages, all of it for use on shift.",
    inside: [
      { t: "Med-surg sheets", n: "7 pages", d: "4, 5 and 6-patient layouts with timelines, plus the single-patient deep sheet." },
      { t: "ER sheets", n: "4 pages", d: "Four-room report and timeline, triage notes, and patients waiting on a bed." },
      { t: "ICU sheets", n: "4 pages", d: "Two-patient report and hourly sheet, drip, line and ventilator check, and daily goals." },
      { t: "Badge cards", n: "8 pages", d: "24 double-sided cards: 12 med-surg, 6 ER, 6 ICU. Each carries its source." },
    ],
    note: "Already own the Med-Surg Shift Kit or an add-on? The sheets and cards for that specialty are the same ones. This pack is for people who only want the sheets and cards.",
    offers: [{ v: 1, key: "pack", kind: "digital", label: "Download", name: "Download", price: 19, files: ["pack-digital.pdf", "pack-fill.pdf"], max: 1 }],
    clinical: true, brain: true, related: ["first-90-days-med-surg-shift-kit", "report-sheet-pads", "badge-cards"],
  },
  {
    id: 910006, slug: "travel-nurse-career-kit", code: "D5", audience: "Travel nurses",
    title: "Travel-Nurse Career Kit", h1: "Travel-Nurse Career Kit",
    tagline: "Know what the contract says before you sign it.",
    short: "Resume templates, a contract checklist, a pay-package worksheet and a license tracker.",
    meta: "Travel nurse career kit: two Word resume templates, contract and agency checklists, an Excel pay-package worksheet and a license tracker. Instant download.",
    hero: "travel-tablet",
    shots: [shot("travel-tablet", "The pay-package worksheet open on a tablet"), shot("travel-clip", "Pay-package worksheet on a clipboard"), shot("travel-fan", "Resume template, contract checklist and license tracker pages")],
    previews: pv("travel", ["A travel resume, in one read", "Recruiter and agency, first call", "Contract checklist", "Pay-package worksheet", "Two offers, side by side", "License tracker"]),
    insideNote: "20 pages, plus two Word files and an Excel worksheet. No clinical content.",
    inside: [
      { t: "Resumes", n: "3 pages + 2 Word files", d: "A one-page guide and two editable templates: your first travel job, and experienced traveler." },
      { t: "Agencies and interviews", n: "3 pages", d: "What to ask the recruiter, what to ask the unit, and a log of where you've been submitted." },
      { t: "Contract checklist", n: "2 pages", d: "Money, time, rules and exits. Tick each one off before you sign." },
      { t: "Pay package", n: "3 pages + Excel", d: "A worksheet that does the math, a plain guide to stipends and tax homes, and two offers side by side." },
      { t: "Licenses, housing and the assignment", n: "5 pages", d: "License tracker, credential file, housing checks, first week, and whether to extend or go home." },
    ],
    note: "The tax and contract pages are general information, not tax or legal advice. Check your own situation with a professional.",
    offers: [{ v: 1, key: "travel", kind: "digital", label: "Download", name: "Download", price: 19, files: ["travel-digital.pdf", "travel-fill.pdf", "travel-resume-first-contract.docx", "travel-resume-experienced.docx", "travel-pay-package.xlsx"], max: 1 }],
    clinical: false, brain: false, related: ["first-90-days-med-surg-shift-kit", "er-add-on", "icu-add-on"],
  },
  {
    id: 910007, slug: "cna-healthcare-aide-shift-kit", code: "D6", audience: "CNAs and healthcare aides",
    title: "CNA / Healthcare Aide Shift Kit", h1: "CNA / Healthcare Aide Shift Kit",
    tagline: "Built for the people who see everyone first.",
    short: "Rounds sheets for 8, 10 or 12 people, vitals and intake logs, and words for telling the nurse.",
    meta: "60-page shift kit for CNAs and healthcare aides: report and rounds sheets for 8, 10 and 12 people, vitals and intake logs, aide cards. Download or printed.",
    hero: "cna-book",
    shots: [shot("cna-book", "CNA and Healthcare Aide Shift Kit with a coil binding"), shot("cna-clip", "8-person report sheet on a clipboard"), shot("cna-tablet", "One person, one page sheet open on a tablet"), shot("cna-fan", "Rounds, vitals and tell-the-nurse pages fanned out")],
    previews: pv("cna", ["8-person report sheet", "Daily care rounds", "Meals and fluids", "Intake and output, one shift", "Tell the nurse now", "Scripts 1 and 2", "Weeks 1 and 2", "Aide cards"]),
    insideNote: "60 pages in seven parts.",
    inside: [
      { t: "Report and rounds sheets", n: "9 pages", d: "Layouts for 8, 10 and 12 people, one page for one person, and ten things to ask in report." },
      { t: "Daily care rounds", n: "8 pages", d: "Daily care, bath and skin check, meals, turning, toileting, and an end-of-shift check." },
      { t: "Vitals and logs", n: "8 pages", d: "Vitals, intake and output, conversions, weight and bowel movement logs." },
      { t: "Tell the Nurse", n: "6 pages", d: "What can't wait, six scripts, and wording for charting what you saw." },
      { t: "Your first 90 days", n: "14 pages", d: "Two-week pages, four skills pages with sign-offs, and day 30, 60 and 90 reviews." },
      { t: "Aide cards and night module", n: "9 pages", d: "12 double-sided cards to print and cut, plus the flip planner, sleep protocol and log." },
    ],
    offers: [
      { v: 1, key: "cna", kind: "digital", label: "Download", name: "Download", price: 29, files: ["cna-digital.pdf", "cna-fill.pdf"], max: 1 },
      { v: 2, key: "p4", kind: "print", label: "Printed Edition", name: "Printed Edition", price: 74.99, comps: [kitPrint("cna", "CNA / Healthcare Aide Shift Kit, Printed Edition")], make: MADE_KIT, ship: SHIP.kit, max: 4 },
    ],
    clinical: true, brain: true, related: ["badge-cards", "report-sheet-pads", "first-90-days-med-surg-shift-kit"],
  },
  {
    id: 910008, slug: "report-sheet-pads", code: "P2", audience: "Every shift",
    title: "Report-Sheet Pad", h1: "Report-Sheet Pad",
    tagline: "Tear one off. Start your shift.",
    short: "40 tear-off sheets, letter size (8.5 × 11 in), printed with our 5-patient report sheet.",
    meta: "Nurse report-sheet pad: 40 letter-size (8.5 × 11 in) tear-off sheets with a 5-patient layout, printed to order. Shred after every shift.",
    hero: "pad",
    shots: [shot("pad", "Tear-off pad printed with the 5-patient report sheet"), shot("pad-clip", "The 5-patient sheet on a clipboard")],
    previews: [], insideNote: "40 letter-size sheets, one layout.",
    inside: [
      { t: "The sheet", n: "40 sheets", d: "Our 5-patient report layout: one band for each patient, with room for vitals, lines, labs and the plan." },
      { t: "The pad", d: "Letter size, 8.5 × 11 in, printed on one side, with a hard cardboard back. Sheets tear off one at a time." },
    ],
    offers: [{ v: 1, key: "p2", kind: "print", label: "One pad", name: "40 sheets, letter size", price: 24.99, comps: [PAD], make: MADE_PAD, ship: SHIP.pad, max: 4 }],
    clinical: false, brain: true, related: ["first-90-days-med-surg-shift-kit", "badge-cards", "full-shift-bundle"],
  },
  {
    id: 910009, slug: "badge-cards", code: "P3", audience: "On your badge reel",
    title: "Badge Cards", h1: "Laminated Badge Cards",
    tagline: "The numbers you look up most, behind your ID.",
    short: "Double-sided plastic cards: vital signs, electrolytes and kidney, SBAR and before you call.",
    meta: "Laminated nurse badge cards: adult vital signs, electrolytes and kidney labs, SBAR. Double-sided 30 mil plastic. One card or the set of three.",
    hero: "card-vitals",
    shots: [shot("card-vitals", "Adult Vital Signs badge card on a reel at a scrub pocket"), shot("cards-set", "Fronts and backs of all three badge cards"), shot("card-labs", "Electrolytes and Renal badge card on a reel"), shot("card-sbar", "SBAR in 60 Seconds badge card on a reel")],
    previews: [], insideNote: "Three cards, printed front and back.",
    inside: [
      { t: "Adult Vital Signs", d: "Usual adult ranges on the front. On the back, single readings that mean call early." },
      { t: "Electrolytes & Kidney", d: "Eight common values on the front, kidney labs and urine output on the back." },
      { t: "SBAR in 60 Seconds", d: "A fill-in script on the front, the before-you-call checklist on the back." },
      { t: "The card", d: "2⅛ × 3⅜ in, 30 mil plastic. Sits behind a standard ID badge." },
    ],
    offers: [
      { v: 4, key: "p3set", kind: "print", label: "Set of all three", name: "Set of 3", price: 24.99, comps: CARDS, make: MADE_CARD, ship: SHIP.cards, max: 4 },
      { v: 1, key: "p3", kind: "print", label: "Adult Vital Signs", name: "Adult Vital Signs", price: 14.99, comps: [CARDS[0]], make: MADE_CARD, ship: SHIP.cards, max: 4 },
      { v: 2, key: "p3", kind: "print", label: "Electrolytes & Kidney", name: "Electrolytes & Kidney", price: 14.99, comps: [CARDS[1]], make: MADE_CARD, ship: SHIP.cards, max: 4 },
      { v: 3, key: "p3", kind: "print", label: "SBAR & Before You Call", name: "SBAR & Before You Call", price: 14.99, comps: [CARDS[2]], make: MADE_CARD, ship: SHIP.cards, max: 4 },
    ],
    clinical: true, brain: false, related: ["first-90-days-med-surg-shift-kit", "report-sheet-pads", "full-shift-bundle"],
  },
  {
    id: 910010, slug: "full-shift-bundle", code: "B1", audience: "Gifts and first days",
    title: "The Full Shift Bundle", h1: "The Full Shift Bundle",
    tagline: "The printed kit, the pad and the cards.",
    short: "The printed Med-Surg Shift Kit, a report-sheet pad and the three-card set.",
    meta: "The Full Shift Bundle: printed First 90 Days Med-Surg Shift Kit, a 40-sheet report pad and three laminated badge cards, $99.",
    hero: "bundle",
    shots: [shot("bundle", "The printed kit, report-sheet pad and three badge cards together"), shot("d1-book", "Printed First 90 Days Med-Surg Shift Kit"), shot("pad", "Report-sheet pad"), shot("card-vitals", "Badge card on a reel")],
    previews: pv("d1", ["4-patient report sheet", "5-patient med-surg timeline", "SBAR worksheet", "Call the Provider scripts 1 and 2"]),
    insideNote: "Three printed items. They're made in different places, so they arrive in separate packages.",
    inside: [
      { t: "First 90 Days: Med-Surg Shift Kit, Printed Edition", n: "$74.99 on its own", d: PRINT_SPEC },
      { t: "Report-Sheet Pad", n: "$24.99 on its own", d: "40 letter-size tear-off sheets with the 5-patient layout." },
      { t: "Badge-card set", n: "$24.99 on its own", d: "Three double-sided plastic cards: vital signs, electrolytes and kidney, SBAR." },
    ],
    note: "$74.99 + $24.99 + $24.99 separately, which adds up to $124.97. The bundle is $99.",
    offers: [{ v: 1, key: "b1", kind: "print", label: "The bundle", name: "Printed kit, pad and 3 cards", price: 99, comps: [kitPrint("d1", "First 90 Days: Med-Surg Shift Kit, Printed Edition"), PAD, ...CARDS], make: "Printed to order — the kit is produced in 3–5 business days, the pad in 4–7, then each ships.", ship: Math.round((SHIP.kit + SHIP.pad + SHIP.cards) * 100) / 100, max: 4 }],
    clinical: true, brain: true, related: ["first-90-days-med-surg-shift-kit", "report-sheet-pads", "badge-cards"],
  },
];
export const kitBySlug = (s: string) => KITS.find((k) => k.slug === s);
export const kitById = (id: number) => KITS.find((k) => k.id === id);
export const offerOf = (id: number, v: number) => { const kit = kitById(id), offer = kit?.offers.find((o) => o.v === v); return kit && offer ? { kit, offer } : null; };
export const isDigitalItem = (id: number, v: number) => offerOf(id, v)?.offer.kind === "digital";
export const BUMP = { id: 910001, v: 3, price: 19 };
/** The bundle holds these same files, so neither the bag nor checkout lets someone pay for them twice. */
export const ALL = { id: 910004, parts: ["d1", "bump", "er", "icu"] };
export const inAll = (id: number, v: number) => ALL.parts.includes(offerOf(id, v)?.offer.key || "");
export const kitPath = (k: Kit) => `/digital/${k.slug}`;

/** What each file is, in the customer's words. */
export const FILES: Record<string, { name: string; note: string }> = {
  "digital.pdf": { name: "Printable PDF", note: "US Letter. Print at Actual size." },
  "fill.pdf": { name: "Fillable PDF", note: "Type into it on a computer, tablet or phone." },
  "dot-phrases.txt": { name: "Dot phrases, text file", note: "Copy and paste into your own notes." },
  "resume-first-contract.docx": { name: "Resume, first travel job", note: "Word document." },
  "resume-experienced.docx": { name: "Resume, experienced traveler", note: "Word document." },
  "pay-package.xlsx": { name: "Pay-package worksheet", note: "Excel, with the math built in." },
};
export const fileInfo = (f: string) => FILES[f.slice(f.indexOf("-") + 1)];

const FILE_KIT: Record<string, string> = { d1: "Med-Surg", er: "Emergency", icu: "ICU" };
/** File details for one purchase. When it spans several kits, each name says which kit it belongs to. */
export const filesInfo = (list: string[]) => {
  const kit = (f: string) => f.slice(0, f.indexOf("-")), many = new Set(list.map(kit)).size > 1;
  return list.map((f) => { const i = fileInfo(f); return { file: f, ...i, name: many ? `${FILE_KIT[kit(f)]}: ${i.name}` : i.name }; });
};

export const FAQ: QA[] = [
  { q: "When do my files arrive?", a: "Right after payment. The download buttons are on your confirmation page, and we email you a link to the same files. Each file can be downloaded 5 times over 30 days, and you can renew that yourself from the download page." },
  { q: "My email didn't arrive. What now?", a: "Check spam first. Then open Track order with your order number and email: your downloads are there too. Still stuck? Contact us and we'll sort it out." },
  { q: "How should I print the pages?", a: "Letter paper, Actual size, not Fit. Report sheets with a timeline print on both sides, flipped on the long edge. Badge cards look best on heavy paper, then laminated. Black and white works; nothing depends on color." },
  { q: "Can I use it on my phone at work?", a: "The PDFs open on a phone or tablet. Check your facility's phone and privacy rules first, and never enter anything that identifies a patient beyond initials." },
  { q: "How long do printed items take?", a: "Each one is printed to order. Printed kits are produced in 3–5 business days and pads in 4–7, then shipped. Badge cards ship in 5–7 business days once your order is placed with the printer. We email tracking for each package." },
  { q: "Do I get updates?", a: UPDATES },
  { q: "Can I share the files with my unit?", a: LICENSE },
  { q: "What if a file won't open?", a: DIGITAL_REFUND },
  { q: "What if a printed item arrives damaged?", a: `${PRINT_REFUND} Send us a photo and your order number.` },
  { q: "Is this medical advice?", a: "No. These are organizing and reference tools. They don't replace your facility's policies, your judgment or current drug references. Verify before you act." },
];

const S = " | Veroluxus";
const DIGITAL_META: Meta = { path: "/digital", title: `Nurse Shift Kits, Report Sheets & Badge Cards${S}`, description: "Shift kits for nurses and aides: report sheets, SBAR scripts, badge cards and a 90-day tracker. Download today or order it printed." };
export const FREE_META: Meta = { path: "/digital/free-resources", title: `Free Night-Shift Flip Planner${S}`, description: "A free one-page planner for switching between days and nights: sleep windows, light, naps and caffeine. Printable and fillable." };
export const DOWNLOADS_META: Meta = { path: "/downloads", noindex: true, title: `Your downloads${S}`, description: "Your downloads." };
type On = Record<string, boolean> | undefined;
/** Only what can be bought right now is ever shown: no "coming soon" pages, no prices for things we can't send. */
export const offersOn = (k: Kit, on: On) => k.offers.filter((o) => on?.[o.key] && o.key !== "bump");
export const kitsOn = (on: On) => KITS.filter((k) => offersOn(k, on).length);
export const printOn = (on: On) => KITS.some((k) => offersOn(k, on).some((o) => o.kind === "print"));
export const faqFor = (on: On) => FAQ.filter((f) => printOn(on) || !/printed item/.test(f.q));
export const deptMeta = (on: On): Meta => (printOn(on) ? DIGITAL_META : { ...DIGITAL_META, description: DIGITAL_META.description.replace("Download today or order it printed.", "Download and print today.") });
export const kitMeta = (k: Kit, on: On): Meta => ({ path: kitPath(k), title: `${k.h1}${S}`, description: offersOn(k, on).some((o) => o.kind === "print") ? k.meta : k.meta.replace("Download or printed.", "Instant download."), image: `/dp/${k.hero}.webp` });
/** What the browser is told: whether the department is open, and which offers can be bought right now. */
export type DigitalState = { live: boolean; on: Record<string, boolean> };
