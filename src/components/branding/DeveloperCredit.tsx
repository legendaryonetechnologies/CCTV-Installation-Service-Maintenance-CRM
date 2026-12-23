import React from 'react';
import { BRAND } from '@/config/brand';
import { cn } from '@/utils/cn';

interface DeveloperCreditProps {
  className?: string;
  darkSurface?: boolean;
}

export const DeveloperCredit: React.FC<DeveloperCreditProps> = ({ className, darkSurface = false }) => {
  return (
    <p
      className={cn(
        'text-[11px] leading-tight',
        darkSurface ? 'text-slate-400' : 'text-muted',
        className
      )}
    >
      Powered by{' '}
      <a
        href={BRAND.companyWebsite}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          'font-medium underline-offset-2 hover:underline transition-colors',
          darkSurface ? 'text-cyan-300 hover:text-cyan-200' : 'text-primary hover:opacity-80'
        )}
      >
        {BRAND.companyName}
      </a>
    </p>
  );
};
