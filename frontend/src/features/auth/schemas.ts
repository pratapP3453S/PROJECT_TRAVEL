/**
 * Zod schemas — single source of truth for every auth form.
 * Components import these via `useForm({ resolver: zodResolver(schema) })`.
 *
 * Keeping schemas in one file means form-level validation never drifts
 * between e.g. the login form and the profile-page password change.
 */
import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Enter a valid email.'),
  password: z.string().min(1, 'Password is required.'),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  firstName: z.string().min(2, 'Min 2 characters.').max(50),
  lastName: z.string().min(2, 'Min 2 characters.').max(50),
  email: z.string().email('Enter a valid email.'),
  password: z
    .string()
    .min(8, 'At least 8 characters.')
    .regex(/[a-z]/, 'Must include a lower-case letter.')
    .regex(/[A-Z]/, 'Must include an upper-case letter.')
    .regex(/\d/, 'Must include a number.')
    .regex(/[@$!%*?&]/, 'Must include a special character (@$!%*?&).'),
  phone: z.string().optional(),
  role: z.enum(['TRAVELER', 'AGENCY']).default('TRAVELER'),
});
export type RegisterValues = z.infer<typeof registerSchema>;

export const otpSchema = z.object({
  email: z.string().email(),
  code: z
    .string()
    .min(4, 'Code is 6 digits.')
    .max(8)
    .regex(/^\d+$/, 'Numeric code only.'),
});
export type OtpValues = z.infer<typeof otpSchema>;

export const forgotPasswordSchema = z.object({
  email: z.string().email('Enter a valid email.'),
});
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
  email: z.string().email(),
  code: z.string().min(4).max(8).regex(/^\d+$/, 'Numeric code only.'),
  newPassword: z
    .string()
    .min(8)
    .regex(/[a-z]/)
    .regex(/[A-Z]/)
    .regex(/\d/)
    .regex(/[@$!%*?&]/, 'Must include a special character (@$!%*?&).'),
});
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

export const disable2faSchema = z.object({
  password: z.string().min(1, 'Password is required.'),
});
export type Disable2faValues = z.infer<typeof disable2faSchema>;
