import { describe, expect, it } from 'vitest';
import { loginSchema, recoverySchema, resetPasswordSchema, signupSchema } from '@/lib/validation/auth';

describe('authentication input validation', () => {
  it('normalizes email and accepts a strong password', () => {
    const result = signupSchema.parse({ email: '  PERSON@Example.COM ', password: 'long-enough-password', next: '/dashboard' });
    expect(result.email).toBe('person@example.com');
    expect(result.next).toBe('/dashboard');
  });

  it('rejects weak passwords and unknown fields', () => {
    expect(() => loginSchema.parse({ email: 'person@example.com', password: 'short' })).toThrow();
    expect(() => loginSchema.parse({ email: 'person@example.com', password: 'long-enough-password', role: 'admin' })).toThrow();
  });

  it('requires matching password reset confirmation', () => {
    expect(() => resetPasswordSchema.parse({ password: 'new-password-123', confirmPassword: 'different-password' })).toThrow();
    expect(resetPasswordSchema.parse({ password: 'new-password-123', confirmPassword: 'new-password-123' }).password).toBe('new-password-123');
  });

  it('validates recovery email input', () => {
    expect(() => recoverySchema.parse({ email: 'not-an-email' })).toThrow();
    expect(recoverySchema.parse({ email: 'PERSON@example.com' }).email).toBe('person@example.com');
  });
});
