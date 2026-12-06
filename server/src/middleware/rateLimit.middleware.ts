import rateLimit from 'express-rate-limit';

const json429 = (message: string) => ({ success: false, message });

// Brute-force protection for credential endpoints, layered on top of the global /api limiter.
// Successful logins don't count against the budget.
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: json429('Too many sign-in attempts. Please wait a few minutes and try again.'),
});

export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: json429('Too many accounts created from this network. Please try again later.'),
});

export const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: json429('Too many password reset requests. Please wait a few minutes and try again.'),
});
