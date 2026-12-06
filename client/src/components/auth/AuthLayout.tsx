import React from 'react';
import { motion, type Variants } from 'framer-motion';
import { BarChart3, Brain, ShieldCheck, Star } from 'lucide-react';
import { AuthDecorations } from './AuthDecorations';
import { BrandLogo } from './BrandLogo';
import { HeroIllustration } from './HeroIllustration';

export type AuthVariant = 'login' | 'register' | 'forgot' | 'reset';

const HERO_COPY: Record<AuthVariant, { before: string; accent: string; after: string; description: string }> = {
  login: {
    before: 'Sign In to Your',
    accent: 'Adaptive Learning',
    after: 'Profile',
    description: 'Continue your learning journey with AI-powered personalization.',
  },
  register: {
    before: 'Create Your',
    accent: 'Adaptive Learning',
    after: 'Profile',
    description: 'Join EduMind AI and get a study path that adapts to your pace, goals and strengths.',
  },
  forgot: {
    before: 'Forgot Your',
    accent: 'Password?',
    after: 'No Problem',
    description: "We'll help you get back to your adaptive learning profile in a minute.",
  },
  reset: {
    before: 'Choose a New',
    accent: 'Secure Password',
    after: 'to Continue',
    description: 'Pick something strong that only you know, then jump back into learning.',
  },
};

const FEATURES = [
  { icon: Brain, label: 'Personalized Learning Path' },
  { icon: BarChart3, label: 'Track Your Progress' },
  { icon: Star, label: 'Achieve Your Goals' },
];

const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.09, delayChildren: 0.05 } },
};
// Entrance motion only moves things into place; it never hides them. If animation frames are
// throttled (background tab, embedded preview) the page is still fully visible and readable.
const rise: Variants = {
  hidden: { y: 16 },
  show: { y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
};

interface AuthLayoutProps {
  variant: AuthVariant;
  children: React.ReactNode;
}

/**
 * Responsive shell for every signed-out screen.
 *  - lg+ : two columns that fit the viewport height (hero scales with the screen, the illustration
 *          takes whatever vertical space is left, the card compacts on short laptop screens).
 *  - sm–lg: single column, hero text above the card.
 *  - <sm : just the card.
 */
export function AuthLayout({ variant, children }: AuthLayoutProps) {
  const copy = HERO_COPY[variant];

  return (
    <div className="auth-page relative flex min-h-screen flex-col overflow-x-hidden font-display text-ink-900">
      <AuthDecorations />

      <main className="relative z-10 mx-auto grid w-full max-w-[1500px] flex-1 gap-6 px-4 py-4 sm:px-8 sm:py-10 lg:min-h-[calc(100svh-57px)] lg:grid-cols-[1.1fr_0.9fr] lg:items-stretch lg:gap-8 lg:px-12 lg:py-6 xl:px-16">
        {/* ---------- Left: branding & hero ---------- */}
        <motion.section
          variants={stagger}
          initial="hidden"
          animate="show"
          className="relative hidden min-w-0 flex-col sm:roomy:flex lg:flex lg:justify-center"
        >
          <motion.div variants={rise} className="flex items-center gap-4 lg:gap-5">
            <BrandLogo className="h-14 w-14 sm:h-16 sm:w-16 lg:h-[72px] lg:w-[72px] xl:h-[88px] xl:w-[88px] short:lg:h-16 short:lg:w-16 short:xl:h-[72px] short:xl:w-[72px]" />
            <div className="min-w-0">
              <p className="text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-[38px] lg:leading-none xl:text-[44px] short:xl:text-[38px]">
                EduMind <span className="text-brand-600">AI</span>
              </p>
              <p className="mt-1.5 text-sm text-ink-600 sm:text-base">
                Personalized Learning.{' '}
                <span className="relative font-bold text-ink-900">
                  Smarter Future.
                  <svg
                    viewBox="0 0 200 8"
                    className="absolute -bottom-2 left-0 h-2 w-full text-brand-500"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path d="M2 5C40 1 80 8 120 4s60-2 78-1" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                  </svg>
                </span>
              </p>
            </div>
          </motion.div>

          <motion.div
            key={variant}
            initial={{ y: 10 }}
            animate={{ y: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          >
            <h1 className="mt-8 text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl lg:mt-[clamp(1.25rem,4.5vh,3.5rem)] lg:text-[length:clamp(2.1rem,3.6vw,3.5rem)]">
                {copy.before}
                <br />
                <span className="bg-gradient-to-r from-brand-600 to-[#17b9a4] bg-clip-text text-transparent">
                  {copy.accent}
                </span>{' '}
                {copy.after}
              </h1>
              <p className="mt-4 max-w-md text-base leading-relaxed text-ink-600 sm:text-lg lg:mt-[clamp(0.75rem,2vh,1.25rem)] lg:text-[length:clamp(1rem,1.4vw,1.25rem)] lg:leading-snug">
                {copy.description}
              </p>
          </motion.div>

          <motion.ul
            variants={rise}
            className="mt-7 flex flex-wrap gap-x-8 gap-y-4 lg:mt-[clamp(1rem,3.2vh,2.25rem)] lg:block lg:space-y-[clamp(0.5rem,1.8vh,1rem)]"
          >
            {FEATURES.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-3.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-mint-100 text-brand-600 ring-4 ring-white/60 lg:h-12 lg:w-12 xl:h-[52px] xl:w-[52px] short:xl:h-11 short:xl:w-11">
                  <Icon className="h-5 w-5 lg:h-[22px] lg:w-[22px]" aria-hidden="true" />
                </span>
                <span className="text-base font-semibold text-ink-800 lg:text-[17px] xl:text-lg">{label}</span>
              </li>
            ))}
          </motion.ul>

          {/* Fills whatever vertical space is left, so the scene is never clipped or overlapping. */}
          <motion.div variants={rise} className="pointer-events-none relative hidden min-h-[150px] flex-1 short:min-h-[110px] lg:block">
            <HeroIllustration className="absolute bottom-0 left-[8%] h-full max-h-[400px] w-auto max-w-[92%] drop-shadow-[0_22px_30px_rgba(13,148,136,0.18)]" />
          </motion.div>
        </motion.section>

        {/* ---------- Right: form card ---------- */}
        <section className="flex min-w-0 items-center justify-center lg:justify-end lg:pr-2 xl:pr-8">{children}</section>
      </main>

      <AuthFooter />
    </div>
  );
}

function AuthFooter() {
  return (
    <footer className="relative z-10 border-t border-white/70 bg-mist-100/80 backdrop-blur">
      <div className="mx-auto flex w-full max-w-[1500px] flex-col items-center justify-between gap-1 px-4 py-2.5 text-center text-xs text-ink-600 sm:flex-row sm:gap-1.5 sm:px-8 sm:py-3.5 sm:text-left sm:text-[13px] lg:px-12 xl:px-16">
        <p className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-500/15 text-brand-600">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </span>
          <span>
            <span className="font-medium">Secure &amp; Private</span>
            <span className="mx-2 text-ink-300">•</span>
            <span>Built for Better Learning</span>
          </span>
        </p>
        <p>
          <span className="font-semibold text-ink-800">EduMind AI</span> © 2026
          <span className="mx-2 text-ink-300">|</span>
          Learn <span className="mx-1 text-ink-300">•</span> Practice <span className="mx-1 text-ink-300">•</span> Grow
        </p>
      </div>
    </footer>
  );
}
