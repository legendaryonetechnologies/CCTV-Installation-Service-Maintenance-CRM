import React from 'react';
import { cn } from '@/utils/cn';

interface StatCardProps {
  label: string;
  value: string | number;
  hint?: string;
  icon: React.ReactNode;
  tone?: 'primary' | 'cyan' | 'success' | 'warning' | 'critical' | 'pending';
  onClick?: () => void;
  className?: string;
}

const TONE_ICON_BG: Record<NonNullable<StatCardProps['tone']>, string> = {
  primary: 'bg-primary-soft text-primary',
  cyan: 'bg-cyan-soft text-cyan',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  critical: 'bg-critical-soft text-critical',
  pending: 'bg-pending-soft text-pending',
};

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  hint,
  icon,
  tone = 'primary',
  onClick,
  className,
}) => {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'w-full text-left rounded-lg border bg-surface p-3.5 shadow-card transition-all duration-150',
        onClick && 'hover:border-primary/40 hover:shadow-elevated cursor-pointer focus-visible:ring-2 focus-visible:ring-primary',
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[12px] font-medium text-foreground-secondary truncate">{label}</p>
          <p className="mt-1 font-heading text-[22px] sm:text-[26px] font-bold text-foreground tabular-nums leading-tight">
            {value}
          </p>
        </div>
        <div className={cn('flex h-9 w-9 items-center justify-center rounded-md shrink-0', TONE_ICON_BG[tone])}>
          {icon}
        </div>
      </div>
      {hint && <p className="mt-1.5 text-[11.5px] text-muted truncate">{hint}</p>}
    </Tag>
  );
};
