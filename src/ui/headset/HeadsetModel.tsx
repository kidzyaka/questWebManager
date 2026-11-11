import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useLoader, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { HEADSETS, type HeadsetId } from './models';
import type { HeadsetPalette, HeadsetState } from './types';

/** All models are normalised to this width (scene units), whatever scale the author used. */
const TARGET_SIZE = 2.2;

interface StateTarget {
  rim: keyof HeadsetPalette;
  sway: number; // idle yaw amplitude (rad)
  pitch: number; // base pitch (rad), positive = nod toward viewer
  rimIntensity: number;
}

const TARGETS: Record<HeadsetState, StateTarget> = {
  disconnected: { rim: 'accent', sway: 0.55, pitch: 0.08, rimIntensity: 2.0 },
  connecting: { rim: 'accent', sway: 0.2, pitch: 0.1, rimIntensity: 3.2 },
  authorizing: { rim: 'warning', sway: 0, pitch: 0.24, rimIntensity: 3.0 },
  connected: { rim: 'success', sway: 0.3, pitch: 0.08, rimIntensity: 2.4 },
};

export interface HeadsetModelProps {
  model: HeadsetId;
  state: HeadsetState;
  palette: HeadsetPalette;
  reducedMotion: boolean;
  /** Fired after the first frame with the model in it — used to fade the canvas in. */
  onReady?: () => void;
}

/**
 * Loads a headset GLB, centres and scales it, and animates it according to
 * the connection state. Suspends while loading; throws (→ error boundary) if
 * the file is missing.
 */
export const HeadsetModel: React.FC<HeadsetModelProps> = ({ model, state, palette, reducedMotion, onReady }) => {
  const info = HEADSETS[model];
  const gltf = useLoader(GLTFLoader, info.url, (loader) => loader.setMeshoptDecoder(MeshoptDecoder));
  const invalidate = useThree((s) => s.invalidate);

  // Normalise: clone (the loader caches the original), centre on the bbox, fit TARGET_SIZE.
  const object = useMemo(() => {
    const root = gltf.scene.clone(true);
    if (info.hide) {
      root.traverse((o) => {
        if (info.hide!.test(o.name)) o.visible = false;
      });
    }
    root.rotation.y = info.yaw ?? 0;
    root.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(root, true);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const scale = TARGET_SIZE / Math.max(size.x, size.y, size.z || 1);

    const wrapper = new THREE.Group();
    root.position.sub(center);
    wrapper.add(root);
    wrapper.scale.setScalar(scale);
    return wrapper;
  }, [gltf, info]);

  const root = useRef<THREE.Group>(null);
  const rim = useRef<THREE.DirectionalLight>(null);
  const t = useRef({ yaw: -0.5, pitch: 0, time: 0, rimIntensity: 0, color: palette.accent.clone() });

  useFrame((frame, delta) => {
    const g = root.current;
    const light = rim.current;
    if (!g || !light) return;
    const target = TARGETS[state];
    const s = t.current;
    const dt = Math.min(delta, 0.05); // no jump after a backgrounded tab resumes
    s.time += dt;

    if (reducedMotion) {
      s.yaw = -0.4;
      s.pitch = target.pitch;
      s.rimIntensity = target.rimIntensity;
      s.color.copy(palette[target.rim]);
    } else {
      // Lean gently toward the cursor.
      const px = frame.pointer.x * 0.3;
      const py = -frame.pointer.y * 0.12;
      const yawTarget = Math.sin(s.time * 0.45) * target.sway - (target.sway > 0 ? 0.3 : 0) + px;
      s.yaw = THREE.MathUtils.damp(s.yaw, yawTarget, 2.5, dt);
      s.pitch = THREE.MathUtils.damp(s.pitch, target.pitch + py, 3, dt);
      s.rimIntensity = THREE.MathUtils.damp(s.rimIntensity, target.rimIntensity, 4, dt);
      s.color.lerp(palette[target.rim], 1 - Math.exp(-5 * dt));
      g.position.y = Math.sin(s.time * 1.1) * 0.04;
    }

    g.rotation.set(s.pitch, s.yaw, 0);
    light.color.copy(s.color);
    light.intensity = s.rimIntensity;
  });

  // On-demand rendering (reduced motion): redraw when inputs change.
  useEffect(() => {
    invalidate();
  }, [state, model, reducedMotion, invalidate]);

  useEffect(() => {
    const id = requestAnimationFrame(() => onReady?.());
    return () => cancelAnimationFrame(id);
  }, [object, onReady]);

  return (
    <>
      {/* State-tinted rim light from behind outlines the silhouette on the dark UI */}
      <directionalLight ref={rim} position={[-4, 2, -4]} />
      <group ref={root}>
        <primitive object={object} />
      </group>
    </>
  );
};
