import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import type { WorldPalette } from "./materials";

export const LightingRig: React.FC<{ palette: WorldPalette }> = ({ palette }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  return (
    <>
      <color attach="background" args={[palette.sky]} />
      <fog attach="fog" args={[palette.sky, 11, 26]} />

      {/* Warm pastel global fill */}
      <hemisphereLight args={[palette.hemiSky, palette.hemiGround, 1.05]} />
      <ambientLight intensity={0.28} color="#FFF8F0" />

      {/* Soft warm key light casting gentle cartoon shadows */}
      <directionalLight
        position={[5.5, 8.5, 6.5]}
        intensity={1.4}
        color={palette.keyLight}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
        shadow-camera-near={1}
        shadow-camera-far={25}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
      />

      {/* Cool back-rim light separating silhouettes cleanly */}
      <directionalLight position={[-5.0, 4.5, -5.0]} intensity={0.62} color={palette.rimLight} />

      {/* Subtle ambient pastel dust motes for living 3D atmosphere */}
      {[
        [-1.8, 2.2, -1.2],
        [1.9, 2.6, -1.0],
        [-0.7, 3.0, 0.2],
        [0.9, 1.9, -1.6],
      ].map(([mx, my, mz], i) => (
        <mesh
          key={i}
          position={[mx + Math.sin(t * 0.7 + i) * 0.25, my + Math.cos(t * 0.9 + i) * 0.15, mz]}
        >
          <sphereGeometry args={[0.032, 8, 8]} />
          <meshBasicMaterial color="#FFFFFF" transparent opacity={0.55} />
        </mesh>
      ))}
    </>
  );
};
