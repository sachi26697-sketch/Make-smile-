'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { isSupabaseConfigured } from '@/lib/supabase/browser';
import { safeNextPath } from '@/lib/utils/navigation';
import { Icon } from '@/components/ui/icon';
import { AuthSetupNotice } from './auth-setup-notice';

type AuthResponse = { error?: string; message?: string; authenticated?: boolean; next?: string };

const queryErrors: Record<string, string> = {
  configuration: 'Supabase Auth is not configured yet. Please contact the site owner.',
  confirmation: 'We could not confirm that link. Request a new link and try again.',
  signout: 'We could not sign you out. Please try again.',
};

export function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const searchParams = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(() => queryErrors[searchParams.get('error') ?? ''] ?? '');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const template = searchParams.get('template');
  const plan = searchParams.get('plan');
  const requestedNext = searchParams.get('next');
  const checkoutParams = new URLSearchParams();
  if (template) checkoutParams.set('template', template);
  if (plan) checkoutParams.set('plan', plan);
  const inferredCheckoutNext = template && plan ? `/dashboard/checkout?${checkoutParams.toString()}` : null;
  const next = safeNextPath(requestedNext ?? inferredCheckoutNext);
  const isSignup = mode === 'signup';

  if (!isSupabaseConfigured()) return <AuthSetupNotice />;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    setIsSubmitting(true);
    try {
      const response = await fetch(isSignup ? '/api/auth/signup' : '/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, next }),
      });
      const data = await response.json().catch(() => ({})) as AuthResponse;
      if (!response.ok) throw new Error(data.error || 'We could not complete that request. Please try again.');
      if (isSignup && !data.authenticated) {
        setMessage(data.message || 'Check your inbox to confirm your email, then come back to sign in.');
        return;
      }
      window.location.assign(data.next || next);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  const otherMode = isSignup ? 'login' : 'signup';
  const queryParams = new URLSearchParams();
  if (template) queryParams.set('template', template);
  if (plan) queryParams.set('plan', plan);
  if (requestedNext) queryParams.set('next', requestedNext);
  const queryString = queryParams.toString();
  const query = queryString ? `?${queryString}` : '';

  return (
    <div className="auth-form-wrap">
      <p className="eyebrow">{isSignup ? 'Create your account' : 'Welcome back'}</p>
      <h2>{isSignup ? 'Let’s make a memory.' : 'Good to see you again.'}</h2>
      <p className="auth-intro">
        {isSignup
          ? 'Sign up to keep your personal website workspace together.'
          : 'Sign in to visit your websites and account space.'}
        {template ? <span className="auth-template-note">You selected a template demo.</span> : null}
      </p>
      <form className="auth-form" onSubmit={handleSubmit}>
        <label htmlFor={`${mode}-email`}>Email address</label>
        <input id={`${mode}-email`} name="email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
        <label htmlFor={`${mode}-password`}>Password</label>
        <input id={`${mode}-password`} name="password" type="password" autoComplete={isSignup ? 'new-password' : 'current-password'} required minLength={8} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" />
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        {message ? <p className="form-success" role="status">{message}</p> : null}
        <button type="submit" className="button button-primary button-lg auth-submit" disabled={isSubmitting}>
          <span>{isSubmitting ? 'Please wait…' : isSignup ? 'Create account' : 'Sign in'}</span>
          {!isSubmitting ? <Icon name="arrow-right" className="button-icon" /> : null}
        </button>
      </form>
      {!isSignup ? <p className="auth-forgot"><Link href="/forgot-password" className="text-link">Forgot password?</Link></p> : null}
      <p className="auth-switch">
        {isSignup ? 'Already have an account?' : 'New to MAKE SMILE?'}{' '}
        <Link href={`/${otherMode}${query}`} className="text-link">{isSignup ? 'Sign in' : 'Create an account'}</Link>
      </p>
      <p className="auth-privacy"><Icon name="shield" /> Your credentials stay with Supabase Auth.</p>
    </div>
  );
}
