"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  HouseIcon,
  SquaresFourIcon,
  ShoppingCartIcon,
  UserIcon,
} from "@phosphor-icons/react";
import { formatBadgeCount } from "@/lib/format";
import { useCart } from "@/lib/cart/CartContext";

const TABS = [
  {
    href: "/",
    label: "Home",
    icon: HouseIcon,
    match: (p: string) => p === "/",
  },
  {
    href: "/catalog",
    label: "Catalogue",
    icon: SquaresFourIcon,
    match: (p: string) => p.startsWith("/catalog"),
  },
  {
    href: "/cart",
    label: "Cart",
    icon: ShoppingCartIcon,
    match: (p: string) => p.startsWith("/cart"),
  },
  {
    href: "/account",
    label: "Account",
    icon: UserIcon,
    match: (p: string) => p.startsWith("/account"),
  },
];

// Native-style bottom tab bar for phones (per the BuyerMobileApp handoff).
// Hidden on pushed screens — product detail and checkout — like the
// prototype, where those have their own sticky action bar / back button.
export function MobileTabBar() {
  const pathname = usePathname();
  const { itemCount } = useCart();

  const hidden =
    pathname.startsWith("/checkout") || /^\/catalog\/[^/]+/.test(pathname);
  if (hidden) return null;

  return (
    <>
      {/* Reserves room so the fixed bar never covers the footer. */}
      <div
        aria-hidden
        className="h-[calc(64px+env(safe-area-inset-bottom))] md:hidden"
      />
      <nav
        data-tab-bar
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-hairline bg-surface/95 backdrop-blur-[10px] select-none px-2 pt-2 pb-[calc(4px+env(safe-area-inset-bottom))] md:hidden"
      >
        {TABS.map(({ href, label, icon: Icon, match }) => {
          const active = match(pathname);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-h-12 flex-1 flex-col items-center justify-center gap-[3px] text-xs transition-[color,scale] duration-150 active:scale-[0.96] ${active ? "font-semibold text-orange-text" : "font-medium text-muted-foreground"}`}
            >
              <Icon
                weight={active ? "fill" : "regular"}
                className="size-[22px]"
              />
              {label}
              {label === "Cart" && itemCount > 0 && (
                <span className="absolute top-0.5 left-1/2 ml-3 flex h-[15px] min-w-[15px] items-center justify-center rounded-full bg-cta px-[3px] text-xs font-semibold text-white">
                  {formatBadgeCount(itemCount)}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
