import React from "react";
import { RoundedBox } from "@react-three/drei";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { TOY_MAT, type WorldPalette } from "./materials";
import type { EnvironmentKind } from "./types";

const StylizedPlant: React.FC<{ position: [number, number, number]; scale?: number }> = ({
  position,
  scale = 1,
}) => (
  <group position={position} scale={scale}>
    <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[0.24, 0.17, 0.48, 12]} />
      <meshStandardMaterial color="#E07A5F" {...TOY_MAT.plastic} />
    </mesh>
    <mesh position={[0, 0.65, 0]} castShadow>
      <dodecahedronGeometry args={[0.32, 0]} />
      <meshStandardMaterial color="#52B788" {...TOY_MAT.cloth} />
    </mesh>
    <mesh position={[-0.18, 0.82, 0.1]} castShadow>
      <dodecahedronGeometry args={[0.2, 0]} />
      <meshStandardMaterial color="#74C69D" {...TOY_MAT.cloth} />
    </mesh>
    <mesh position={[0.18, 0.78, -0.08]} castShadow>
      <dodecahedronGeometry args={[0.18, 0]} />
      <meshStandardMaterial color="#40916C" {...TOY_MAT.cloth} />
    </mesh>
  </group>
);

const WindowBackdrop: React.FC<{ position: [number, number, number]; palette: WorldPalette }> = ({
  position,
  palette,
}) => (
  <group position={position}>
    <RoundedBox args={[2.5, 1.85, 0.14]} radius={0.05} castShadow receiveShadow>
      <meshStandardMaterial color="#FFFFFF" {...TOY_MAT.plastic} />
    </RoundedBox>
    <mesh position={[0, 0, 0.05]}>
      <planeGeometry args={[2.22, 1.56]} />
      <meshStandardMaterial color={palette.sky} emissive={palette.sky} emissiveIntensity={0.32} roughness={0.2} />
    </mesh>
    {/* Mullion cross bars */}
    <mesh position={[0, 0, 0.08]}>
      <boxGeometry args={[0.08, 1.6, 0.05]} />
      <meshStandardMaterial color="#FFFFFF" {...TOY_MAT.plastic} />
    </mesh>
    <mesh position={[0, 0, 0.08]}>
      <boxGeometry args={[2.25, 0.08, 0.05]} />
      <meshStandardMaterial color="#FFFFFF" {...TOY_MAT.plastic} />
    </mesh>
  </group>
);

