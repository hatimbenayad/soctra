import React, { Suspense, useMemo } from "react";
import { RoundedBox, useGLTF } from "@react-three/drei";
import { staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { TOY_MAT } from "./materials";
import type { PropDef, PropEffect, PropState, Vec3 } from "./types";

const GlbPropMesh: React.FC<{ file: string; scale: number }> = ({ file, scale }) => {
  const gltf = useGLTF(staticFile(file));
  const cloned = useMemo(() => gltf.scene.clone(), [gltf.scene]);
  return <primitive object={cloned} scale={scale} />;
};

const ProceduralPropMesh: React.FC<{
  kind: PropDef["kind"];
  color?: string;
  effect: PropEffect;
  t: number;
  beatT: number;
}> = ({ kind, color, effect, t, beatT }) => {
  switch (kind) {
    case "desk":
      return (
        <group>
          <RoundedBox args={[2.1, 0.11, 0.95]} radius={0.04} position={[0, 0.8, 0]} castShadow receiveShadow>
            <meshStandardMaterial color={color ?? "#E6B88A"} {...TOY_MAT.wood} />
          </RoundedBox>
          {[
            [-0.88, -0.35],
            [0.88, -0.35],
            [-0.88, 0.35],
            [0.88, 0.35],
          ].map(([lx, lz], i) => (
            <RoundedBox key={i} args={[0.1, 0.8, 0.1]} radius={0.03} position={[lx, 0.4, lz]} castShadow>
              <meshStandardMaterial color="#334155" {...TOY_MAT.plastic} />
            </RoundedBox>
          ))}
        </group>
      );

    case "laptop":
      return (
        <group>
          <RoundedBox args={[0.62, 0.045, 0.44]} radius={0.02} position={[0, 0.02, 0]} castShadow receiveShadow>
            <meshStandardMaterial color={color ?? "#CBD5E1"} {...TOY_MAT.plastic} />
          </RoundedBox>
          <group position={[0, 0.04, -0.2]} rotation={[-0.25, 0, 0]}>
            <RoundedBox args={[0.62, 0.42, 0.04]} radius={0.02} position={[0, 0.21, 0]} castShadow>
              <meshStandardMaterial color={color ?? "#94A3B8"} {...TOY_MAT.plastic} />
            </RoundedBox>
            <mesh position={[0, 0.21, 0.022]}>
              <planeGeometry args={[0.54, 0.34]} />
              <meshStandardMaterial
                color={effect === "infect" ? "#FF4D6D" : "#38BDF8"}
                emissive={effect === "infect" ? "#FF4D6D" : "#38BDF8"}
                emissiveIntensity={0.45}
              />
            </mesh>
          </group>
        </group>
      );

    case "server": {
      const alertColor = effect === "infect" ? "#FF4D6D" : "#34D399";
      return (
        <group>
          <RoundedBox args={[0.78, 1.55, 0.68]} radius={0.07} position={[0, 0.78, 0]} castShadow receiveShadow>
            <meshStandardMaterial color={color ?? "#334155"} {...TOY_MAT.plastic} />
          </RoundedBox>
          {[0.35, 0.68, 1.02, 1.32].map((ly, i) => (
            <group key={i} position={[0, ly, 0.35]}>
              <mesh position={[0, 0, 0]}>
                <boxGeometry args={[0.58, 0.12, 0.02]} />
                <meshStandardMaterial color="#1E293B" />
              </mesh>
              <mesh position={[0.2, 0, 0.015]}>
                <sphereGeometry args={[0.032, 8, 8]} />
                <meshStandardMaterial
                  color={alertColor}
                  emissive={alertColor}
                  emissiveIntensity={0.6 + Math.sin(t * 8 + i) * 0.4}
                />
              </mesh>
            </group>
          ))}
        </group>
      );
    }

    case "virus": {
      const vColor = color ?? "#FF4D6D";
      return (
        <group rotation={[t * 0.8, t * 1.1, 0]}>
          <mesh castShadow>
            <icosahedronGeometry args={[0.24, 0]} />
            <meshStandardMaterial
              color={vColor}
              emissive={vColor}
              emissiveIntensity={effect === "infect" ? 0.35 : 0.12}
              roughness={0.5}
              flatShading
            />
          </mesh>
          {[
            [0.24, 0, 0],
            [-0.24, 0, 0],
            [0, 0.24, 0],
            [0, -0.24, 0],
            [0, 0, 0.24],
            [0, 0, -0.24],
          ].map(([sx, sy, sz], i) => (
            <mesh key={i} position={[sx, sy, sz]} castShadow>
              <sphereGeometry args={[0.075, 10, 10]} />
              <meshStandardMaterial color="#FF9F1C" roughness={0.45} />
            </mesh>
          ))}
        </group>
      );
    }

    case "padlock": {
      const unlocked = effect === "unlock";
      const shackleY = unlocked ? 0.42 : 0.28;
      const shackleRotY = unlocked ? 0.65 : 0;
      return (
        <group>
          <RoundedBox args={[0.42, 0.38, 0.22]} radius={0.06} position={[0, 0.19, 0]} castShadow>
            <meshStandardMaterial color={unlocked ? "#06D6A0" : (color ?? "#FFB703")} {...TOY_MAT.plastic} />
          </RoundedBox>
          <mesh position={[0, shackleY, 0]} rotation={[0, shackleRotY, 0]} castShadow>
            <torusGeometry args={[0.13, 0.038, 10, 20, Math.PI]} />
            <meshStandardMaterial color="#CBD5E1" roughness={0.4} metalness={0.25} />
          </mesh>
        </group>
      );
    }

    case "coin_stack":
      return (
        <group>
          {[0, 0.08, 0.16, 0.24].map((cy, i) => (
            <mesh key={i} position={[(i % 2) * 0.03, cy + 0.04, 0]} castShadow>
              <cylinderGeometry args={[0.18, 0.18, 0.065, 18]} />
              <meshStandardMaterial color={color ?? "#FFD166"} roughness={0.4} metalness={0.18} />
            </mesh>
          ))}
        </group>
      );

    case "chart_pillar": {
      const growth = effect === "grow" ? Math.min(1, beatT * 1.4) : 1;
      const heights = [0.28, 0.48, 0.72];
      return (
        <group>
          {heights.map((h, i) => {
            const curH = Math.max(0.06, h * growth);
            return (
              <RoundedBox
                key={i}
                args={[0.15, curH, 0.15]}
                radius={0.03}
                position={[(i - 1) * 0.21, curH / 2, 0]}
                castShadow
              >
                <meshStandardMaterial color={i === 2 ? (color ?? "#06D6A0") : "#60A5FA"} {...TOY_MAT.plastic} />
              </RoundedBox>
            );
          })}
        </group>
      );
    }

    case "book":
      return (
        <RoundedBox args={[0.38, 0.09, 0.48]} radius={0.02} position={[0, 0.045, 0]} castShadow>
          <meshStandardMaterial color={color ?? "#EF476F"} {...TOY_MAT.cloth} />
        </RoundedBox>
      );

    case "beaker":
      return (
        <group>
          <mesh position={[0, 0.2, 0]} castShadow>
            <cylinderGeometry args={[0.12, 0.18, 0.4, 16]} />
            <meshStandardMaterial color="#E0F2FE" transparent opacity={0.68} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.12, 0]}>
            <cylinderGeometry args={[0.12, 0.16, 0.22, 16]} />
            <meshStandardMaterial color={color ?? "#06D6A0"} emissive={color ?? "#06D6A0"} emissiveIntensity={0.28} />
          </mesh>
        </group>
      );

    case "magnifying_glass":
      return (
        <group rotation={[0.3, 0, -0.35]}>
          <mesh position={[0, 0.28, 0]} castShadow>
            <torusGeometry args={[0.16, 0.035, 10, 24]} />
            <meshStandardMaterial color={color ?? "#3A86FF"} {...TOY_MAT.plastic} />
          </mesh>
          <mesh position={[0, 0.04, 0]} castShadow>
            <cylinderGeometry args={[0.035, 0.04, 0.24, 12]} />
            <meshStandardMaterial color="#8D5524" {...TOY_MAT.wood} />
          </mesh>
        </group>
      );

    case "rocket":
      return (
        <group rotation={[0, t * 0.7, 0]}>
          <mesh position={[0, 0.25, 0]} castShadow>
            <cylinderGeometry args={[0.14, 0.18, 0.42, 14]} />
            <meshStandardMaterial color="#F8FAFC" {...TOY_MAT.plastic} />
          </mesh>
          <mesh position={[0, 0.56, 0]} castShadow>
            <coneGeometry args={[0.14, 0.22, 14]} />
            <meshStandardMaterial color={color ?? "#FF5A36"} {...TOY_MAT.plastic} />
          </mesh>
        </group>
      );

    case "mug":
      return (
        <group>
          <mesh position={[0, 0.13, 0]} castShadow>
            <cylinderGeometry args={[0.12, 0.11, 0.26, 16]} />
            <meshStandardMaterial color={color ?? "#FF6B6B"} {...TOY_MAT.plastic} />
          </mesh>
          <mesh position={[0.13, 0.13, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <torusGeometry args={[0.065, 0.022, 8, 16, Math.PI]} />
            <meshStandardMaterial color={color ?? "#FF6B6B"} {...TOY_MAT.plastic} />
          </mesh>
        </group>
      );

    case "phone":
      return (
        <RoundedBox args={[0.24, 0.42, 0.04]} radius={0.03} position={[0, 0.22, 0]} castShadow>
          <meshStandardMaterial color={color ?? "#1E293B"} {...TOY_MAT.plastic} />
        </RoundedBox>
      );

    case "whiteboard":
      return (
        <group>
          <RoundedBox args={[2.0, 1.35, 0.1]} radius={0.04} position={[0, 1.55, 0]} castShadow receiveShadow>
            <meshStandardMaterial color="#FFFFFF" {...TOY_MAT.plastic} />
          </RoundedBox>
          <RoundedBox args={[0.1, 1.6, 0.1]} radius={0.03} position={[-0.75, 0.8, 0]} castShadow>
            <meshStandardMaterial color="#64748B" {...TOY_MAT.plastic} />
          </RoundedBox>
          <RoundedBox args={[0.1, 1.6, 0.1]} radius={0.03} position={[0.75, 0.8, 0]} castShadow>
            <meshStandardMaterial color="#64748B" {...TOY_MAT.plastic} />
          </RoundedBox>
        </group>
      );

    default:
      return (
        <mesh position={[0, 0.25, 0]} castShadow>
          <dodecahedronGeometry args={[0.22, 0]} />
          <meshStandardMaterial color={color ?? "#60A5FA"} {...TOY_MAT.plastic} />
        </mesh>
      );
  }
};

export interface Prop3DInstanceProps {
  def: PropDef;
  state?: PropState;
  resolvedPosition: Vec3;
  beatProgress: number;
}

export const Prop3DInstance: React.FC<Prop3DInstanceProps> = ({
  def,
  state,
  resolvedPosition,
  beatProgress,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  if (state?.visible === false) {
    return null;
  }

  const effect = state?.effect ?? "none";
  const baseScale = def.scale ?? 1;
  const pulseMul = effect === "pulse" || effect === "infect" ? 1 + Math.sin(t * 7) * 0.08 : 1;
  const floatY = effect === "float" ? Math.sin(t * 3.1) * 0.08 : 0;
  const shakeX = effect === "shake" ? Math.sin(frame * 1.9) * 0.04 : 0;

  return (
    <group
      position={[resolvedPosition[0] + shakeX, resolvedPosition[1] + floatY, resolvedPosition[2]]}
      rotation={def.rotation ?? [0, 0, 0]}
      scale={baseScale * pulseMul}
    >
      {def.kind === "glb" && def.glbFile ? (
        <Suspense fallback={<ProceduralPropMesh kind="virus" color={def.color} effect={effect} t={t} beatT={beatProgress} />}>
          <GlbPropMesh file={def.glbFile} scale={1} />
        </Suspense>
      ) : (
        <ProceduralPropMesh kind={def.kind} color={def.color} effect={effect} t={t} beatT={beatProgress} />
      )}
    </group>
  );
};
