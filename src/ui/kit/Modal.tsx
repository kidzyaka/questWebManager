import React, { useEffect } from 'react';
import { cn } from './cn';

export interface ModalProps {
  open: boolean;
  /** Called on Escape / backdrop click. Omit to make the modal non-dismissable (e.g. during a transfer). */
  onClose?: () => void;
  title?: React.ReactNode;
  icon?: React.ReactNode;
  /** Icon color, e.g. 'text-danger'. */
  iconClassName?: string;
  footer?: React.ReactNode;
  size?: 'md' | 'lg';
  className?: string;
  children?: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  icon,
  iconClassName = 'text-accent',
  footer,
  size = 'md',
  className,
  children,
}) => {
  useEffect(() => {
    if (!open || !onClose) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fade-in"
      onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          'bg-surface rounded-card p-6 w-full shadow-pop space-y-4 animate-pop-in',
          size === 'md' ? 'max-w-md' : 'max-w-lg',
          className,
        )}
      >
        {title && (
          <div className="flex items-center gap-3">
            {icon && <span className={cn('[&>svg]:w-5 [&>svg]:h-5', iconClassName)}>{icon}</span>}
            <h3 className="text-base font-semibold text-fg-strong">{title}</h3>
          </div>
        )}
        {children}
        {footer && <div className="flex justify-end gap-2.5 pt-2">{footer}</div>}
      </div>
    </div>
  );
};
