import { Returns, Terms, Privacy } from "@/pages/legal";
import { Switch, Route, Router, useLocation } from "wouter";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { QueryClientProvider, useQuery, type QueryClient } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { CartProvider } from "@/lib/store";
import { Header, Footer } from "@/components/brand";
import { Shop, Product, CartDrawer, Checkout, OrderStatus, Track, Policies } from "@/pages/shop";
import { Home } from "@/film/film-home";
import { Contact } from "@/pages/contact";
import { Digital, DownloadsPage, FreeResources, KitPage } from "@/pages/digital";
import { Guides, GuidePage } from "@/pages/guides";
import { SupportChat } from "@/components/support-chat";
import { initPixel, pageView } from "@/lib/pixel";
import { gtPageView } from "@/lib/groundtruth";
import { visitPage } from "@/lib/visits";

const Staff = lazy(() => import("@/pages/staff"));
const Admin = lazy(() => import("@/pages/admin"));

function AppRouter() {
  const [loc] = useLocation();
  const { data: cfg } = useQuery<any>({ queryKey: ["/api/config"] });
  const first = useRef(true);
  const back = useRef(false);
  useEffect(() => { if (!/^\/(preview\/|downloads)/.test(loc)) initPixel(cfg?.metaPixelId); }, [cfg?.metaPixelId, loc]); // preview links are private
  useEffect(() => { gtPageView(); }, [loc]); // first page and every page change
  useEffect(() => { visitPage(); }, [loc]); // our own visit totals
  useEffect(() => { const h = () => { back.current = true; }; window.addEventListener("popstate", h); return () => window.removeEventListener("popstate", h); }, []);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!back.current) window.scrollTo({ top: 0 }); // Back keeps your place in the list
    back.current = false;
    if (!/^\/(admin|staff|preview|downloads)/.test(loc)) pageView();
  }, [loc]);
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/shop"><Shop key="shop" /></Route>
      <Route path="/collections/:slug">{(p) => <Shop key={p.slug} slug={p.slug} />}</Route>
      <Route path="/product/:id/:slug?">{(p) => <Product key={p.id} id={p.id} />}</Route>
      <Route path="/preview/:id">{(p) => <Product key={"preview" + p.id} id={p.id} preview />}</Route>
      <Route path="/digital" component={Digital} />
      <Route path="/digital/free-resources" component={FreeResources} />
      <Route path="/digital/:slug">{(p) => <KitPage key={p.slug} slug={p.slug} />}</Route>
      <Route path="/downloads" component={DownloadsPage} />
      <Route path="/guides" component={Guides} />
      <Route path="/guides/:slug">{(p) => <GuidePage key={p.slug} slug={p.slug} />}</Route>
      <Route path="/checkout" component={Checkout} />
      <Route path="/order/:number" component={OrderStatus} />
      <Route path="/track" component={Track} />
      <Route path="/policies" component={Policies} />
      <Route path="/returns" component={Returns} />
      <Route path="/terms" component={Terms} />
      <Route path="/privacy" component={Privacy} />
      <Route path="/contact" component={Contact} />
      <Route path="/staff"><Suspense fallback={<div className="py-24 text-center text-white/50">Loading…</div>}><Staff /></Suspense></Route>
      <Route path="/admin"><Suspense fallback={<div className="py-24 text-center text-white/50">Loading…</div>}><Admin /></Suspense></Route>
      <Route component={NotFound} />
    </Switch>
  );
}

/** Chat reads saved messages from the browser, so it appears after the page is attached. */
function ClientOnly({ children }: { children: React.ReactNode }) {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(true), []);
  return on ? <>{children}</> : null;
}

export default function App({ client, ssr }: { client: QueryClient; ssr?: { path: string; search: string } }) {
  return (
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <CartProvider>
          <Router {...(ssr ? { ssrPath: ssr.path, ssrSearch: ssr.search } : {})}>
            <div className="min-h-screen bg-[#1E0A3E] text-[#F5F0E6] flex flex-col">
              <Header />
              <main className="flex-1"><AppRouter /></main>
              <Footer />
            </div>
            <CartDrawer />
            <ClientOnly><SupportChat /></ClientOnly>
          </Router>
          <Toaster />
        </CartProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}
