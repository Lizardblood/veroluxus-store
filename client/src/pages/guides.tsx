import { Link } from "wouter";
import { ArrowRight } from "lucide-react";
import { useMeta } from "@/lib/meta";
import { STATIC_META, collectionBySlug, type QA } from "@shared/seo";
import { GUIDES, guideBySlug, guideMeta } from "@shared/guides";
import NotFound from "@/pages/not-found";

export function Faq({ items, title = "Common questions" }: { items: QA[]; title?: string }) {
  if (!items.length) return null;
  return (
    <section data-testid="section-faq">
      <h2 className="font-display text-lg gold-text">{title}</h2>
      <div className="mt-4 divide-y divide-white/10 border-y border-white/10">
        {items.map((f) => (
          <div key={f.q} className="py-4"><h3 className="text-[15px] font-semibold text-white">{f.q}</h3><p className="text-sm text-white/65 leading-relaxed mt-1.5">{f.a}</p></div>
        ))}
      </div>
    </section>
  );
}

export function Guides() {
  useMeta(STATIC_META["/guides"]);
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-14">
      <h1 className="font-display text-2xl sm:text-3xl gold-text">Scrub buying guides</h1>
      <p className="text-white/65 mt-3 max-w-xl leading-relaxed">Sizing, fabrics and styles, written from the measurements and materials in our own catalog.</p>
      <div className="mt-8 divide-y divide-white/10 border-y border-white/10">
        {GUIDES.map((g) => (
          <Link key={g.slug} href={`/guides/${g.slug}`} className="group flex items-center justify-between gap-6 py-6" data-testid={`link-guide-${g.slug}`}>
            <div><h2 className="text-lg font-semibold text-white group-hover:text-[#F0D278] transition-colors">{g.h1}</h2><p className="text-sm text-white/60 leading-relaxed mt-1.5">{g.description}</p></div>
            <ArrowRight size={18} className="shrink-0 text-[#D4AF37]" />
          </Link>
        ))}
      </div>
    </div>
  );
}

export function GuidePage({ slug }: { slug: string }) {
  const g = guideBySlug(slug);
  useMeta(g && guideMeta(g));
  if (!g) return <NotFound />;
  return (
    <article className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <nav className="text-xs text-white/45 mb-6" aria-label="Breadcrumb"><Link href="/" className="hover:text-white">Home</Link> / <Link href="/guides" className="hover:text-white">Guides</Link></nav>
      <h1 className="font-display text-2xl sm:text-3xl leading-tight gold-text">{g.h1}</h1>
      <p className="text-xs text-white/45 mt-3">Updated {new Date(g.updated + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })}</p>
      <p className="text-[17px] text-white/90 leading-relaxed mt-6">{g.answer}</p>
      <div className="mt-10 space-y-10">
        {g.blocks.map((b, i) => (
          <section key={i}>
            {b.h && <h2 className="font-display text-lg gold-text">{b.h}</h2>}
            {b.p?.map((t) => <p key={t} className="text-[15px] text-white/70 leading-relaxed mt-3">{t}</p>)}
            {b.list && <ul className="mt-3 space-y-2.5 list-disc pl-5 marker:text-[#D4AF37]">{b.list.map((t) => <li key={t} className="text-[15px] text-white/70 leading-relaxed">{t}</li>)}</ul>}
            {b.table && (
              <div className="mt-4">
                <div className="overflow-x-auto rounded-xl ring-1 ring-white/10" tabIndex={0} role="region" aria-label={b.h}>
                  <table className="w-full text-sm"><thead><tr className="bg-white/5">{b.table.head.map((h) => <th key={h} scope="col" className="text-left font-semibold px-3.5 py-3 text-white/85">{h}</th>)}</tr></thead>
                    <tbody>{b.table.rows.map((r) => <tr key={r[0]} className="border-t border-white/[0.07]">{r.map((c, j) => <td key={j} className={`px-3.5 py-2.5 align-top ${c.length < 10 ? "whitespace-nowrap " : ""}${j ? "text-white/70" : "font-semibold text-white whitespace-nowrap"}`}>{c}</td>)}</tr>)}</tbody></table>
                </div>
                {b.table.note && <p className="text-xs text-white/50 mt-2.5 leading-relaxed">{b.table.note}</p>}
              </div>
            )}
          </section>
        ))}
        <Faq items={g.faq} />
        <section>
          <h2 className="font-display text-lg gold-text">Shop these styles</h2>
          <div className="flex flex-wrap gap-2.5 mt-4">{g.collections.map((s) => collectionBySlug(s)!).map((c) => <Link key={c.slug} href={`/collections/${c.slug}`} className="h-11 px-5 rounded-full ring-1 ring-white/20 inline-flex items-center text-sm hover:ring-[#D4AF37] hover:text-[#D4AF37] transition">{c.h1}</Link>)}</div>
        </section>
      </div>
    </article>
  );
}
