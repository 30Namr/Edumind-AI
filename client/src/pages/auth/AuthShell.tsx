import { motion } from 'framer-motion';
import { ROUTES } from '@/config/routes.config';
import { AuthCard } from '@/components/auth/AuthCard';
import { AuthLayout, type AuthVariant } from '@/components/auth/AuthLayout';
import { LoginPage } from './LoginPage';
import { RegisterPage } from './RegisterPage';
import { ForgotPasswordPage } from './ForgotPasswordPage';
import { ResetPasswordPage } from './ResetPasswordPage';

export interface AuthPageProps {
  onNavigate: (path: string, options?: { replace?: boolean }) => void;
}

const VARIANT_BY_PATH: Record<string, AuthVariant> = {
  [ROUTES.login]: 'login',
  [ROUTES.register]: 'register',
  [ROUTES.forgotPassword]: 'forgot',
  [ROUTES.resetPassword]: 'reset',
};

const SUBTITLES: Record<AuthVariant, string> = {
  login: 'Sign in to your adaptive learning profile',
  register: 'Create your adaptive learning profile',
  forgot: 'Reset access to your learning profile',
  reset: 'Set a new password for your profile',
};

const PAGES: Record<AuthVariant, (props: AuthPageProps) => JSX.Element> = {
  login: LoginPage,
  register: RegisterPage,
  forgot: ForgotPasswordPage,
  reset: ResetPasswordPage,
};

/**
 * One persistent layout for every signed-out screen. Only the card swaps, so moving between
 * sign in, register and reset is a quick slide-in instead of a full page reload. The card is never
 * hidden while it animates (no exit animation, no opacity-0 start), so it can't get stuck invisible.
 */
export function AuthShell({ path, onNavigate }: AuthPageProps & { path: string }) {
  const variant = VARIANT_BY_PATH[path] ?? 'login';
  const Page = PAGES[variant];

  return (
    <AuthLayout variant={variant}>
      <motion.div
        key={variant}
        className="w-full max-w-[540px]"
        initial={{ y: 22, scale: 0.98, opacity: 0.75 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      >
        <AuthCard subtitle={SUBTITLES[variant]}>
          <Page onNavigate={onNavigate} />
        </AuthCard>
      </motion.div>
    </AuthLayout>
  );
}
