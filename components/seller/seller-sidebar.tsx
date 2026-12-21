'use client';

import Link from 'next/link';
import { LogoTile } from '@/components/logo';
import { usePathname } from 'next/navigation';
import {
  ClipboardTextIcon,
  GaugeIcon,
  GearIcon,
  IdentificationCardIcon,
  ReceiptIcon,
  StackIcon,
  TagIcon,
  TruckIcon,
  UsersThreeIcon,
  WalletIcon,
} from '@phosphor-icons/react/ssr';
import { signOutSeller } from '@/app/seller/actions';
import type { getSellerProfile } from '@/lib/queries/sellerPortal';
import { kycStatusTone, pillClass } from '@/lib/statusColors';
import { Avatar } from '@/components/avatar';
import { SidebarSearchTrigger } from '@/components/portal-search';

const KYC_BADGE_LABEL: Record<string, string> = {
  NOT_SUBMITTED: 'Not started',
  PENDING: 'Pending',
  APPROVED: 'Verified',
  REJECTED: 'Rejected',
  SUSPENDED: 'Suspended',
};

const LINK_GROUPS = [
  {
    label: 'Overview',
    links: [{ href: '/seller', label: 'Dashboard', icon: GaugeIcon }],
  },
  {
    label: 'Commerce',
    links: [
      { href: '/seller/listings', label: 'My listings', icon: TagIcon },
      { href: '/seller/rfqs', label: 'RFQs', icon: ClipboardTextIcon },
      { href: '/seller/bids', label: 'My bids', icon: StackIcon },
      { href: '/seller/orders', label: 'Orders', icon: ReceiptIcon },
      { href: '/seller/allocations', label: 'Allocations', icon: TruckIcon },
      { href: '/seller/payouts', label: 'Payouts', icon: WalletIcon },
    ],
  },
  {
    label: 'Account',
    links: [
      { href: '/seller/kyc', label: 'KYC verification', icon: IdentificationCardIcon },
      { href: '/seller/team', label: 'Team', icon: UsersThreeIcon, ownerOnly: true },
      { href: '/seller/settings', label: 'Settings', icon: GearIcon },
    ],
  },
];

export function SellerSidebar({
  profile,
  isOwner,
  tiersOn = false,
}: {
  profile: NonNullable<Awaited<ReturnType<typeof getSellerProfile>>>;
  isOwner: boolean;
  tiersOn?: boolean;
}) {
  const pathname = usePathname();

  return (
    <aside className="hidden w-[264px] shrink-0 flex-col self-start overflow-y-auto bg-ink text-white [scrollbar-width:thin] lg:sticky lg:top-0 lg:flex lg:h-svh">
      <Link href="/seller" className="flex items-center justify-between gap-2 border-b border-white/10 px-[18px] py-[22px] pb-4 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70">
        <span className="flex items-center gap-2.5">
          <LogoTile className="size-9" />
          <span className="leading-tight">
            <span className="block font-display text-sm font-semibold tracking-[-0.02em] text-white">BUILDERS<span className="text-orange">POOL</span></span>
            <span className="block text-xs font-semibold tracking-wide text-white/70">Seller portal</span>
          </span>
        </span>
      </Link>

      <div className="px-[18px] pt-3.5 pb-2">
        <SidebarSearchTrigger />
      </div>

      <nav className="flex flex-col gap-5 p-3">
        {LINK_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="mb-1.5 px-3 text-xs font-semibold tracking-wide text-white/50 uppercase">
              {group.label}
            </div>
            <div className="flex flex-col gap-1">
              {group.links.filter((link) => isOwner || !('ownerOnly' in link && link.ownerOnly)).map((link) => {
                const active = link.href === '/seller' ? pathname === '/seller' : pathname.startsWith(link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-white/70 ${
                      active ? 'bg-white/15 text-white' : 'text-white/75 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <link.icon className="size-4.5" />
                    <span className="flex-1">{link.label}</span>
                    {link.href === '/seller/kyc' && (
                      <span className={`rounded-full px-1.5 py-0.5 text-xs font-semibold ${pillClass(profile.suspendedAt || profile.kycStatus === 'SUSPENDED' ? 'danger' : tiersOn ? 'info' : kycStatusTone(profile.kycStatus))}`}>
                        {profile.suspendedAt || profile.kycStatus === 'SUSPENDED' ? 'Suspended' : tiersOn ? `Tier ${profile.verificationTier}` : KYC_BADGE_LABEL[profile.kycStatus]}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="mt-auto p-3.5">
        <div
          className="flex items-center gap-2.5 rounded-lg border border-white/15 bg-white/10 px-3 py-2.5"
          title={profile.regionsServed.join(', ')}
        >
          <Avatar
            name={profile.user.businessName ?? profile.user.name}
            className="size-8 shrink-0 bg-white! text-xs text-ink!"
          />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-white">
              {profile.user.businessName ?? profile.user.name}
            </div>
            <form action={signOutSeller}>
              <button type="submit" className="-my-2 rounded-sm py-2 text-xs text-white/75 outline-none hover:text-white hover:underline focus-visible:ring-2 focus-visible:ring-white/70">
                Log out
              </button>
            </form>
          </div>
        </div>
      </div>
    </aside>
  );
}
