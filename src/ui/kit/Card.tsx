import React from 'react';
import { cn } from './cn';

type Padding = 'none' | 'sm' | 'md' | 'lg';
const paddings: Record<Padding, string> = { none: '', sm: 'p-3', md: 'p-5', lg: 'p-6' };

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: Padding;
  /** `inset` = recessed tile inside another card. */
  tone?: 'default' | 'inset';
}

export const Card: React.FC<CardProps> = ({
  padding = 'lg',
  tone = 'default',
  className,
  ...rest
}) => (
  <div
    className={cn(
      tone === 'default'
        ? 'bg-surface border border-line rounded-card shadow-card'
        : 'bg-canvas/60 border border-line rounded-lg',
      paddings[padding],
      className,
    )}
    {...rest}
  />
);

export interface CardHeaderProps {
  icon?: React.ReactNode;
  title: React.ReactNode;
  /** Right-aligned slot: badge, button, etc. */
  action?: React.ReactNode;
  className?: string;
}

export const CardHeader: React.FC<CardHeaderProps> = ({ icon, title, action, className }) => (
  <div className={cn('flex items-center justify-between gap-3 mb-4', className)}>
    <div className="flex items-center gap-2.5 text-sm font-medium text-fg-secondary">
      {icon && <span className="text-fg-muted [&>svg]:w-4 [&>svg]:h-4">{icon}</span>}
      <span>{title}</span>
    </div>
    {action}
  </div>
);
