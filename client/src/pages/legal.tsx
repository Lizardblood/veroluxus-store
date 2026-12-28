import { POLICY } from "@shared/offduty";
import { Link } from "wouter";
import { useEffect, useState } from "react";
import { adsOptedOut, setAdsOptOut } from "@/lib/pixel";
import { Logo } from "@/components/brand";
import { useMeta } from "@/lib/meta";
import { CARE_EMAIL, STATIC_META } from "@shared/seo";

export const POLICY_DATE = "December 21, 2026";
const wrap = "max-w-3xl mx-auto px-4 sm:px-6";

function Doc({ path, title, intro, children, testid, date = POLICY_DATE }: { date?: string; path: string; title: string; intro?: string; children: React.ReactNode; testid: string }) {
  useMeta(STATIC_META[path]);
  return (
    <div className={`${wrap} py-14`} data-testid={testid}>
      <Logo />
      <h1 className="font-display text-2xl sm:text-3xl gold-text mt-8">{title}</h1>
      <p className="text-xs text-white/45 mt-2">Effective {date}</p>
      {intro && <p className="text-[15px] text-white/75 leading-relaxed mt-6">{intro}</p>}
      <div className="legal mt-8 space-y-8 text-sm text-white/70 leading-relaxed">{children}</div>
      <div className="gold-line mt-12" />
      <div className="flex flex-wrap gap-x-6 gap-y-2 mt-6 text-sm">
        <Link href="/returns" className="text-white/60 hover:text-[#F0D278]">Return & Refund Policy</Link>
        <Link href="/terms" className="text-white/60 hover:text-[#F0D278]">Terms of Use</Link>
        <Link href="/privacy" className="text-white/60 hover:text-[#F0D278]">Privacy Policy</Link>
        <Link href="/policies" className="text-white/60 hover:text-[#F0D278]">Shipping & sizing</Link>
      </div>
    </div>
  );
}
const S = ({ h, children }: { h: string; children: React.ReactNode }) => (
  <section><h2 className="font-semibold text-white text-[15px] mb-2">{h}</h2><div className="space-y-3">{children}</div></section>
);
const UL = ({ items }: { items: React.ReactNode[] }) => <ul className="list-disc pl-5 space-y-1.5 marker:text-[#D4AF37]">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>;
const Contact = () => <>tap <b className="text-white/85">Need help?</b> on any page to chat with us, use our <Link href="/contact" className="underline hover:text-white">contact form</Link>, email <a href={`mailto:${CARE_EMAIL}`} className="underline hover:text-white break-all">{CARE_EMAIL}</a>, or reply to any order email from Veroluxus</>;

