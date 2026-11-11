import React from 'react';
import { cn } from './cn';

export interface ProgressProps {
  /** 0..100 */
  value: number;
  tone?: 'accent' | 'danger' | 'success' | 'warning';
  size?: 'sm' | 'md';
  /** Minimum visible width in percent, so tiny values still show a sliver. */
  min?: number;
  className?: string;
  label?: string;
}

const fills = {
  accent: 'bg-gradient-to-r from-accent/70 to-accent',
  danger: 'bg-danger',
  success: 'bg-success',
  warning: 'bg-warning',
};

export const Progress: React.FC<ProgressProps> = ({
  value,
  tone = 'accent',
  size = 'sm',
  min = 0,
  className,
  label,
}) => {
  const pct = Math.max(min, Math.min(100, Number.isFinite(value) ? value : 0));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      aria-label={label}
      className={cn(
        'w-full bg-canvas rounded-full overflow-hidden border border-line',
        size === 'sm' ? 'h-2' : 'h-2.5',
        className,
      )}
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-300 ease-out', fills[tone])}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
};
