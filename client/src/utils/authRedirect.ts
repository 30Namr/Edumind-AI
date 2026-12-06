import { ROUTES } from '@/config/routes.config';
import type { UserProfile } from '@/types';

/** Pages shown to signed-out visitors. A signed-in user hitting the first three is sent onward. */
export const GUEST_ONLY_PATHS: string[] = [ROUTES.login, ROUTES.register, ROUTES.forgotPassword];
export const AUTH_PATHS: string[] = [...GUEST_ONLY_PATHS, ROUTES.resetPassword];

const KNOWN_APP_PATHS = new Set<string>(
  Object.values(ROUTES).filter((p) => !AUTH_PATHS.includes(p))
);

/** Only same-site, known, non-auth paths are honoured — never an arbitrary `?redirect=` URL. */
export function sanitizeRedirect(raw: string | null | undefined): string | null {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return null;
  const pathname = raw.split(/[?#]/)[0];
  return KNOWN_APP_PATHS.has(pathname) ? raw : null;
}

export function buildLoginUrl(fromPath: string): string {
  const safe = sanitizeRedirect(fromPath);
  return safe && safe !== ROUTES.dashboard
    ? `${ROUTES.login}?redirect=${encodeURIComponent(safe)}`
    : ROUTES.login;
}

export function getRedirectParam(): string | null {
  return sanitizeRedirect(new URLSearchParams(window.location.search).get('redirect'));
}

/** Where a user lands right after signing in: onboarding first, then their requested page, then their home. */
export function getPostLoginPath(user: UserProfile, redirect?: string | null): string {
  if (user.role !== 'admin' && !user.onboardingCompleted) return ROUTES.onboarding;
  const safe = sanitizeRedirect(redirect);
  if (safe) return safe;
  return user.role === 'admin' ? ROUTES.admin : ROUTES.dashboard;
}
