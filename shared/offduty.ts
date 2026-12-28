/** Off-Duty (printed hoodies, crewneck, tees): wording shared by the shop, emails and policies. Customer-facing; never mention suppliers. */
export const OFF_DUTY = "Off-Duty";
export const OD_MIN = 900001, OD_MAX = 900099; // reserved product ids, far below the scrubs supplier's
export const isOffDuty = (id: number) => id >= OD_MIN && id <= OD_MAX;
export type ReturnRule = "defects" | "exchange";
/** The one Off-Duty policy, word for word, everywhere it appears: returns page, product pages, checkout, emails and chat. */
export const POLICY = {
  promise: { h: "Our promise.", p: "If your order arrives with a defect, a misprint, or the wrong item, we replace it free." },
  size: { h: "Wrong size?", p: "You have 14 days from delivery to exchange it once for a different size; we print the new size for you (the store covers the second garment). One exchange per order." },
  why: "Everything is printed for you when you order, which is why exchanges are limited to one per order — the size chart on each product page (garment measurements, laid flat) is there to help you get it right the first time.",
};
export const returnsText = `${POLICY.promise.p} ${POLICY.size.h} ${POLICY.size.p} ${POLICY.why}`;
export const returnsShort = "Defects, misprints and wrong items replaced free. Wrong size? One exchange per order, within 14 days of delivery";
export type Timing = { origin: "US" | "INTL"; make: [number, number]; ship: [number, number] };
const span = ([a, b]: [number, number]) => (a === b ? `${a}` : `${a}–${b}`);
export const deliveryText = (t: Timing) => t.origin === "US"
  ? `Printed in ${span(t.make)} business days, then ${span(t.ship)} business days to reach you in the US`
  : `Ships from outside the US. Allow ${span(t.ship)} days for delivery`;
