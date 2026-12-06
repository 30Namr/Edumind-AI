import React from 'react';
import { BrandLogo } from './BrandLogo';

interface AuthCardProps {
  subtitle: string;
  children: React.ReactNode;
}

/**
 * Glass card shared by every authentication screen: brand header, accent line, then the form.
 * On short screens (laptops, phones in landscape) the spacing tightens so the whole form stays on screen.
 */
export function AuthCard({ subtitle, children }: AuthCardProps) {
  return (
    <div className="auth-glass w-full max-w-[540px] rounded-[28px] p-5 shadow-glass sm:p-8 lg:p-9 short:sm:p-6 short:lg:p-7">
      <header>
        <div className="flex items-center gap-4">
          <BrandLogo shape="circle" className="h-14 w-14 shrink-0 sm:h-[68px] sm:w-[68px] short:sm:h-14 short:sm:w-14" />
          <div className="min-w-0">
            <h2 className="text-2xl font-extrabold tracking-tight text-ink-900 sm:text-[30px] sm:leading-tight short:sm:text-[26px]">
              EduMind <span className="text-brand-600">AI</span>
            </h2>
            <p className="mt-0.5 text-[13px] leading-snug text-ink-600 sm:text-[15px] short:sm:text-sm">{subtitle}</p>
          </div>
        </div>
        <div
          className="mt-5 h-[3px] w-full rounded-full short:mt-4"
          style={{
            background:
              'linear-gradient(90deg, #0d9488 0 24%, rgba(13,148,136,0.22) 24%, rgba(13,148,136,0) 88%)',
          }}
          aria-hidden="true"
        />
      </header>
      <div className="mt-6 short:mt-4">{children}</div>
    </div>
  );
}
