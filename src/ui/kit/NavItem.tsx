import React from 'react';
import { cn } from './cn';

export interface NavItemProps {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}

export const NavItem: React.FC<NavItemProps> = ({ icon, label, active, disabled, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-current={active ? 'page' : undefined}
    className={cn(
      'group relative flex items-center gap-3 px-3 h-9 rounded-lg text-sm transition-colors w-full text-left',
      '[&>svg]:w-4 [&>svg]:h-4',
      disabled
        ? 'text-fg-faint cursor-not-allowed'
        : active
          ? 'bg-accent/10 text-fg-strong font-medium'
          : 'text-fg-muted hover:bg-raised hover:text-fg',
    )}
  >
    {/* Active indicator rail */}
    <span
      aria-hidden
      className={cn(
        'absolute left-0 top-1/2 -translate-y-1/2 h-4 w-0.5 rounded-full bg-accent transition-opacity',
        active ? 'opacity-100' : 'opacity-0',
      )}
    />
    <span className={cn('[&>svg]:w-4 [&>svg]:h-4', active && 'text-accent')}>{icon}</span>
    {label}
  </button>
);

export const NavSection: React.FC<{ title: string; children: React.ReactNode; className?: string }> = ({
  title,
  children,
  className,
}) => (
  <div className={cn('flex flex-col gap-0.5', className)}>
    <div className="text-[11px] font-semibold text-fg-subtle uppercase tracking-wider mb-1.5 px-3">
      {title}
    </div>
    {children}
  </div>
);
