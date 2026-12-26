import type { Metadata } from 'next';
import { AuthPageShell } from '@/components/auth/auth-page-shell';
import { RecoveryForm } from '@/components/auth/recovery-form';

export const metadata: Metadata = {
  title: 'Forgot password',
  description: 'Request a secure MAKE SMILE password reset link.',
  robots: { index: false, follow: false },
};

export default function ForgotPasswordPage() {
  return <AuthPageShell mode="forgot-password"><RecoveryForm /></AuthPageShell>;
}
