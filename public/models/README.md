# Headset models

The UI loads these files by name (registry: `src/ui/headset/models.ts`).
Missing file → falls back to `quest-3.glb` → falls back to a static icon.

| File | Device (codename) | Source | Author | License |
|---|---|---|---|---|
| `quest-3.glb` | Quest 3 (`eureka`) — **default** | https://sketchfab.com/3d-models/meta-quest-3-65a813833dc04eeeb7d33bdca58c184c | ElinHohler | CC BY 4.0 |
| `quest-3s.glb` | Quest 3S (`panther`) | https://sketchfab.com/3d-models/quest-3s-with-controllers-448519e4ef0b40619592000db3729aaa | OG_MATTER | CC BY 4.0 |
| `quest-2.glb` | Quest 2 (`hollywood`) | https://sketchfab.com/3d-models/oculus-quest-2-c6a1c2623d224a1bbb81a38915f7e898 | NosTeam | CC BY 4.0 |
| `quest-pro.glb` | Quest Pro (`seacliff`) | https://sketchfab.com/3d-models/meta-quest-pro-headset-66159a79cfb549c1bbaa23f17cb43267 | varlab | CC BY 4.0 |

CC BY requires credit: the viewer shows "3D: <author> · CC BY" linking to the source.
Meta Quest is a trademark of Meta Platforms; these are third-party fan models.

## How these files were produced

Downloaded from Sketchfab as **GLB, 1k textures**, then optimised with
[`scripts/models/optimize.mjs`](../../scripts/models/optimize.mjs) (gltf-transform: drop unused UV sets,
weld, simplify, WebP textures, meshopt compression):

| File | Source size | Simplify ratio | Extra step | Result |
|---|---|---|---|---|
| `quest-3.glb` | 6.7 MB | 0.5 | — | 0.67 MB, 38k tris |
| `quest-3s.glb` | 5.9 MB | 1 (none) | drop controllers + stray helper objects (regex below) | 0.21 MB, 27k tris |
| `quest-2.glb` | 22 MB | 0.3 | drop nodes matching `controller` | 1.2 MB, 80k tris |
| `quest-pro.glb` | 16.8 MB | 0.15 | — | 1.2 MB, 74k tris |

```bash
# one-off tool install (kept out of package.json on purpose)
npm i --no-save @gltf-transform/core@4.1.1 @gltf-transform/functions@4.1.1 \
  @gltf-transform/extensions@4.1.1 meshoptimizer@0.22.0 sharp@0.33.5

node scripts/models/optimize.mjs in.glb public/models/quest-3.glb 0.5
node scripts/models/optimize.mjs in.glb public/models/quest-2.glb 0.3 controller
node scripts/models/optimize.mjs in.glb public/models/quest-3s.glb 1 \
  '^(Object_(40|45|48|50|52|62|64|90|92)(_|$)|Icosphere)'
```

Prefer hand-modelled sources over photogrammetry scans: on Sketchfab a scan usually shows
up as 1 material + 1 texture, with real-world lighting and accessories baked in.

## Adding / replacing a model

1. Download the **GLB (1k textures)** variant from Sketchfab (needs an account) and check the licence is CC BY.
2. Run `optimize.mjs` as above; aim for < 1.5 MB.
3. Add an entry in `src/ui/headset/models.ts` (file name, codename, credit).
   If the visor doesn't face the camera, set `yaw` (radians) for that entry.