export function Returns() {
  return (
    <Doc path="/returns" testid="page-returns" title="Return & Refund Policy" date="December 28, 2026" intro="We want you to love how your scrubs fit and feel. If something isn't right, you can return eligible scrubs within 14 days of delivery. Printed Off-Duty hoodies, crewnecks and tees have their own promise, in section 9.">
      <div className="rounded-2xl ring-1 ring-[#D4AF37]/30 bg-[#D4AF37]/[0.05] p-5 grid sm:grid-cols-3 gap-4 text-[13px]">
        <div><div className="text-[#F0D278] font-semibold">14 days</div>from the delivery date to request a return</div>
        <div><div className="text-[#F0D278] font-semibold">Unworn & unwashed</div>with original tags and packaging</div>
        <div><div className="text-[#F0D278] font-semibold">Refund in 5 business days</div>after we receive and inspect your return</div>
      </div>
      <S h="1. How to start a return or exchange">
        <p>Within 14 days of the delivery date shown in your tracking, {<Contact />}. Include your order number (it starts with VX), the item(s) and the reason. We'll reply within 1 business day with a Return Authorization and the return address.</p>
        <p>Returns must be authorized before you ship them. Packages sent without a Return Authorization, or to an address other than the one we provide, can't be accepted or refunded.</p>
      </S>
      <S h="2. Condition of returned items">
        <UL items={["Unworn, unwashed, free of odors, stains, pet hair, makeup or alterations.", "Original tags attached and returned in the original packaging.", "Shipped within 7 days of receiving your Return Authorization."]} />
        <p>Items that arrive used, washed, damaged or incomplete may be refused and returned to you at your expense, or refunded only in part.</p>
      </S>
      <S h="3. Final sale items">
        <p>The following can't be returned or exchanged unless they arrive defective or are not what you ordered:</p>
        <UL items={["Extended sizes 4X and up (4X–14X). These are made to order for you.", "Items marked clearance, final sale or closeout.", "Patient gowns, disposable items, aprons and other hygiene-sensitive products once opened.", "Gift cards."]} />
      </S>
      <S h="4. Refunds">
        <p>After your return arrives and passes inspection, we issue the refund to your original payment method within 5 business days. Your bank may take another 5–10 business days to show it.</p>
        <UL items={["Original shipping charges are non-refundable.", "Return shipping is paid by you. Please use a tracked service; we can't refund packages lost in transit to us.", "A $7.95 return processing fee is deducted from each refunded order. It is waived for exchanges and for defective or incorrect items.", "If you received free shipping and your return brings the order below the free-shipping threshold, the standard $5.95 shipping charge is deducted."]} />
      </S>
      <S h="5. Exchanges">
        <p>We gladly exchange for a different size or color of the same style, subject to availability. Request it the same way as a return. Your replacement ships once your original item has been received and inspected, and there's no processing fee for exchanges. Exchanges between different styles are handled as a return and a new order.</p>
      </S>
      <S h="6. Damaged, defective or wrong items">
        <p>If your order arrives damaged, defective or isn't what you ordered, {<Contact />} within 7 days of delivery with your order number and photos of the item and label. We'll send a replacement or a full refund, including shipping, at no cost to you. In most cases we won't need the item back.</p>
      </S>
      <S h="7. Cancellations and changes">
        <p>Orders are sent to production quickly. If you contact us before your order has been sent to our fulfillment partner, we'll cancel it and refund you in full. After that, the order can't be cancelled or changed and is handled under this policy once delivered.</p>
      </S>
      <S h="8. Lost or late packages">
        <p>If tracking shows delivered but you can't find your package, check with neighbors and your building's mail area, then contact us within 7 days. We'll open a claim with the carrier. We're responsible for packages until the carrier marks them delivered to the address you provided. Please double-check your address at checkout; we can't be responsible for orders shipped to an address you entered incorrectly.</p>
      </S>
      <S h="9. Off-Duty hoodies, crewnecks and tees">
        <p data-testid="text-policy-offduty"><b className="text-white">{POLICY.promise.h}</b> {POLICY.promise.p}</p>
        <p><b className="text-white">{POLICY.size.h}</b> {POLICY.size.p}</p>
        <p>{POLICY.why}</p>
        <p>To start, {<Contact />} with your order number. For a defect, a misprint or the wrong item, add a photo. This section replaces sections 1 to 6 for Off-Duty items.</p>
      </S>
      <S h="10. Chargebacks">
        <p>Please contact us first. We resolve almost every issue faster than a bank dispute. If you file a chargeback for an order, the items must be returned under this policy, and we may share your order, delivery and communication records with the payment processor.</p>
      </S>
      <p className="text-white/50">This policy is part of our <Link href="/terms" className="underline hover:text-white">Terms of Use</Link>. It doesn't limit any rights you have under applicable consumer protection law.</p>
    </Doc>
  );
}

