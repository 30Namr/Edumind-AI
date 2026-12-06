import { forwardRef, useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { TextField, type TextFieldProps } from './TextField';

/** Password input with a show/hide toggle. Everything else is forwarded to TextField. */
export const PasswordField = forwardRef<HTMLInputElement, Omit<TextFieldProps, 'type' | 'trailing' | 'icon'>>(
  function PasswordField(props, ref) {
    const [visible, setVisible] = useState(false);
    const Toggle = visible ? EyeOff : Eye;

    return (
      <TextField
        ref={ref}
        icon={Lock}
        type={visible ? 'text' : 'password'}
        trailing={
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Hide password' : 'Show password'}
            aria-pressed={visible}
            className="-mr-2.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-400 transition-colors hover:bg-mist-100 hover:text-brand-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500"
          >
            <Toggle className="h-5 w-5" aria-hidden="true" />
          </button>
        }
        {...props}
      />
    );
  }
);
