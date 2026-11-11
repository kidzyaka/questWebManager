import React from 'react';
import { cn } from './cn';

export type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info';

const tones: Record<Tone, string> = {
  neutral: 'bg-raised text-fg-secondary border-line-strong',
  accent: 'bg-accent/10 text-accent border-accent/25',
  success: 'bg-success/10 text-success border-success/25',
  warning: 'bg-warning/10 text-warning border-warning/25',
  danger: 'bg-danger/10 text-danger border-danger/25',
  info: 'bg-info/10 text-info border-info/25',
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
}

export const Badge: React.FC<BadgeProps> = ({ tone = 'neutral', className, ...rest }) => (
  <span
    className={cn(
      'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-medium',
      tones[tone],
      className,
    )}
    {...rest}
  />
);

const dotTones: Record<Tone, string> = {
  neutral: 'bg-fg-subtle',
  accent: 'bg-accent shadow-[0_0_8px_rgb(var(--accent)/0.6)]',
  success: 'bg-success shadow-[0_0_8px_rgb(var(--success)/0.6)]',
  warning: 'bg-warning shadow-[0_0_8px_rgb(var(--warning)/0.6)]',
  danger: 'bg-danger shadow-[0_0_8px_rgb(var(--danger)/0.6)]',
  info: 'bg-info shadow-[0_0_8px_rgb(var(--info)/0.6)]',
};

export const StatusDot: React.FC<{ tone?: Tone; pulse?: boolean; className?: string }> = ({
  tone = 'neutral',
  pulse,
  className,
}) => (
  <span
    aria-hidden
    className={cn('inline-block w-2 h-2 rounded-full shrink-0', dotTones[tone], pulse && 'animate-pulse', className)}
  />
);
