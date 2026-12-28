import { AuthSplitScreen } from '@/components/auth-split-screen';
import { SellerSignUpForm } from '@/components/seller-signup-form';

export const metadata = { title: 'Seller sign up' };

export default function SellerSignUpPage() {
  return (
    <AuthSplitScreen
      headline="Supply real construction demand."
    >
      <SellerSignUpForm />
    </AuthSplitScreen>
  );
}
