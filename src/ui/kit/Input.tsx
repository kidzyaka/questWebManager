import React from 'react';
import { cn } from './cn';

export const inputClass =
  'w-full bg-canvas border border-line rounded-lg px-3 py-2 text-xs text-fg placeholder-fg-subtle ' +
  'transition-colors focus:outline-none focus:border-accent/60 focus:ring-2 focus:ring-accent/15 ' +
  'disabled:opacity-50';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...rest }, ref) => <input ref={ref} className={cn(inputClass, className)} {...rest} />,
);
Input.displayName = 'Input';