export function Terms() {
  return (
    <Doc path="/terms" testid="page-terms" title="Terms of Use" intro="These Terms of Use (“Terms”) govern your use of veroluxus.com and any purchase you make from Veroluxus Scrubs (“Veroluxus,” “we,” “us”). By using the site or placing an order, you agree to these Terms. If you don't agree, please don't use the site.">
      <S h="1. Eligibility and accounts">
        <p>You must be at least 18 years old, or the age of majority where you live, to place an order. You agree to give accurate, current and complete information at checkout and are responsible for anything submitted using your email and order details.</p>
      </S>
      <S h="2. Products, colors and sizing">
        <p>We work to show products, colors, fabrics and measurements accurately. Colors can look different on different screens, fabrics can vary slightly between production lots, and measurements are approximate. Size charts are a guide, not a guarantee of fit. Product images may show styling that isn't included with the item. Garments may also carry Veroluxus brand details, such as an embroidered mark or label, that aren't shown in every product photo. Brand details aren't a defect and aren't a reason for a return on their own.</p>
        <p>Our scrubs, lab coats and apparel are general-purpose workwear. Unless a product page specifically says otherwise, they are not personal protective equipment (PPE), are not fluid-resistant, flame-resistant, sterile or antimicrobial, and are not certified to any medical, safety or regulatory standard. Follow your employer's dress code and safety requirements.</p>
      </S>
      <S h="3. Orders, pricing and availability">
        <p>Your order is an offer to buy. We accept it when the item ships. The confirmation email you get after paying confirms that we received your order; it doesn't mean we've accepted it. We may limit quantities, or refuse or cancel any order, including for suspected fraud, resale, unavailability, or errors in pricing or product information. If we cancel after you've been charged, we refund you in full.</p>
        <p>Prices are in U.S. dollars, are set by Veroluxus and include our finishing and brand details. They can change at any time without notice. If an item was listed at an incorrect price because of a typo or system error, we may cancel the order or contact you before shipping it. Applicable taxes are added where required by law.</p>
      </S>
      <S h="4. Payment">
        <p>Payments are processed by Stripe. We never see or store your full card number. By paying, you confirm that you're authorized to use the payment method and you authorize the charge for the order total.</p>
      </S>
      <S h="5. Shipping, title and risk of loss">
        <p>We currently ship within the United States only. Delivery estimates are estimates, not guarantees, and carriers' delays are outside our control. Title to the goods and risk of loss pass to you when the carrier delivers them to the shipping address you provide. Shipping details are in our <Link href="/policies" className="underline hover:text-white">Shipping & sizing</Link> page.</p>
      </S>
      <S h="6. Returns">
        <p>Returns, exchanges, refunds and cancellations are governed by our <Link href="/returns" className="underline hover:text-white">Return & Refund Policy</Link>, which is part of these Terms.</p>
      </S>
      <S h="7. Customer care assistant">
        <p>Our site offers an automated customer care chat powered by artificial intelligence. It can help you find products and answer common questions, but it can make mistakes. Your order confirmation, these Terms and our policies control over anything the assistant says. The assistant can't change orders, issue refunds, give discounts or make promises on our behalf; our team handles those by email. It doesn't give medical, legal or professional advice. Please don't share sensitive personal information such as card numbers, passwords or health information in the chat. Chat messages are processed as described in our <Link href="/privacy" className="underline hover:text-white">Privacy Policy</Link>.</p>
      </S>
      <S h="8. Advertising, analytics and promotions">
        <p>We use advertising and measurement tools, including the Meta Pixel and Meta Conversions API, to understand how visitors use the site and to show and measure our ads on Facebook and Instagram. How this works, and how to opt out, is described in our <Link href="/privacy" className="underline hover:text-white">Privacy Policy</Link>. Any promotion, discount code or offer is subject to the terms shown with it, has no cash value, can't be combined unless stated, and may be changed or ended at any time.</p>
        <p>Content we post on social media is for general information. If an ad or post and these Terms or a product page conflict, these Terms and the product page at checkout control.</p>
      </S>
      <S h="9. Acceptable use">
        <p>You agree not to:</p>
        <UL items={["Use the site for any unlawful, fraudulent or abusive purpose, or place orders with stolen payment details.", "Copy, collect or harvest content, product data or pricing by automated means, or use bots, scripts or other tools to access the site in bulk.", "Interfere with the site's security or operation, probe for vulnerabilities, or try to access the owner dashboard or other systems without authorization.", "Try to manipulate the chat assistant into revealing confidential information, overriding its instructions, or producing harmful content.", "Resell products bought from us as a commercial reseller without our written permission."]} />
      </S>
      <S h="10. Intellectual property">
        <p>The Veroluxus name, logo, site design, text, graphics, photographs and other content are owned by or licensed to Veroluxus and protected by intellectual property laws. You may view the site for personal, non-commercial shopping. You may not copy, reproduce, modify, distribute or create derivative works from it without our prior written permission.</p>
      </S>
      <S h="11. Disclaimer of warranties">
        <p className="uppercase text-[12.5px] tracking-wide">To the fullest extent permitted by law, the site and all products are provided “as is” and “as available,” without warranties of any kind, express or implied, including implied warranties of merchantability, fitness for a particular purpose and non-infringement. We don't warrant that the site will be uninterrupted, error-free or free of harmful components. Some states don't allow these exclusions, so some of them may not apply to you.</p>
      </S>
      <S h="12. Limitation of liability">
        <p className="uppercase text-[12.5px] tracking-wide">To the fullest extent permitted by law, Veroluxus and its owners, employees, suppliers and service providers won't be liable for any indirect, incidental, special, consequential, exemplary or punitive damages, or for lost profits, data or goodwill, arising from or related to the site or any product. Our total liability for any claim relating to an order is limited to the amount you paid for that order. For any other claim, it is limited to one hundred U.S. dollars ($100).</p>
      </S>
      <S h="13. Indemnification">
        <p>You agree to defend, indemnify and hold harmless Veroluxus and its owners, employees, suppliers and service providers from any claims, losses, liabilities and expenses, including reasonable attorneys' fees, that arise from your misuse of the site, your violation of these Terms, or your violation of anyone else's rights.</p>
      </S>
      <S h="14. Dispute resolution and arbitration">
        <p>Please contact us first. Most concerns can be resolved quickly. If a dispute isn't resolved within 30 days of your written notice, you and Veroluxus agree to resolve it through final and binding individual arbitration administered by the American Arbitration Association under its Consumer Arbitration Rules, rather than in court. Either party may instead bring an individual claim in small claims court.</p>
        <p className="font-semibold text-white/85">You and Veroluxus each waive the right to a jury trial and to take part in a class, collective or representative action.</p>
        <p>You can opt out of this arbitration agreement by sending us written notice through our customer care channels within 30 days of your first purchase. This section doesn't stop either party from seeking injunctive relief for misuse of intellectual property.</p>
      </S>
      <S h="15. Governing law">
        <p>These Terms are governed by the laws of the State of Maryland and applicable U.S. federal law, including the Federal Arbitration Act, without regard to conflict-of-laws rules. Subject to Section 14, any court proceedings will take place in the state or federal courts located in Maryland.</p>
      </S>
      <S h="16. Changes, severability and entire agreement">
        <p>We may update these Terms from time to time. Changes take effect when posted, and the version in effect when you placed an order applies to that order. If any part of these Terms is found unenforceable, the rest stays in effect. These Terms, together with our Return & Refund Policy and Privacy Policy, are the entire agreement between you and Veroluxus about the site. Our failure to enforce a provision isn't a waiver.</p>
      </S>
      <S h="17. Contact">
        <p>Questions about these Terms? {<Contact />}.</p>
      </S>
    </Doc>
  );
}

