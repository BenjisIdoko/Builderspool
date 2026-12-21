import Link from 'next/link';
import { redirect } from 'next/navigation';
import { MapPinIcon, SignOutIcon } from '@phosphor-icons/react/ssr';
import { getSellerActor } from '@/lib/seller/session';
import { maybeAdvanceCycles } from '@/lib/bidding';
import { getSellerProfile } from '@/lib/queries/sellerPortal';
import { tiersEnabled } from '@/lib/verification/access';
import { signOutSeller } from '@/app/seller/actions';
import { getNotificationsForSeller } from '@/lib/notifications';
import { kycStatusTone, pillClass } from '@/lib/statusColors';
import { SellerSidebar } from '@/components/seller/seller-sidebar';
import { NotificationBell } from '@/components/seller/notification-bell';
import { MobileNav } from '@/components/mobile-nav';
import { SellerAccountMenu } from '@/components/seller/seller-account-menu';
import { LogoMark } from '@/components/logo';
import { Avatar } from '@/components/avatar';
import { SellerTabBar } from '@/components/seller/seller-tab-bar';
import { InstallPrompt } from '@/components/install-prompt';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PortalTopbar } from '@/components/portal-topbar';
import { SearchProvider } from '@/components/portal-search';

// Phones: Open cycles / My bids / Orders / Payouts are bottom tabs and Settings
// is the header avatar, so the menu only holds what has no other way in.
const LINKS = [
  { href: '/seller/allocations', label: 'Allocations' },
  { href: '/seller/kyc', label: 'KYC verification' },
];
const OWNER_LINKS = [{ href: '/seller/team', label: 'Team' }];

const KYC_LABEL: Record<string, string> = {
  NOT_SUBMITTED: 'KYC not started',
  PENDING: 'KYC pending review',
  APPROVED: 'KYC verified',
  REJECTED: 'KYC rejected',
  SUSPENDED: 'Account suspended',
};

export default async function SellerDashboardLayout({ children }: { children: React.ReactNode }) {
  const actor = await getSellerActor();
  if (!actor) redirect('/seller/login');
  const sellerId = actor.sellerId;

  // Keeps the daily timeline honest on hosting plans that only run a daily cron.
  await maybeAdvanceCycles();

  const profile = await getSellerProfile(sellerId);
  const tiersOn = await tiersEnabled();
  if (!profile) redirect('/seller/login');

  const { notifications, unreadCount } = await getNotificationsForSeller(sellerId);

  return (
    <SearchProvider portal="seller">
      <div className="flex flex-1">
        <SellerSidebar profile={profile} isOwner={actor.isOwner} tiersOn={tiersOn} />
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-16 items-center gap-3 border-b border-border bg-surface/95 px-5 backdrop-blur lg:hidden">
            <MobileNav
              links={actor.isOwner ? [...LINKS, ...OWNER_LINKS] : LINKS}
              title="Seller portal"
              hideFrom="lg"
              footer={
                <>
                  <div className="mb-1 text-sm font-semibold text-ink">
                    {profile.user.businessName ?? profile.user.name}
                  </div>
                  <div className="mb-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <MapPinIcon className="size-3.5" />
                    {profile.regionsServed.join(', ')}
                  </div>
                  <Badge variant="outline" className={`mb-3 w-fit ${pillClass(tiersOn ? 'info' : kycStatusTone(profile.kycStatus))}`}>
                    {tiersOn ? `Tier ${profile.verificationTier}` : KYC_LABEL[profile.kycStatus]}
                  </Badge>
                  <form action={signOutSeller}>
                    <Button type="submit" variant="ghost" size="sm" className="w-full justify-start gap-2 px-2">
                      <SignOutIcon className="size-4" />
                      Log out
                    </Button>
                  </form>
                </>
              }
            />
            <Link href="/seller" className="flex min-h-11 items-center gap-2 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <LogoMark className="size-7" />
              <span className="text-sm font-medium tracking-tight text-ink">Seller portal</span>
            </Link>
            <div className="ml-auto flex items-center gap-1">
              <NotificationBell notifications={notifications} unreadCount={unreadCount} />
              <Link href="/seller/settings" aria-label="Settings" className="flex size-11 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <Avatar name={profile.user.businessName ?? profile.user.name} className="size-9 text-xs" />
              </Link>
            </div>
          </header>
          <PortalTopbar
            portal="seller"
            name={profile.user.businessName ?? profile.user.name}
            bellSlot={<NotificationBell notifications={notifications} unreadCount={unreadCount} />}
            accountSlot={<SellerAccountMenu name={profile.user.businessName ?? profile.user.name} isOwner={actor.isOwner} />}
          />
          <main className="flex flex-1 flex-col">{children}</main>
          <SellerTabBar />
          <InstallPrompt app="seller" name="BP Seller" className="bottom-[calc(76px+env(safe-area-inset-bottom))] lg:bottom-4" />
        </div>
      </div>
    </SearchProvider>
  );
}
