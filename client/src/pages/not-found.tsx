import { Link } from "wouter";
import { useMeta } from "@/lib/meta";
import { NOT_FOUND_META, COLLECTIONS } from "@shared/seo";

export default function NotFound() {
  useMeta(NOT_FOUND_META);
  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-24 text-center" data-testid="page-not-found">
      <h1 className="font-display text-2xl sm:text-3xl gold-text">We can't find that page</h1>
      <p className="text-white/60 mt-4 leading-relaxed">The style may have sold out for good, or the link may have a typo. These are the best places to start again.</p>
      <div className="flex flex-wrap justify-center gap-2.5 mt-8">
        {["scrub-sets", "scrub-tops", "scrub-pants", "lab-coats"].map((s) => COLLECTIONS.find((c) => c.slug === s)!).map((c) => <Link key={c.slug} href={`/collections/${c.slug}`} className="h-11 px-5 rounded-full ring-1 ring-white/20 inline-flex items-center text-sm hover:ring-[#E3B651] hover:text-[#E3B651] transition">{c.h1}</Link>)}
      </div>
      <Link href="/shop" className="gold-bg font-semibold rounded-full px-7 h-12 inline-flex items-center mt-8">Shop everything</Link>
    </div>
  );
}
