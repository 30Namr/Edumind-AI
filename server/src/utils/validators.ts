// Server-side validation. Mirrors client/src/utils/validators.ts — never trust the client alone.

export const PASSWORD_MIN_LENGTH = 8;
// bcrypt only hashes the first 72 bytes, so longer passwords add no security.
export const PASSWORD_MAX_LENGTH = 72;

// Reserved for the administrator account, so nobody can register it as a normal learner first.
export const ADMIN_EMAIL = 'admin@edumind.ai';

const EMAIL_PATTERN =/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateEmail(email: unknown): string | null {
  if (typeof email !== 'string' || !email.trim()) return 'Email is required.';
  const value = email.trim();
  if (value.length > 254 || !EMAIL_PATTERN.test(value)) return 'Please enter a valid email address.';
  return null;
}

export function validatePassword(password: unknown): string | null {
  if (typeof password !== 'string' || !password) return 'Password is required.';
  if (password.length < PASSWORD_MIN_LENGTH) return 'Password must be at least 8 characters long.';
  if (password.length > PASSWORD_MAX_LENGTH) return 'Password must be 72 characters or fewer.';
  if (!/[A-Z]/.test(password)) return 'Password must include at least one uppercase letter.';
  if (!/[0-9]/.test(password)) return 'Password must include at least one number.';
  return null;
}

export function validateFullName(name: unknown): string | null {
  if (typeof name !== 'string' || !name.trim()) return 'Full name is required.';
  const value = name.trim();
  if (value.length < 2) return 'Full name must be at least 2 characters long.';
  if (value.length > 80) return 'Full name must be 80 characters or fewer.';
  return null;
}
