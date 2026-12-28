import { AuthSplitScreen } from '@/components/auth-split-screen';
import { AdminSignInForm } from '@/components/admin-signin-form';

export const metadata = { title: 'Ops admin login' };

export default function AdminLoginPage() {
  return (
    <AuthSplitScreen
      headline="Run the pool."
    >
      <h1 className="mb-7 text-heading-lg text-ink">Ops admin login</h1>
      <AdminSignInForm />
    </AuthSplitScreen>
  );
}
