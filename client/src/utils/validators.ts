// Client-side validation. The server enforces the same rules (server/src/utils/validators.ts).

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;

export function validateEmail(email: string): string | null {
  const value = email.trim();
  if (!value) return 'Email is required.';
  const pattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  return pattern.test(value) && value.length <= 254 ? null : 'Please enter a valid email address.';
}

export function validatePassword(password: string): string | null {
  if (!password) return 'Password is required.';
  if (password.length < PASSWORD_MIN_LENGTH) return 'Password must be at least 8 characters long.';
  if (password.length > PASSWORD_MAX_LENGTH) return 'Password must be 72 characters or fewer.';
  if (!/[A-Z]/.test(password)) return 'Include at least one uppercase letter.';
  if (!/[0-9]/.test(password)) return 'Include at least one number.';
  return null;
}

export function validateFullName(name: string): string | null {
  const value = name.trim();
  if (!value) return 'Full name is required.';
  if (value.length < 2) return 'Full name must be at least 2 characters long.';
  if (value.length > 80) return 'Full name must be 80 characters or fewer.';
  return null;
}

export function validateConfirmPassword(password: string, confirm: string): string | null {
  if (!confirm) return 'Please confirm your password.';
  return password === confirm ? null : 'Passwords do not match.';
}

export interface PasswordRequirement {
  id: string;
  label: string;
  met: boolean;
  /** Bonus requirements strengthen the meter but are not enforced. */
  bonus?: boolean;
}

export interface PasswordStrength {
  /** 0 = nothing typed, 1 = Weak … 4 = Strong */
  score: 0 | 1 | 2 | 3 | 4;
  label: '' | 'Weak' | 'Fair' | 'Good' | 'Strong';
  requirements: PasswordRequirement[];
}

const STRENGTH_LABELS = ['', 'Weak', 'Fair', 'Good', 'Strong'] as const;

/**
 * Fail any enforced rule and the meter stays at "Weak". Once the rules are met the password is
 * "Fair"; a symbol and 12+ characters each lift it one more step.
 */
export function getPasswordStrength(password: string): PasswordStrength {
  const hasSymbol = /[^A-Za-z0-9]/.test(password);
  const requirements: PasswordRequirement[] = [
    { id: 'length', label: 'At least 8 characters', met: password.length >= PASSWORD_MIN_LENGTH },
    { id: 'upper', label: 'One uppercase letter', met: /[A-Z]/.test(password) },
    { id: 'number', label: 'One number', met: /[0-9]/.test(password) },
    { id: 'symbol', label: 'A symbol (optional, stronger)', met: hasSymbol, bonus: true },
  ];

  if (!password) return { score: 0, label: '', requirements };

  const rulesMet = requirements.filter((r) => !r.bonus).every((r) => r.met);
  const score = rulesMet ? 2 + (hasSymbol ? 1 : 0) + (password.length >= 12 ? 1 : 0) : 1;
  return {
    score: score as PasswordStrength['score'],
    label: STRENGTH_LABELS[score],
    requirements,
  };
}
