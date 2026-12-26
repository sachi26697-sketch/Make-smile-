import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthPageShell } from '@/components/auth/auth-page-shell';
import { ResetPasswordForm } from '@/components/auth/reset-password-form';
import { getCurrentUser } from '@/server/supabase/server';

export const metadata: Metadata = {
  title: 'Reset password',
  robots: { index: false, follow: false },
};

export default async function ResetPasswordPage() {
  const { user, configured } = await getCurrentUser();
  if (configured && !user) redirect('/login?error=confirmation');
  return <AuthPageShell mode="reset-password"><ResetPasswordForm /></AuthPageShell>;
}
