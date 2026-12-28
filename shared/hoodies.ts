/** Page copy for the four lead hoodies, as supplied. Copy only: photos, charts, prices and options come from the product. */
type Pair = [string, string];
export const WHY: Pair[] = [
  ["430 gsm heavyweight fleece", "56.44% cotton, 43.56% polyester. A substantial, warm hoodie, not a thin layer."],
  ["Printed for you", "your hoodie is printed in 1–2 business days, then takes 3–5 business days to reach you in the US."],
  ["Free US shipping", "this hoodie is $89.99, so it ships free on its own (free US shipping on orders over $75)."],
  ["Tracking emailed", "as soon as it ships, your tracking is emailed to you. Checkout is secure and encrypted."],
  ["Six colors, sizes S–2X", "Black, Oat Gray, Flower Gray, Apricot, Blackish Green, and Navy."],
  ["Easy care", "machine wash cold, inside out; tumble dry low; do not iron the print."],
];
export const SIZING: Pair[] = [
  ["Get the size right first.", "The size chart on this page lists measurements of the garment laid flat — length, shoulder, chest, and sleeve — not body measurements. The most reliable way to choose is to lay a hoodie you already own flat, measure it the same way, and match it to the chart."],
  ["If we get it wrong, we fix it free.", "Every hoodie is printed for you when you order. If yours arrives with a defect or a misprint, we replace it free."],
  ["Wrong size? You get one exchange.", "Every hoodie is printed for you when you order, so we keep it to one exchange per order — but if the size isn't right, you have 14 days from delivery to exchange it once for a different size, and we'll print the new size for you. The chart above is still the fastest way to get it right the first time."],
];
const BOTH: Pair = ["Large gold VL, front and back", "a large centered gold VL on the front and a large VL print on the back."];
export const HOODIE_COPY: Record<number, { story: string; points: Pair[]; closing: string }> = {
  900011: {
    story: "The shift ends, but the charting doesn't — there's always one more note, one more box to close before the day lets you go. This hoodie is for the moment after: notes done, mind off, shoulders finally down. It's a heavyweight layer for the quiet part of the job nobody applauds — the part where you finish everyone else's story before you get to go home and start your own. Charting & Chilling, in gold, front and back.",
    points: [BOTH, ["VL down both sleeves", "the repeating VL runs down each arm, so the design reads from every angle."]],
    closing: "Notes done. Mind off. This one's yours.",
  },
  900010: {
    story: "There's a specific sound a shift makes when it ends: badge off, scrubs off, front door closed behind you. What happens next is sacred and non-negotiable — the couch, the kitchen, the snack you thought about at hour nine. This heavyweight hoodie is made for the first hour that's actually yours, with a heartbeat line running down one sleeve into the VL, and Never Off Duty down the other — because even off the clock, it's who you are. Scrubs off. Snacks on. You've earned the uniform for it.",
    points: [BOTH, ["Sleeves that tell the story", "a heartbeat line runs into the VL on one sleeve; Never Off Duty runs down the other arm."]],
    closing: "Clock out. Raid the kitchen. Repeat as needed.",
  },
  900001: {
    story: "Some shifts are long, and some are the long shift — the one that takes everything you had and asks for a little more. This was our first line, made for the ones who carry those days: the drive home with the music up, the deep breath in the driveway before you walk inside. Pull it on and the day changes tense — you're not on the floor anymore, you're dressed for everything after. Heavyweight, gold VL front and back, and a line on the back that says exactly what you did today.",
    points: [["Large gold VL on the front", "a large centered gold VL, clean and unmistakable."], ["The line is on the back", "a large VL with \"Dressed for the Long Shift\" printed across the back, where the shift can read it as you walk out."]],
    closing: "For the shift that took everything — and the person who gave it.",
  },
  900003: {
    story: "Every room, all at once — and somehow, you answered them all. The call light doesn't care that you were already in three places; it just knows you showed up, again, with your patience still intact. This heavyweight hoodie is the trophy for those shifts: a heartbeat line on the sleeve running into the VL, and a large gold VL on the back, finished with a gold rule and Est. Winter. No ceremony, no speech — just the title, earned one answered light at a time. Call Light Champion. Wear it like you won it, because you did.",
    points: [["Large gold VL, front and back", "a large centered gold VL on the front; on the back, a large VL with a gold rule and Est. Winter beneath it."], ["Heartbeat sleeve", "a heartbeat line runs down the sleeve into the VL."]],
    closing: "Every light answered. Title earned.",
  },
};
