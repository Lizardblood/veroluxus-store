/** Clean display names for the scrubs catalog. The supplier's own names stay on links, orders and the API; shoppers read these.
 *  A name says what it is and how many pockets it has. Everything else it used to carry goes to the product details. */
import SAME from "./same-names.json";
const NUM: Record<string, string> = { no: "0", without: "0" };
/** Small spelling and wording repairs before reading a name. */
const repair = (t: string) => t.replace(/[’`]/g, "'").replace(/–/g, "-").replace(/\bpkts?\b/gi, "pocket").replace(/drawtsring/gi, "drawstring").replace(/matchng/gi, "matching").replace(/\bboder\b/gi, "border").replace(/pantes/gi, "pant").replace(/backgroud/gi, "background")
  .replace(/TopHalf/g, "Top Half").replace(/lab\s?coat/gi, "Lab Coat").replace(/v[\s-]neck/gi, "V-Neck").replace(/round[\s-]+neck/gi, "Round-Neck").replace(/\bA_ set/g, "Set").replace(/SunFlower/g, "Sunflower").replace(/Mint Leave\b/g, "Mint Leaf").replace(/STETHESCOPE/gi, "Stethoscope").replace(/boot\s?cut/gi, "bootcut").replace(/\s+/g, " ").trim();
const LOW = new Set(["and", "with", "in", "of", "the", "for", "or", "on"]);
const caps = (s: string) => s.toLowerCase().split(/\s+/).filter(Boolean).map((w, i) => (i && LOW.has(w) ? w : w.replace(/(^|[-/(])([a-z])/g, (_, a, b) => a + b.toUpperCase()))).join(" ");
const plural = (n: string) => (n === "0" ? "No Pockets" : `${n} Pocket${n === "1" ? "" : "s"}`);

type Read = { name: string; extras: string[]; notes: string[] };
const memo = new Map<string, Read | null>();
function read(raw: string): Read | null {
  if (memo.has(raw)) return memo.get(raw)!;
  const out = parse(raw); memo.set(raw, out); return out;
}
function parse(raw: string): Read | null {
  const t = repair(raw), l = t.toLowerCase(), has = (r: RegExp) => r.test(l);
  const cloth = l.replace(/twill (drawstring|\(?white)|\(twill white\)|white twill/g, "");
  const fabric = /interlock/.test(cloth) ? "Interlock Stretch" : /microfiber/.test(cloth) ? (/stretch/.test(cloth) ? "Microfiber Stretch" : "Microfiber") : /french terry/.test(cloth) ? "French Terry" : /memory fabric/.test(cloth) ? "Memory Fabric" : /stretch/.test(cloth) ? "Stretch" : /denim/.test(cloth) ? "Denim" : /twill/.test(cloth) ? "Twill" : /poplin/.test(cloth) ? "Poplin" : /^cotton/.test(cloth) ? "Cotton" : "";
  const who = has(/child|kids/) ? "Kids'" : has(/unisex/) ? "Unisex" : has(/\b(ladies|women'?s?|woman'?s?)\b/) ? "Women's" : has(/\bmen'?s?\b/) ? "Men's" : "";
  const set = has(/\bset\b/), skirt = has(/skirt/), dress = has(/dress\b/);
  const noun = has(/gait belt/) ? "Gait Belt" : has(/^polyester belt$/) ? "Polyester Belt" : has(/aneroid/) ? "Aneroid Cuff" : has(/dual head/) ? "Dual-Head Stethoscope" : has(/drape/) ? "Exam Drape" : has(/apron bib/) ? "Bib Apron" : has(/waist apron/) ? "Waist Apron" : has(/full-zip hoodie/) ? "Full-Zip Hoodie" : has(/\bshort with/) ? "Shorts" : has(/printed cap/) ? "Scrub Cap"
    : has(/bouffant/) ? "Bouffant Scrub Cap" : has(/scrub caps?\b/) ? "Scrub Cap" : has(/barber cape/) ? "Barber Cape" : has(/chef coat/) ? "Chef Coat" : has(/cobbler apron/) ? "Cobbler Apron" : has(/butcher/) ? "Butcher's Wrap"
    : has(/varsity/) ? "Varsity Jacket" : has(/polo/) ? "Polo Shirt" : has(/t-shirt/) ? "T-Shirt" : has(/mammography/) ? "Mammography Gown" : has(/doctor gown/) ? "Doctor Gown" : has(/gowns?\b/) ? "Patient Gown"
    : dress ? "Nursing Dress" : has(/barber/) ? (set ? "Barber Set" : "Barber Jacket") : skirt ? (set ? "Skirt Scrub Set" : "Skirt") : set ? "Scrub Set" : has(/lab coat/) ? (has(/consultation/) ? "Consultation Lab Coat" : "Lab Coat")
    : has(/vest/) ? "Scrub Vest" : has(/jacket/) ? "Scrub Jacket" : has(/bermuda/) ? "Bermuda Shorts" : has(/skater/) ? "Skater Shorts" : has(/capri/) ? "Capri Pants" : has(/\btop\b/) ? "Scrub Top" : has(/\bpants?\b/) ? "Scrub Pants" : has(/\bshirt\b/) ? "Shirt" : "";
  if (!noun) return null;
  // The print's own name, wherever it sits in the title.
  let print = "";
  if (has(/print/)) {
    const m = t.match(/^(.*?)\s*\b(?:digital |classical )?print(?:s|ed)?\b/i);
    if (m && !/multiple prints?/i.test(t)) print = m[1].replace(/^.*\b(?:with|in)\b(?! (?:pink|black|blue|grey|red|beige|green|white|yellow)\b[^]*(?:background|classical))/i, (x) => (/^(blue with|red and)/i.test(x) ? x : ""))
      .replace(/\b(interlock stretch|microfiber|stretchable|stretch|poplin|unisex|ladies|women'?s?|woman'?s|scrub (jacket|top|set|life)|printed|new|children'?s?|kids)\b/gi, (x) => (/scrub life/i.test(x) ? x : " ")).replace(/\s+/g, " ").trim();
    print = print.replace(/^[-\s]*(?:with|in)\s+/i, "").replace(/\b(?:with )?(grey|blue|black|white) background$/i, "on $1").replace(/^[-\s]+|[-\s]+$/g, "");
    print = print && print.length > 1 ? `${caps(print).replace(/\b(\w+) on (\w+)$/, (_: string, a: string, b: string) => `${a} on ${caps(b)}`)} Print` : "Printed";
  }
  const top = noun === "Scrub Top", neck = has(/v-neck/) ? "V-Neck" : has(/round-neck/) ? "Round-Neck" : "";
  const style = [
    has(/reversible/) && "Reversible", has(/bravo/) && "Bravo", has(/double stitch/) && "Double-Stitch", has(/princess seam/) && "Princess-Seam", has(/cut n sew/) && "Cut-and-Sew", has(/maternity/) && "Maternity", has(/performance/) && "Performance", has(/fashion/) && "Fashion",
    has(/disposable/) && "Disposable", has(/diagonal zip/) && "Diagonal-Zip", has(/mock wrap/) && "Mock-Wrap", has(/crossover/) && (has(/horizontal/) ? "Horizontal Crossover" : "Crossover"), has(/y-neck/) && "Y-Neck", has(/l[- ]style/) && "L-Style", has(/tunic/) && "Tunic", has(/curved neck/) && "Curved-Neck",
    !has(/mock wrap|crossover/) && (top || dress || set && neck) && neck, has(/round-neck/) && !(top || dress || set) && "Round-Neck",
    has(/contrast/) && !has(/l[- ]style/) && "Contrast", has(/front open/) && (top || /Gown|Set/.test(noun)) && "Front-Open", has(/back[- ]open/) && "Back-Open", has(/collarless|without collar/) && "Collarless", has(/flap/) && "Flap-Pocket",
    has(/jogger/) && "Jogger", has(/flare leg/) && "Flare-Leg", has(/boot[ -]?cut/) && noun === "Scrub Pants" && "Bootcut", has(/a-line/) && "A-Line", has(/3\/4/) && "3/4-Sleeve", has(/full[- ]sleeves?/) && noun !== "Varsity Jacket" && "Long-Sleeve", has(/half[- ]sleeves?/) && /Jacket|Coat|Gown|Barber Set/.test(noun) && "Half-Sleeve", has(/sleeveless/) && noun !== "Scrub Vest" && "Sleeveless",
  ].filter(Boolean) as string[];
  // Pockets: the stated total, else top plus pants, else what the piece itself says.
  const top$ = l.match(/(\d)[- ]pockets? top|top\s?(\d) ?pockets?/), pant$ = l.match(/(\d)[- ](?:cargo )?pockets? (?:jogger |boot ?cut |normal )?(?:pants?|skirt)|(?:pants?|bottom)(?: with)?\s?(\d) ?pockets?/);
  const n = (m: RegExpMatchArray | null) => (m ? +(m[1] || m[2]) : 0);
  const outside = l.replace(/\([^)]*\)?/g, " ");
  let count = outside.match(/\b(no|without|\d)[- ]?\s?(?:front |lower )?pockets?\b/)?.[1] || (/(\d) (?:side|front|cargo|back|chest)/.test(l) || top$ || pant$ ? "" : has(/no[- ]pockets?|without pockets?/) ? "0" : "");
  count = NUM[count] || count;
  const kinds = [...l.matchAll(/(\d)[- ](chest|lower|side|back|cargo|coin|cell phone|pencil)\b/g)].map((m) => [m[1], m[2]] as const);
  const piece = kinds.filter(([, k]) => !["chest", "lower", "pencil"].includes(k)).reduce((s, [x]) => s + +x, 0);
  if (set && top$ && pant$ && !/\b\d[- ]?pockets?\b(?! (?:top|(?:jogger |boot ?cut |cargo )?pants?|skirt|with 1 pencil))/.test(outside)) count = String(n(top$) + n(pant$));
  else if (!set && noun === "Scrub Pants" && kinds.length > 1) count = String(Math.max(piece, +count || 0));
  else if (!count && kinds.length) count = String(kinds.reduce((s, [x]) => s + +x, 0));
  const words = [fabric, print, who, ...style, noun].filter(Boolean);
  const name = words.join(" ").replace(/\b(\S+) \1\b/g, "$1") + (count ? ` — ${plural(count)}` : "");
  // Used only to tell twins apart, most telling first.
  const legs = kinds.filter(([, k]) => !["chest", "lower", "pencil"].includes(k)).map(([x, k]) => `${x} ${k}`);
  const waist = has(/no elastic|non-elasticated|drawstring only|only drawstring|cord only/) ? "Drawstring Waist" : has(/half elastic/) ? "Half-Elastic Waist" : has(/no drawstring|normal elasticated/) ? "Elastic Waist" : has(/elastic/) && has(/drawstring/) ? "Elastic and Drawstring Waist" : has(/drawstring/) ? "Drawstring" : "";
  const shut = has(/snap, plastic/) ? "Snap, Button or Zip" : has(/covered/) ? "Covered Snaps" : has(/snap/) ? "Snap Front" : has(/plastic button|button (?:closure|front)/) ? "Button Front" : has(/zip/) ? "Zip Front" : "";
  const extras = [set && top$ && pant$ ? `${n(top$)}-Pocket Top` : "", shut, has(/pencil/) ? "Pencil Pocket" : "", has(/without rib/) ? "No Rib" : has(/\brib/) ? "Ribbed Cuffs" : "", has(/inside pockets/) && !set ? "Inside Pockets" : "", has(/below elastic/) ? "Lower Waist Elastic" : "", has(/side access/) ? "Side Access" : "", waist, legs.length ? caps(legs.join(", ")) : "", has(/bootcut/) ? "Bootcut" : "", has(/pleat/) ? "Pleated" : "", has(/collar/) && !has(/without collar|collarless/) ? "Collar" : "", has(/piping/) ? "Piping" : "", has(/3\/4/) ? "" : has(/half sleeve/) ? "Half Sleeve" : ""].filter(Boolean);
  const say = (x: string) => x[0].toUpperCase() + x.slice(1).toLowerCase();
  const list = (k: (readonly [string, string])[]) => k.map(([x, y]) => `${x} ${y}`).join(", ");
  const mix = [...t.matchAll(/(\d+)% ?(cotton|polyester|spandex)/gi)].map((m) => `${m[1]}% ${m[2].toLowerCase()}`).join(", ");
  const tk = kinds.filter(([, k]) => ["chest", "lower"].includes(k)), pk = kinds.filter(([, k]) => ["side", "back", "cargo", "coin", "cell phone"].includes(k));
  const notes = [
    count && count !== "0" ? `${count} pocket${count === "1" ? "" : "s"} in all` : count === "0" ? "No pockets" : "",
    set && top$ ? `Top: ${n(top$)} pocket${n(top$) === 1 ? "" : "s"}${tk.length ? ` (${list(tk)})` : ""}` : "",
    set && pant$ ? `${skirt ? "Skirt" : "Pants"}: ${n(pant$)} pocket${n(pant$) === 1 ? "" : "s"}${pk.length && pk.reduce((s, [x]) => s + +x, 0) === n(pant$) ? ` (${list(pk)})` : ""}` : "",
    !set && pk.length ? `Pockets: ${list(pk)}` : "",
    has(/inside pockets?/) ? "Inside pockets" : "", has(/pencil/) ? "Pencil pocket or slot" : "", t.match(/\b((?:ceil |royal |navy )?(?:black|blue|white|red|green|pink|navy)) V-Neck/i) ? `${say(t.match(/\b((?:ceil |royal |navy )?(?:black|blue|white|red|green|pink|navy)) V-Neck/i)![1])} V-neck` : "", has(/3\/4/) ? "3/4 sleeves" : has(/full[- ]sleeve/) ? "Full-length sleeves" : has(/half[- ]?sleeve/) ? "Half sleeves" : has(/sleeveless/) ? "Sleeveless" : "",
    waist ? say(waist) : "", shut ? say(shut) : "", has(/bootcut/) ? "Bootcut leg" : "", has(/without rib/) ? "" : has(/\brib/) ? "Ribbed trim" : "", has(/black piping/) ? "Black piping" : has(/matching piping/) ? "Matching piping" : "", has(/side access/) ? "Side access openings" : "", has(/pleat/) ? "Pleated back" : "",
    has(/water ?proof/) ? "Waterproof" : "", l.match(/inseam (?:is )?(\d+) inches/) ? `Inseam ${l.match(/inseam (?:is )?(\d+) inches/)![1]} inches` : "", has(/below knee/) ? "Below knee length" : has(/knee length/) ? "Knee length" : "", mix ? `Fabric: ${mix}` : "",
  ].filter(Boolean);
  return { name, extras, notes };
}
/** The clean name, or null when this isn't a supplier-style name (Off-Duty and anything unreadable keep their own). Name and pocket count only. */
export const cleanName = (raw: string) => read(raw)?.name || null;
/** For styles whose short names match: the spec that tells them apart ("Pencil pocket"). Shown as a spec line, never as part of the name. */
export const nameTail = (raw: string) => {
  const full = (SAME as Record<string, string>)[raw], name = read(raw)?.name; if (!full || !name || !full.startsWith(name)) return "";
  return full.slice(name.length).replace(/^(?:, | — )/, "").split(", ").map((x) => x[0] + x.slice(1).toLowerCase()).join(", ");
};
/** What a cleaned name no longer says, for the details list. */
export const nameNotes = (raw: string) => read(raw)?.notes || [];
export const nameParts = (raw: string) => read(raw);
