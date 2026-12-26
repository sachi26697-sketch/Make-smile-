import type { ReactNode } from 'react';
import { Logo } from '@/components/ui/logo';

type AuthMode = 'login' | 'signup' | 'forgot-password' | 'reset-password';

const labels: Record<AuthMode, string> = {
  login: 'Login',
  signup: 'Sign up',
  'forgot-password': 'Forgot password',
  'reset-password': 'Reset password',
};

export function AuthPageShell({ children, mode }: { children: ReactNode; mode: AuthMode }) {
  return (
    <main className="auth-page">
      <div className="auth-page-topbar"><Logo /></div>
      <div className="auth-layout site-container">
        <section className="auth-story" aria-label="MAKE SMILE">
          <p className="eyebrow">Your next memory starts here</p>
          <h1>A little joy,<br /><em>made personal.</em></h1>
          <p>Create a space for the moments you want to send, keep, and share.</p>
          <div className="auth-hand-note">Create a smile. Share a memory.</div>
        </section>
        <section className="auth-card" aria-label={labels[mode]}>
          {children}
        </section>
      </div>
    </main>
  );
}
