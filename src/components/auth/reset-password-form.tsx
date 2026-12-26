'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { isSupabaseConfigured } from '@/lib/supabase/browser';
import { Icon } from '@/components/ui/icon';
import { AuthSetupNotice } from './auth-setup-notice';

export function ResetPasswordForm() {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isSupabaseConfigured()) return <AuthSetupNotice />;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setIsSubmitting(true);
    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password, confirmPassword }),
      });
      const data = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(data.error || 'We could not update your password. Please try again.');
      setMessage('Your password has been updated. You can now sign in with the new password.');
      setPassword('');
      setConfirmPassword('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-form-wrap">
      <p className="eyebrow">Choose a new password</p>
      <h2>Secure your account.</h2>
      <p className="auth-intro">Use at least 8 characters and confirm your new password.</p>
      <form className="auth-form" onSubmit={handleSubmit}>
        <label htmlFor="new-password">New password</label>
        <input id="new-password" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" />
        <label htmlFor="confirm-new-password">Confirm new password</label>
        <input id="confirm-new-password" name="confirmPassword" type="password" autoComplete="new-password" required minLength={8} maxLength={128} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Repeat your new password" />
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        {message ? <p className="form-success" role="status">{message}</p> : null}
        <button type="submit" className="button button-primary button-lg auth-submit" disabled={isSubmitting || Boolean(message)}>
          <span>{isSubmitting ? 'Updating…' : 'Update password'}</span>
          {!isSubmitting ? <Icon name="arrow-right" className="button-icon" /> : null}
        </button>
      </form>
      {message ? <p className="auth-switch"><Link href="/login" className="text-link">Continue to sign in</Link></p> : null}
      <p className="auth-privacy"><Icon name="shield" /> Your new password is sent only to Supabase Auth.</p>
    </div>
  );
}
