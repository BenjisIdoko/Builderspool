import { ViewTransition } from 'react';
import { CartProvider } from '@/lib/cart/CartContext';
import { getCurrentBuyer } from '@/lib/buyer/auth';
import { getCartLinesForBuyer } from '@/lib/cart/store';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { MobileTabBar } from '@/components/mobile-tab-bar';
import { InstallPrompt } from '@/components/install-prompt';

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const buyer = await getCurrentBuyer();
  const initialLines = buyer ? await getCartLinesForBuyer(buyer.id) : [];

  return (
    <CartProvider buyerId={buyer?.id ?? null} initialLines={initialLines}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-ink focus:px-4 focus:py-3 focus:text-white"
      >
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" className="flex flex-1 flex-col">
        <ViewTransition default="page-fade">{children}</ViewTransition>
      </main>
      <SiteFooter />
      <MobileTabBar />
      <InstallPrompt app="shop" name="BuildersPool" className="bottom-[calc(76px+env(safe-area-inset-bottom))] md:bottom-4" />
    </CartProvider>
  );
}
