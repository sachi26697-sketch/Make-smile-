import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuthForm } from '@/components/auth/auth-form';
import { AuthPageShell } from '@/components/auth/auth-page-shell';
import { Skeleton } from '@/components/ui/skeleton';

export const metadata: Metadata = { title: 'Login', description: 'Sign in to your MAKE SMILE account.', robots: { index: false, follow: false } };

export default function LoginPage() {
  return (
    <AuthPageShell mode="login">
      <Suspense fallback={<div className="auth-form-wrap"><Skeleton className="skeleton-title" /><Skeleton className="skeleton-text" /><Skeleton className="skeleton-button" /></div>}>
        <AuthForm mode="login" />
      </Suspense>
    </AuthPageShell>
  );
}
