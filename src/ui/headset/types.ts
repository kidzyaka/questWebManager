import type * as THREE from 'three';

export type HeadsetState = 'disconnected' | 'connecting' | 'authorizing' | 'connected';

/** Colors resolved from the CSS design tokens, so 3D and UI stay in sync. */
export interface HeadsetPalette {
  accent: THREE.Color;
  warning: THREE.Color;
  success: THREE.Color;
  idle: THREE.Color;
}
