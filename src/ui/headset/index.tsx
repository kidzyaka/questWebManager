import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Usb } from 'lucide-react';
import { cn } from '../kit';
import { DEFAULT_HEADSET, HEADSETS, type HeadsetId } from './models';
import type { HeadsetState } from './types';

export type { HeadsetState } from './types';
export { detectHeadset, HEADSETS, DEFAULT_HEADSET, type HeadsetId } from './models';

// three.js + r3f live in their own chunk: the file manager never pays for them.
const HeadsetScene = lazy(() => import('./HeadsetScene'));

function usePrefersReducedMotion(): boolean {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduced, setReduced] = useState(() => window.matchMedia?.(query).matches ?? false);
  useEffect(() => {
    const mql = window.matchMedia?.(query);
    if (!mql) return;
    const onChange = () => setReduced(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Catches WebGL init failures and missing/broken model files. */
class Boundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode; label: string },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    console.warn(`[Headset3D] ${this.props.label} failed, using fallback:`, err);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

const GLOW: Record<HeadsetState, string> = {
  disconnected: 'bg-accent/10',
  connecting: 'bg-accent/25',
  authorizing: 'bg-warning/20',
  connected: 'bg-success/15',
};

const StaticFallback: React.FC = () => (
  <div className="absolute inset-0 flex items-center justify-center">
    <div className="w-16 h-16 rounded-2xl bg-accent/10 border border-accent/20 flex items-center justify-center text-accent">
      <Usb className="w-7 h-7" />
    </div>
  </div>
);

interface ViewerProps {
  model: HeadsetId;
  state: HeadsetState;
  reducedMotion: boolean;
  showCredit: boolean;
}

/** One model + its CC BY credit. If the file can't load, falls back to the default model, then to an icon. */
const Viewer: React.FC<ViewerProps> = ({ model, state, reducedMotion, showCredit }) => {
  const info = HEADSETS[model];
  const fallback =
    model === DEFAULT_HEADSET ? (
      <StaticFallback />
    ) : (
      <Viewer model={DEFAULT_HEADSET} state={state} reducedMotion={reducedMotion} showCredit={showCredit} />
    );

  return (
    <Boundary key={model} label={info.label} fallback={fallback}>
      <Suspense fallback={<StaticFallback />}>
        <HeadsetScene
          model={model}
          state={state}
          reducedMotion={reducedMotion}
          className="!absolute inset-0"
          overlay={
            showCredit && (
              <a
                href={info.credit.url}
                target="_blank"
                rel="noreferrer"
                className="absolute bottom-0 right-1 text-[10px] text-fg-faint hover:text-fg-subtle transition-colors animate-fade-in"
                title={`${info.credit.title} by ${info.credit.author}, ${info.credit.license}`}
              >
                3D: {info.credit.author} · CC BY
              </a>
            )
          }
        />
      </Suspense>
    </Boundary>
  );
};

export interface Headset3DProps {
  state: HeadsetState;
  /** Which headset to show; defaults to Quest 3 (shown before a device is connected). */
  model?: HeadsetId;
  className?: string;
  showCredit?: boolean;
}

/**
 * Interactive 3D headset. Reflects connection state through motion, a
 * state-tinted rim light and a glow behind the model.
 */
export const Headset3D: React.FC<Headset3DProps> = ({
  state,
  model = DEFAULT_HEADSET,
  className,
  showCredit = true,
}) => {
  const reducedMotion = usePrefersReducedMotion();
  const [webgl] = useState(hasWebGL);

  return (
    <div className={cn('relative', className)}>
      {/* Cheap "bloom": a blurred tinted disc behind the model, coloured by state */}
      <div
        aria-hidden
        className={cn(
          'absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-3/5 h-3/5 rounded-full blur-3xl transition-colors duration-700',
          GLOW[state],
          state === 'connecting' && !reducedMotion && 'animate-pulse',
        )}
      />
      {/* Contact shadow */}
      <div
        aria-hidden
        className="absolute left-1/2 bottom-[10%] -translate-x-1/2 w-2/5 h-4 rounded-[100%] bg-black/60 blur-lg"
      />
      {webgl ? (
        <Viewer model={model} state={state} reducedMotion={reducedMotion} showCredit={showCredit} />
      ) : (
        <StaticFallback />
      )}
    </div>
  );
};
