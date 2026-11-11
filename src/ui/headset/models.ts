/**
 * Registry of headset 3D models.
 *
 * Files live in `public/models/` (see public/models/README.md for sources and
 * the optimisation command). Every model here is CC BY — the credit is shown
 * under the viewer, which is what the licence requires.
 */

export type HeadsetId = 'quest2' | 'quest3' | 'quest3s' | 'questPro';

export interface HeadsetModelInfo {
  id: HeadsetId;
  label: string;
  url: string;
  /** `ro.product.device` / `ro.product.name` values reported in the ADB banner. */
  codenames: string[];
  /** Fallback match against `ro.product.model`. */
  modelPattern: RegExp;
  /** Extra yaw (radians) so the visor faces the camera — authors export with different forward axes. */
  yaw?: number;
  /** Optional node-name filter: hide meshes whose name matches (e.g. bundled controllers). */
  hide?: RegExp;
  credit: { title: string; author: string; url: string; license: 'CC BY 4.0' };
}

export const DEFAULT_HEADSET: HeadsetId = 'quest3';

export const HEADSETS: Record<HeadsetId, HeadsetModelInfo> = {
  quest3: {
    id: 'quest3',
    label: 'Meta Quest 3',
    url: '/models/quest-3.glb',
    codenames: ['eureka'],
    modelPattern: /quest\s*3(?!\s*s)/i,
    credit: {
      title: 'Meta Quest 3',
      author: 'ElinHohler',
      url: 'https://sketchfab.com/3d-models/meta-quest-3-65a813833dc04eeeb7d33bdca58c184c',
      license: 'CC BY 4.0',
    },
  },
  quest3s: {
    id: 'quest3s',
    label: 'Meta Quest 3S',
    url: '/models/quest-3s.glb',
    codenames: ['panther'],
    modelPattern: /quest\s*3\s*s/i,
    // Source is posed lying on a table, visor turned to the left; the display stand is sliced off at optimise time.
    yaw: 0.6,
    credit: {
      title: 'Meta Quest 3S',
      author: 'CMBC',
      url: 'https://sketchfab.com/3d-models/meta-quest-3s-177e53c5be9d4afcb34955572d50521e',
      license: 'CC BY 4.0',
    },
  },
  quest2: {
    id: 'quest2',
    label: 'Meta Quest 2',
    url: '/models/quest-2.glb',
    codenames: ['hollywood'],
    modelPattern: /quest\s*2/i,
    credit: {
      title: 'Oculus quest 2',
      author: 'NosTeam',
      url: 'https://sketchfab.com/3d-models/oculus-quest-2-c6a1c2623d224a1bbb81a38915f7e898',
      license: 'CC BY 4.0',
    },
  },
  questPro: {
    id: 'questPro',
    label: 'Meta Quest Pro',
    url: '/models/quest-pro.glb',
    codenames: ['seacliff'],
    modelPattern: /quest\s*pro/i,
    credit: {
      title: 'Meta Quest Pro Headset',
      author: 'varlab',
      url: 'https://sketchfab.com/3d-models/meta-quest-pro-headset-66159a79cfb549c1bbaa23f17cb43267',
      license: 'CC BY 4.0',
    },
  },
};

/**
 * Pick the model for a connected device.
 *
 * The ADB CONNECT banner arrives right after auth, before any shell command:
 *   "device::ro.product.name=eureka;ro.product.model=Quest 3;ro.product.device=eureka;features=…"
 * Codenames are stable across firmware and marketing renames, so try them first.
 */
export function detectHeadset(banner?: string | null, productModel?: string | null): HeadsetId {
  const props = new Map<string, string>();
  for (const part of (banner ?? '').replace(/^device::/, '').split(';')) {
    const [k, v] = part.split('=');
    if (k && v) props.set(k.trim(), v.trim().toLowerCase());
  }
  const codes = [props.get('ro.product.device'), props.get('ro.product.name')].filter(Boolean) as string[];
  const models = Object.values(HEADSETS);

  const byCode = models.find((m) => m.codenames.some((c) => codes.includes(c)));
  if (byCode) return byCode.id;

  const name = productModel || props.get('ro.product.model') || '';
  // Check 3S before 3 — the Quest 3 pattern already excludes "3S", but keep order explicit.
  const byName = models.find((m) => m.modelPattern.test(name));
  return byName?.id ?? DEFAULT_HEADSET;
}
