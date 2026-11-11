/** Join class names, skipping falsy values. Tiny stand-in for `clsx`. */
export const cn = (...parts: Array<string | false | null | undefined>): string =>
  parts.filter(Boolean).join(' ');
