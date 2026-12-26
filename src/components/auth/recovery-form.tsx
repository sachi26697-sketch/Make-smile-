'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { isSupabaseConfigured } from '@/lib/supabase/browser';
import { Icon } from '@/components/ui/icon';
import { AuthSetupNotice } from './auth-setup-notice';

export function RecoveryForm() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isSupabaseConfigured()) return <AuthSetupNotice />;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    setIsSubmitting(true);
    try {
      const response = await fetch('/api/auth/recovery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await response.json().catch(() => ({})) as { error?: string; message?: string };
      if (!response.ok) throw new Error(data.error || 'We could not send a reset link. Please try again.');
      setMessage(data.message || 'If an account exists for this email, a password reset link has been sent.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-form-wrap">
      <p className="eyebrow">Account recovery</p>
      <h2>Forgot your password?</h2>
      <p className="auth-intro">Enter your email and we’ll send a secure reset link if the account exists.</p>
      <form className="auth-form" onSubmit={handleSubmit}>
        <label htmlFor="recovery-email">Email address</label>
        <input id="recovery-email" name="email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        {message ? <p className="form-success" role="status">{message}</p> : null}
        <button type="submit" className="button button-primary button-lg auth-submit" disabled={isSubmitting}>
          <span>{isSubmitting ? 'Sending…' : 'Send reset link'}</span>
          {!isSubmitting ? <Icon name="arrow-right" className="button-icon" /> : null}
        </button>
      </form>
      <p className="auth-switch"><Link href="/login" className="text-link">Back to sign in</Link></p>
      <p className="auth-privacy"><Icon name="shield" /> Reset links expire and can only be used once.</p>
    </div>
  );
}
