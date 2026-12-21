import { Returns, Terms, Privacy } from "@/pages/legal";
import { Switch, Route, Router, useLocation } from "wouter";
import { useEffect } from "react";
import { useHashLocation } from "wouter/use-hash-location";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { CartProvider } from "@/lib/store";
import { Header, Footer } from "@/components/brand";
import { Home, Shop, Product, CartDrawer, Checkout, OrderStatus, Track, Policies } from "@/pages/shop";
import Admin from "@/pages/admin";
import { SupportChat } from "@/components/support-chat";
import { useQuery } from "@tanstack/react-query";
import { initPixel, pageView } from "@/lib/pixel";
import { useRef } from "react";

function AppRouter() {
  const [loc] = useLocation();
  const { data: cfg } = useQuery<any>({ queryKey: ["/api/config"] });
  const first = useRef(true);
  useEffect(() => { initPixel(cfg?.metaPixelId); }, [cfg?.metaPixelId]);
  useEffect(() => { window.scrollTo({ top: 0 }); if (first.current) first.current = false; else if (!loc.startsWith("/admin")) pageView(); }, [loc]);
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/shop" component={Shop} />
      <Route path="/product/:id" component={Product} />
      <Route path="/checkout" component={Checkout} />
      <Route path="/order/:number" component={OrderStatus} />
      <Route path="/track" component={Track} />
      <Route path="/policies" component={Policies} />
      <Route path="/returns" component={Returns} />
      <Route path="/terms" component={Terms} />
      <Route path="/privacy" component={Privacy} />
      <Route path="/admin" component={Admin} />
      <Route component={NotFound} />
    </Switch>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <CartProvider>
          <Router hook={useHashLocation}>
            <div className="min-h-screen bg-[#07050B] text-white flex flex-col">
              <Header />
              <main className="flex-1"><AppRouter /></main>
              <Footer />
            </div>
            <CartDrawer />
            <SupportChat />
          </Router>
          <Toaster />
        </CartProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}
