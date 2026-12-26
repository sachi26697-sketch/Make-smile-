import { z } from 'zod';

export const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address').max(254);
export const passwordSchema = z.string().min(8, 'Use at least 8 characters').max(128);

export const signupSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  next: z.string().max(2048).optional(),
}).strict();

export const loginSchema = signupSchema;

export const recoverySchema = z.object({ email: emailSchema }).strict();

export const resetPasswordSchema = z.object({
  password: passwordSchema,
  confirmPassword: passwordSchema,
}).strict().refine((value) => value.password === value.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});
