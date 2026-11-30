import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { Role } from '@prisma/client';
import { CheckCircleIcon, XCircleIcon } from '@phosphor-icons/react/ssr';
import { verifyEmailToken } from '@/lib/auth/emailVerification';
import { getBuyerIdFromSession } from '@/lib/buyer/session';
import { getSellerActor } from '@/lib/seller/session';
import { getCurrentAdmin } from '@/lib/admin/session';
import { AuthSplitScreen } from '@/components/auth-split-screen';

export const metadata = { title: 'Verify your email' };

// Where each kind of account works. Sellers and their staff share the seller
// portal; anyone else without a portal of their own goes to the shop.
function dashboardFor(role: Role): { href: string; label: string } {
  if (role === 'SELLER' || role === 'SELLER_STAFF') return { href: '/seller', label: 'Go to your dashboard' };
  if (role === 'ADMIN') return { href: '/admin', label: 'Go to the admin dashboard' };
  if (role === 'BUYER') return { href: '/account', label: 'Go to your account' };
  return { href: '/', label: 'Back to BuildersPool' };
}

// Is the person who verified already signed in, in this browser, as that account?
async function signedInAs(userId: string): Promise<boolean> {
  const [buyerId, seller, admin] = await Promise.all([getBuyerIdFromSession(), getSellerActor(), getCurrentAdmin()]);
  return buyerId === userId || seller?.userId === userId || admin?.id === userId;
}

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const result = token ? await verifyEmailToken(token) : { error: 'This verification link is missing its token.' };

  if ('success' in result) {
    const target = dashboardFor(result.role);
    // Signed in already: straight back to work. Otherwise the button below
    // leads there, through the sign-in page.
    if (await signedInAs(result.userId)) redirect(target.href);

    return (
      <AuthSplitScreen headline="Verify your email." body="Confirming your email helps keep your account secure.">
        <CheckCircleIcon className="mb-3 size-8 text-success" />
        <h1 className="mb-1 text-2xl font-semibold tracking-tight text-ink">Email verified</h1>
        <p className="mb-7 text-sm text-muted-foreground">Your email address is confirmed. Sign in to carry on.</p>
        <Link href={target.href} className="text-sm font-medium text-brand hover:underline">
          {target.label}
        </Link>
      </AuthSplitScreen>
    );
  }

  return (
    <AuthSplitScreen headline="Verify your email." body="Confirming your email helps keep your account secure.">
      <XCircleIcon className="mb-3 size-8 text-danger" />
      <h1 className="mb-1 text-2xl font-semibold tracking-tight text-ink">Couldn&apos;t verify</h1>
      <p className="mb-7 text-sm text-danger">{result.error}</p>
      <Link href="/" className="text-sm font-medium text-brand hover:underline">
        Back to BuildersPool
      </Link>
    </AuthSplitScreen>
  );
}