export const MiniatureEnvironment: React.FC<{
  kind: EnvironmentKind;
  palette: WorldPalette;
}> = ({ kind, palette }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const isOutdoor = kind === "nature" || kind === "history_street" || kind === "network_world";

  return (
    <group>
      {/* Main miniature diorama ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <circleGeometry args={[12, 48]} />
        <meshStandardMaterial
          color={kind === "nature" ? "#8CE08A" : palette.floor}
          roughness={0.92}
          metalness={0.0}
        />
      </mesh>

      {/* Cozy center stage pad / rug */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0.1]} receiveShadow>
        <circleGeometry args={[3.4, 36]} />
        <meshStandardMaterial
          color={kind === "nature" ? "#E9D8A6" : palette.floorAlt}
          roughness={0.9}
          metalness={0.0}
        />
      </mesh>

      {/* Indoor architectural enclosure for room worlds */}
      {!isOutdoor ? (
        <group>
          {/* Back wall */}
          <RoundedBox args={[11.5, 5.2, 0.28]} radius={0.06} position={[0, 2.5, -3.3]} receiveShadow>
            <meshStandardMaterial color={palette.wall} {...TOY_MAT.cloth} />
          </RoundedBox>
          {/* Left wall */}
          <RoundedBox args={[0.28, 5.2, 8.2]} radius={0.06} position={[-5.4, 2.5, 0.6]} receiveShadow>
            <meshStandardMaterial color={palette.wall} {...TOY_MAT.cloth} />
          </RoundedBox>
          {/* Right wall */}
          <RoundedBox args={[0.28, 5.2, 8.2]} radius={0.06} position={[5.4, 2.5, 0.6]} receiveShadow>
            <meshStandardMaterial color={palette.wall} {...TOY_MAT.cloth} />
          </RoundedBox>
          {/* Baseboard trim */}
          <mesh position={[0, 0.15, -3.14]} receiveShadow>
            <boxGeometry args={[11.2, 0.3, 0.08]} />
            <meshStandardMaterial color={palette.trim} {...TOY_MAT.plastic} />
          </mesh>

          <WindowBackdrop position={[-2.1, 2.45, -3.14]} palette={palette} />

          {/* Wall shelf & decorative books/cube */}
          <group position={[2.25, 2.35, -3.02]}>
            <RoundedBox args={[1.9, 0.12, 0.4]} radius={0.03} castShadow>
              <meshStandardMaterial color="#D4A373" {...TOY_MAT.wood} />
            </RoundedBox>
            {[-0.5, -0.34, -0.18].map((bx, i) => (
              <RoundedBox
                key={i}
                args={[0.13, 0.42, 0.26]}
                radius={0.02}
                position={[bx, 0.26, 0]}
                castShadow
              >
                <meshStandardMaterial color={["#FF6B6B", "#4EA8DE", "#FFD166"][i]} {...TOY_MAT.cloth} />
              </RoundedBox>
            ))}
            <mesh position={[0.45, 0.22, 0]} rotation={[0, t * 0.4, 0]} castShadow>
              <octahedronGeometry args={[0.18, 0]} />
              <meshStandardMaterial color={palette.accent} {...TOY_MAT.plastic} />
            </mesh>
          </group>

          <StylizedPlant position={[-3.3, 0, -2.2]} scale={1.15} />
          <StylizedPlant position={[3.35, 0, -2.1]} scale={0.95} />
        </group>
      ) : null}

      {/* Environment-specific world features */}
      {kind === "tech_lab" || kind === "science_lab" ? (
        <group>
          {/* Floating gentle holo ring */}
          <mesh position={[0, 3.2 + Math.sin(t * 1.4) * 0.08, -2.1]} rotation={[0.4, t * 0.35, 0]}>
            <torusGeometry args={[0.72, 0.05, 12, 32]} />
            <meshStandardMaterial color={palette.accent} emissive={palette.accent} emissiveIntensity={0.3} />
          </mesh>
          {/* Side cabinet console */}
          <group position={[-2.9, 0.55, -1.2]}>
            <RoundedBox args={[0.9, 1.1, 0.7]} radius={0.08} castShadow receiveShadow>
              <meshStandardMaterial color="#E2E8F0" {...TOY_MAT.plastic} />
            </RoundedBox>
            <mesh position={[0, 0.25, 0.36]}>
              <planeGeometry args={[0.62, 0.35]} />
              <meshStandardMaterial color="#38BDF8" emissive="#38BDF8" emissiveIntensity={0.45} />
            </mesh>
          </group>
        </group>
      ) : null}

      {kind === "network_world" ? (
        <group>
          {/* Pastel cyber studio rear enclosure */}
          <RoundedBox args={[11.5, 5.2, 0.28]} radius={0.08} position={[0, 2.5, -3.5]} receiveShadow>
            <meshStandardMaterial color="#E8EEF9" {...TOY_MAT.cloth} />
          </RoundedBox>
          <RoundedBox args={[0.28, 5.2, 8.5]} radius={0.06} position={[-5.4, 2.5, 0.4]} receiveShadow>
            <meshStandardMaterial color="#E8EEF9" {...TOY_MAT.cloth} />
          </RoundedBox>
          <RoundedBox args={[0.28, 5.2, 8.5]} radius={0.06} position={[5.4, 2.5, 0.4]} receiveShadow>
            <meshStandardMaterial color="#E8EEF9" {...TOY_MAT.cloth} />
          </RoundedBox>
          {/* Glowing horizontal data bus tubes */}
          {[1.1, 1.5, 2.8].map((hy, hi) => (
            <mesh key={hi} position={[0, hy, -3.3]}>
              <boxGeometry args={[10.8, 0.08, 0.08]} />
              <meshStandardMaterial color={hi === 1 ? palette.accent2 : palette.accent} emissive={palette.accent} emissiveIntensity={0.28} />
            </mesh>
          ))}
          {/* Illuminated data display panels on rear wall */}
          {[-2.4, 2.4].map((wx, wi) => (
            <group key={wi} position={[wx, 2.25, -3.28]}>
              <RoundedBox args={[1.9, 1.25, 0.1]} radius={0.05} castShadow>
                <meshStandardMaterial color="#334155" {...TOY_MAT.plastic} />
              </RoundedBox>
              <mesh position={[0, 0, 0.06]}>
                <planeGeometry args={[1.65, 1.0]} />
                <meshStandardMaterial color="#38BDF8" emissive="#38BDF8" emissiveIntensity={0.35} />
              </mesh>
            </group>
          ))}
          {/* Pastel cyber pedestals & glowing octahedrons */}
          {[-2.5, 0, 2.5].map((x, idx) => (
            <group key={idx} position={[x, 0, -2.3]}>
              <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.62, 0.78, 0.7, 6]} />
                <meshStandardMaterial color="#CBD5E1" {...TOY_MAT.plastic} />
              </mesh>
              <mesh position={[0, 1.15 + Math.sin(t * 2 + idx) * 0.09, 0]} rotation={[0, t * 0.6 + idx, 0]} castShadow>
                <octahedronGeometry args={[0.28, 0]} />
                <meshStandardMaterial color={idx === 1 ? palette.accent2 : palette.accent} emissive={palette.accent} emissiveIntensity={0.25} />
              </mesh>
            </group>
          ))}
          <StylizedPlant position={[-3.3, 0, -2.2]} scale={1.1} />
          <StylizedPlant position={[3.3, 0, -2.2]} scale={1.0} />
        </group>
      ) : null}

      {kind === "nature" ? (
        <group>
          {[
            [-3.1, 0, -2.6, 1.1],
            [3.0, 0, -2.4, 1.25],
            [-3.8, 0, 1.2, 0.9],
            [3.9, 0, 0.9, 1.0],
          ].map(([tx, ty, tz, s], idx) => (
            <group key={idx} position={[tx, ty, tz]} scale={s}>
              <mesh position={[0, 0.7, 0]} castShadow>
                <cylinderGeometry args={[0.18, 0.24, 1.4, 10]} />
                <meshStandardMaterial color="#8D5524" {...TOY_MAT.wood} />
              </mesh>
              <mesh position={[0, 1.65, 0]} castShadow>
                <dodecahedronGeometry args={[0.72, 1]} />
                <meshStandardMaterial color="#52B788" {...TOY_MAT.cloth} />
              </mesh>
              <mesh position={[0.32, 1.4, 0.2]} castShadow>
                <dodecahedronGeometry args={[0.48, 1]} />
                <meshStandardMaterial color="#74C69D" {...TOY_MAT.cloth} />
              </mesh>
            </group>
          ))}
          {[-2.4, 2.2].map((cx, ci) => (
            <group key={ci} position={[cx + Math.sin(t * 0.25 + ci) * 0.5, 3.8, -4.2]}>
              <mesh><sphereGeometry args={[0.55, 14, 14]} /><meshStandardMaterial color="#FFFFFF" roughness={0.9} /></mesh>
              <mesh position={[0.48, -0.06, 0]}><sphereGeometry args={[0.42, 14, 14]} /><meshStandardMaterial color="#FFFFFF" roughness={0.9} /></mesh>
              <mesh position={[-0.46, -0.08, 0]}><sphereGeometry args={[0.38, 14, 14]} /><meshStandardMaterial color="#FFFFFF" roughness={0.9} /></mesh>
            </group>
          ))}
        </group>
      ) : null}

      {kind === "history_street" ? (
        <group>
          {[-3.0, 0.2, 3.2].map((bx, idx) => (
            <group key={idx} position={[bx, 0, -3.2]}>
              <RoundedBox args={[2.3, 3.0 + (idx % 2) * 0.7, 1.6]} radius={0.08} position={[0, 1.5, 0]} castShadow receiveShadow>
                <meshStandardMaterial color={["#F4A261", "#E9C46A", "#E76F51"][idx]} {...TOY_MAT.cloth} />
              </RoundedBox>
              <RoundedBox args={[2.5, 0.45, 1.8]} radius={0.06} position={[0, 3.15 + (idx % 2) * 0.7, 0]} castShadow>
                <meshStandardMaterial color="#6D597A" {...TOY_MAT.cloth} />
              </RoundedBox>
            </group>
          ))}
        </group>
      ) : null}

      {kind === "classroom" ? (
        <group position={[0, 2.25, -3.12]}>
          <RoundedBox args={[3.4, 1.7, 0.1]} radius={0.04} castShadow>
            <meshStandardMaterial color="#D4A373" {...TOY_MAT.wood} />
          </RoundedBox>
          <mesh position={[0, 0, 0.06]}>
            <planeGeometry args={[3.15, 1.45]} />
            <meshStandardMaterial color="#2D6A4F" roughness={0.88} />
          </mesh>
        </group>
      ) : null}
    </group>
  );
};
