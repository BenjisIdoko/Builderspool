import { AuthSplitScreen } from '@/components/auth-split-screen';
import { AdminSignInForm } from '@/components/admin-signin-form';

export const metadata = { title: 'Ops admin login' };

export default function AdminLoginPage() {
  return (
    <AuthSplitScreen
      eyebrow="Ops admin"
      headline="Run the pool."
      body="Cycles, escrow, verification and haulage — the operations desk for every buyer and seller on Builders Pool."
    >
      <h2 className="mb-1 text-heading-lg text-ink">Ops admin login</h2>
      <AdminSignInForm />
    </AuthSplitScreen>
  );
}
