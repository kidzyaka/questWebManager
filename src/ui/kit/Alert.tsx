import React from 'react';
import { cn } from './cn';
import type { Tone } from './Badge';

const tones: Record<Tone, string> = {
  neutral: 'bg-raised/60 border-line text-fg-secondary',
  accent: 'bg-accent/[0.07] border-accent/20 text-fg-secondary',
  success: 'bg-success/[0.07] border-success/20 text-success',
  warning: 'bg-warning/[0.07] border-warning/20 text-warning',
  danger: 'bg-danger/[0.07] border-danger/20 text-danger',
  info: 'bg-info/[0.07] border-info/20 text-info',
};

export interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  tone?: Tone;
  icon?: React.ReactNode;
}

export const Alert: React.FC<AlertProps> = ({ tone = 'neutral', icon, className, children, ...rest }) => (
  <div
    role={tone === 'danger' ? 'alert' : undefined}
    className={cn('flex items-start gap-3 p-3.5 rounded-lg border text-xs', tones[tone], className)}
    {...rest}
  >
    {icon && <span className="shrink-0 mt-px [&>svg]:w-4 [&>svg]:h-4">{icon}</span>}
    <div className="min-w-0 flex-1">{children}</div>
  </div>
);
