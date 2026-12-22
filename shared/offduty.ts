/** Off-Duty (printed hoodies, crewneck, tees): wording shared by the shop, emails and policies. Customer-facing; never mention suppliers. */
export const OFF_DUTY = "Off-Duty";
export const OD_MIN = 900001, OD_MAX = 900099; // reserved product ids, far below the scrubs supplier's
export const isOffDuty = (id: number) => id >= OD_MIN && id <= OD_MAX;
export type ReturnRule = "defects" | "exchange";
export const returnsText = (r?: string | null) => r === "exchange"
  ? "Off-Duty pieces are printed for you, so they can't be returned for a refund. You can exchange one for another size within 14 days of delivery if it's unworn and unwashed; you pay the postage to send it back. Defective, misprinted or wrong items are replaced free: tell us within 7 days of delivery, with photos."
  : "Off-Duty pieces are printed for you, so we can't take returns or exchanges for size or change of mind. Defective, misprinted or wrong items are replaced free: tell us within 7 days of delivery, with photos.";
export const returnsShort = (r?: string | null) => r === "exchange"
  ? "Printed for you: size exchanges within 14 days, no refunds. Defects and misprints replaced free"
  : "Printed for you: no size returns or exchanges. Defects and misprints replaced free";
export type Timing = { origin: "US" | "INTL"; make: [number, number]; ship: [number, number] };
const span = ([a, b]: [number, number]) => (a === b ? `${a}` : `${a}–${b}`);
export const deliveryText = (t: Timing) => t.origin === "US"
  ? `Printed in ${span(t.make)} business days, then ${span(t.ship)} business days to reach you in the US`
  : `Ships from outside the US. Allow ${span(t.ship)} days for delivery`;
