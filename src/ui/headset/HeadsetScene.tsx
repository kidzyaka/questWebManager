import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { HeadsetModel } from './HeadsetModel';
import type { HeadsetId } from './models';
import type { HeadsetPalette, HeadsetState } from './types';

/** Read an `R G B` channel token from :root (see src/index.css) as a THREE.Color. */
function tokenColor(name: string, fallback: string): THREE.Color {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
  const [r, g, b] = raw.split(/\s+/).map(Number);
  if ([r, g, b].some((n) => !Number.isFinite(n))) return new THREE.Color(fallback);
  return new THREE.Color(r / 255, g / 255, b / 255);
}

/** Soft studio reflections without shipping an HDR file. */
const StudioEnvironment: React.FC = () => {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.7;
    return () => {
      scene.environment = null;
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
};

export interface HeadsetSceneProps {
  model: HeadsetId;
  state: HeadsetState;
  reducedMotion: boolean;
  className?: string;
  /** Rendered next to the canvas, only once the model is visible (licence credit). */
  overlay?: React.ReactNode;
}

const HeadsetScene: React.FC<HeadsetSceneProps> = ({
  model,
  state,
  reducedMotion,
  className,
  overlay,
}) => {
  const palette = useMemo<HeadsetPalette>(
    () => ({
      accent: tokenColor('accent', '#7c8cff'),
      warning: tokenColor('warning', '#fbbf24'),
      success: tokenColor('success', '#34d399'),
      idle: tokenColor('fg-subtle', '#6a7082'),
    }),
    [],
  );

  // Fade in once the model is actually on screen, instead of popping in.
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);

  return (
    <>
      <Canvas
        className={className}
        style={{ opacity: ready ? 1 : 0, transition: 'opacity 600ms ease-out' }}
        frameloop={reducedMotion ? 'demand' : 'always'}
        dpr={[1, 2]}
        camera={{ position: [0, 0.5, 5.4], fov: 30 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
        onCreated={({ camera }) => camera.lookAt(0, 0, 0)}
        aria-hidden
      >
        <StudioEnvironment />
        <ambientLight intensity={0.2} />
        <directionalLight position={[3, 4, 5]} intensity={1.6} />
        <Suspense fallback={null}>
          <HeadsetModel
            model={model}
            state={state}
            palette={palette}
            reducedMotion={reducedMotion}
            onReady={onReady}
          />
        </Suspense>
      </Canvas>
      {ready && overlay}
    </>
  );
};

export default HeadsetScene;
