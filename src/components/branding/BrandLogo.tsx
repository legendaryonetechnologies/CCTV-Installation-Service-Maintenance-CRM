import React, { useState } from 'react';
import { BRAND } from '@/config/brand';
import { cn } from '@/utils/cn';

interface BrandLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  darkSurface?: boolean;
}

const SIZE_CLASSES = {
  sm: 'h-7 w-7',
  md: 'h-8 w-8',
  lg: 'h-10 w-10',
  xl: 'h-14 w-14',
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  className,
  size = 'md',
  showText = false,
  darkSurface = false,
}) => {
  const [src, setSrc] = useState<string>(BRAND.localLogoPath);

  return (
    <div className={cn('inline-flex items-center gap-2.5 shrink-0', className)}>
      <img
        src={src}
        alt={`${BRAND.companyName} Official Logo`}
        onError={() => {
          if (src !== BRAND.remoteLogoFallback) {
            setSrc(BRAND.remoteLogoFallback);
          }
        }}
        className={cn(SIZE_CLASSES[size], 'object-contain shrink-0')}
      />
      {showText && (
        <div className="flex flex-col leading-tight min-w-0">
          <span
            className={cn(
              'font-heading font-bold tracking-tight truncate',
              size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-lg' : 'text-[15px]',
              darkSurface ? 'text-white' : 'text-foreground'
            )}
          >
            {BRAND.shortName}
          </span>
          <span
            className={cn(
              'text-[10px] font-medium truncate uppercase tracking-wider',
              darkSurface ? 'text-slate-300' : 'text-muted'
            )}
          >
            Operations CRM
          </span>
        </div>
      )}
    </div>
  );
};
