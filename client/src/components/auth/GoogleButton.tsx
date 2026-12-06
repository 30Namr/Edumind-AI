import { useEffect, useRef } from 'react';

interface GoogleIdentity {
  accounts: {
    id: {
      initialize: (config: {
        client_id: string;
        callback: (response: { credential?: string }) => void;
        ux_mode?: 'popup' | 'redirect';
      }) => void;
      renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
    };
  };
}

declare global {
  interface Window {
    google?: GoogleIdentity;
  }
}

const GSI_SRC = 'https://accounts.google.com/gsi/client';
let gsiLoader: Promise<void> | null = null;

function loadGoogleScript(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!gsiLoader) {
    gsiLoader = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = GSI_SRC;
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => {
        gsiLoader = null;
        reject(new Error('Could not load Google sign-in.'));
      };
      document.head.appendChild(script);
    });
  }
  return gsiLoader;
}

function GoogleLogo({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path fill="#EA4335" d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z" />
      <path fill="#4285F4" d="M46.980 24.550c0-1.570-.15-3.090-.38-4.550H24v9.020h12.940c-.58 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z" />
      <path fill="#FBBC05" d="M10.530 28.590c-.48-1.450-.76-2.990-.76-4.590s.27-3.140.76-4.590l-7.980-6.190C.92 16.460 0 20.120 0 24c0 3.880.92 7.540 2.560 10.780l7.970-6.190z" />
      <path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z" />
    </svg>
  );
}

interface GoogleButtonProps {
  /** Google OAuth client ID from the server; `null` means Google sign-in isn't configured. */
  clientId: string | null;
  disabled?: boolean;
  onCredential: (credential: string) => void;
  onLoadError: () => void;
}

/**
 * "Continue with Google". Google's own (invisible) button is layered over this branded one, so the
 * click opens Google's real consent popup and returns a signed ID token that the server verifies.
 * Renders nothing unless the server has a client ID, so users never see a button that can't work.
 */
export function GoogleButton({ clientId, disabled, onCredential, onLoadError }: GoogleButtonProps) {
  if (!clientId) return null;
  return <ConfiguredGoogleButton clientId={clientId} disabled={disabled} onCredential={onCredential} onLoadError={onLoadError} />;
}

function ConfiguredGoogleButton({
  clientId,
  disabled,
  onCredential,
  onLoadError,
}: Omit<GoogleButtonProps, 'clientId'> & { clientId: string }) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const callbacks = useRef({ onCredential, onLoadError });
  callbacks.current = { onCredential, onLoadError };

  useEffect(() => {
    if (!clientId || !overlayRef.current) return;
    let cancelled = false;
    const host = overlayRef.current;

    loadGoogleScript()
      .then(() => {
        if (cancelled || !window.google) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          ux_mode: 'popup',
          callback: (response) => {
            if (response.credential) callbacks.current.onCredential(response.credential);
          },
        });
        host.innerHTML = '';
        window.google.accounts.id.renderButton(host, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          width: Math.max(200, Math.round(host.getBoundingClientRect().width)),
        });
      })
      .catch(() => {
        if (!cancelled) callbacks.current.onLoadError();
      });

    return () => {
      cancelled = true;
    };
  }, [clientId]);

  return (
    <div className={`relative ${disabled ? 'opacity-60' : ''}`}>
      {/* Visual only: the real, accessible control is Google's button layered on top. */}
      <div
        aria-hidden="true"
        className="flex h-[54px] w-full items-center justify-center gap-3 rounded-2xl border border-[#d5e1ee] bg-white text-[16px] font-semibold text-ink-900 shadow-field transition-all duration-200 sm:h-[58px] short:h-12"
      >
        <GoogleLogo />
        Continue with Google
      </div>
      <div
        ref={overlayRef}
        className={`absolute inset-0 overflow-hidden rounded-2xl opacity-[0.01] ${disabled ? 'pointer-events-none' : ''}`}
      />
    </div>
  );
}