export function Privacy() {
  return (
    <Doc date="December 28, 2026" path="/privacy" testid="page-privacy" title="Privacy Policy" intro="This policy explains what information Veroluxus Scrubs collects when you visit veroluxus.com or shop with us, how we use it, and the choices you have. We don't sell your personal information for money. We do use advertising tools from Meta and GroundTruth, which some state laws treat as “sharing” for targeted advertising, and you can opt out at any time (see section 5).">
      <S h="1. Information we collect">
        <UL items={[
          <><b className="text-white/85">Order information:</b> name, email, phone (optional), shipping address and the items you buy.</>,
          <><b className="text-white/85">Payment information:</b> handled directly by Stripe. We receive confirmation of payment, not your full card number.</>,
          <><b className="text-white/85">Customer care:</b> messages you send through our chat, contact form or email, and any details you share so we can help.</>,
          <><b className="text-white/85">Email list and reviews:</b> your email address if you sign up for updates, and the rating and comments you choose to leave. Published reviews show your first name.</>,
          <><b className="text-white/85">Technical information:</b> IP address, browser type and basic request logs our hosting provider records for security and reliability. We also record your agreement to our Terms at checkout.</>,
          <><b className="text-white/85">Browsing and advertising information:</b> through the Meta Pixel, pages you view, products you look at or add to your bag, when you start checkout and when you complete a purchase (order number, product IDs, number of items and order value), along with cookie and device identifiers. Through the GroundTruth pixel, the addresses of pages you view and the page that referred you, when you add to your bag or complete a purchase and the amount, your screen size, your IP address, and an identifier created from your browser and device characteristics.</>,
        ]} />
      </S>
      <S h="2. How we use it">
        <UL items={["To process, fulfill, ship and track your order, and to send order and shipping emails.", "To answer your questions and handle returns, exchanges and support requests.", "To send new arrivals and offers if you sign up for them, and to publish reviews you submit.", "To measure and improve our ads on Facebook and Instagram, and to show our ads to people likely to be interested, including people who visited our site.", "To run location-based advertising through GroundTruth and measure whether it leads to visits and purchases on our site.", "To prevent fraud, secure the site and enforce our Terms.", "To comply with legal, tax and accounting obligations."]} />
      </S>
      <S h="3. Who we share it with">
        <p>We share information only with service providers who help us run the store, and only as needed:</p>
        <UL items={["Our fulfillment partner and shipping carriers, who receive your name, shipping address and phone number to deliver your order.", "Stripe, for payment processing and fraud prevention.", "Our email provider, to send order and support emails.", "Our hosting and database providers, which store order and site data.", "Business assistant and email tools, including AI-assisted ones, that help our team follow orders and customer messages. They receive order details, contact and shipping information and customer care messages, but never card numbers.", "Artificial intelligence providers that power our customer care chat. They process chat messages to generate replies, and we configure them not to store conversations for training where that option is offered.", <>Meta Platforms, Inc. (Facebook and Instagram), for advertising and measurement. The Meta Pixel sends browsing and purchase events from your browser. After a purchase, our server may also send the purchase event to Meta through its Conversions API, with your email, phone, name and city, state and ZIP <b className="text-white/85">hashed</b> (converted to an unreadable code) so Meta can match it to an account. Meta uses this under its own <a href="https://www.facebook.com/privacy/policy/" target="_blank" rel="noreferrer" className="underline hover:text-white">Privacy Policy</a>.</>, <>GroundTruth (xAd, Inc.), for location-based advertising and measurement. The GroundTruth pixel sends page views, add-to-bag and purchase events from your browser. We don't send GroundTruth your name, email, phone or shipping address, and the pixel doesn't ask your device for its precise location. GroundTruth may combine these events with other information it holds, including location data, under its own <a href="https://www.groundtruth.com/privacy-policy/" target="_blank" rel="noreferrer" className="underline hover:text-white">Privacy Policy</a>.</>]} />
        <p>We may also disclose information if required by law, to protect our rights or customers, or as part of a sale or transfer of the business.</p>
      </S>
      <S h="4. Cookies, pixels and storage">
        <p>We use your browser's local storage to remember your shopping bag, your chat conversation and your privacy choice, and to keep our own visit totals (the date of your last visit and how this one started, such as a search engine or ad). Those totals don't include your name, IP address or any ID for you, and aren't shared with advertisers. With your browser's permission, the Meta Pixel sets cookies (such as <code>_fbp</code> and <code>_fbc</code>) that help Meta recognize your browser, attribute purchases to our ads and limit repeat ads. You can also control ad tracking in your browser settings and in your <a href="https://accountscenter.facebook.com/ad_preferences" target="_blank" rel="noreferrer" className="underline hover:text-white">Meta ad preferences</a>.</p>
        <p>The GroundTruth pixel sets a cookie (<code>gtpx_state</code>) that recognizes your browser and links visits and purchases to our ads. You can also use GroundTruth's own <a href="https://www.groundtruth.com/privacy-rights/" target="_blank" rel="noreferrer" className="underline hover:text-white">privacy choices</a>.</p>
      </S>
      <S h="5. Your privacy choices: opt out of targeted advertising">
        <p>You can opt out of the Meta Pixel and the GroundTruth pixel on this site at any time with the button below. We'll stop using them in this browser and won't send your future orders to Meta through the Conversions API from this browser. We also honor the Global Privacy Control (GPC) signal automatically. Your choice is saved in this browser, so repeat it on each device or browser you use.</p>
        <OptOut />
      </S>
      <S h="6. Retention and security">
        <p>We keep order records as long as needed for fulfillment, returns, accounting and legal requirements, and support conversations as long as needed to resolve your request. We use encryption in transit (HTTPS), access controls and reputable providers to protect your information. No method of transmission or storage is completely secure.</p>
      </S>
      <S h="7. Your rights">
        <p>You can ask to access, correct or delete your personal information, opt out of targeted advertising or “sharing” (section 5), or opt out of marketing emails, which we send only if you sign up for them. Depending on where you live, including California, Virginia, Colorado, Connecticut, Maryland and other states, you may have additional rights under state privacy laws. We won't discriminate against you for using them. To make a request, {<Contact />}. We'll verify the request using your order email.</p>
      </S>
      <S h="8. Children">
        <p>Our site is meant for adults and isn't directed to children under 13. We don't knowingly collect their personal information.</p>
      </S>
      <S h="9. Changes">
        <p>We may update this policy. The effective date at the top shows when it last changed. This version adds our own visit totals.</p>
      </S>
    </Doc>
  );
}

function OptOut() {
  const [gpc, setGpc] = useState(false);
  const [out, setOut] = useState(false);
  useEffect(() => { setGpc((navigator as any).globalPrivacyControl === true); setOut(adsOptedOut()); }, []);
  return (
    <div className="rounded-xl ring-1 ring-white/10 bg-white/[.03] p-4 flex flex-wrap items-center justify-between gap-3" data-testid="privacy-choices">
      <span className="text-white/80">{out ? (gpc ? "Opted out: your browser sends Global Privacy Control." : "You're opted out of targeted advertising in this browser.") : "Targeted advertising is on in this browser."}</span>
      {!gpc && <button onClick={() => { setAdsOptOut(!out); setOut(!out); if (out) window.location.reload(); }} className="h-10 px-5 rounded-full ring-1 ring-[#D4AF37]/60 text-[#F0D278] text-sm hover:bg-[#D4AF37]/10" data-testid="button-ads-optout">{out ? "Turn advertising back on" : "Opt out of targeted ads"}</button>}
    </div>
  );
}
