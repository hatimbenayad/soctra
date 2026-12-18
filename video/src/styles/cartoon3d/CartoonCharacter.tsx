import React, { Suspense, useMemo } from "react";
import { RoundedBox, useGLTF } from "@react-three/drei";
import { staticFile } from "remotion";
import type { SolvedCharacterPose } from "./characterAnimation";
import { TOY_MAT } from "./materials";
import type { CharacterDef } from "./types";

class ModelErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

const GlbCharacterMesh: React.FC<{ file: string; scale: number }> = ({ file, scale }) => {
  const gltf = useGLTF(staticFile(file));
  const cloned = useMemo(() => gltf.scene.clone(), [gltf.scene]);
  return <primitive object={cloned} scale={scale} />;
};

export interface CartoonCharacterProps {
  def: CharacterDef;
  pose: SolvedCharacterPose;
}

export const CartoonCharacter: React.FC<CartoonCharacterProps> = ({ def, pose }) => {
  const scale = def.scale || 1;
  const eyelidScaleY = Math.max(0.05, 1 - pose.blinkAmount * 0.92);
  const mouthHeight = 0.032 + pose.mouthOpen * 0.085;
  const mouthWidth = pose.mouthOShape > 0.5 ? 0.1 : 0.17 - pose.mouthOpen * 0.03;

  const proceduralBody = (
    <group scale={scale}>
      {/* Soft radial-feel dual ground shadow disc */}
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[0.46, 24]} />
        <meshBasicMaterial color="#1A2238" transparent opacity={0.07} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[0.31, 24]} />
        <meshBasicMaterial color="#1A2238" transparent opacity={0.11} depthWrite={false} />
      </mesh>

      {/* Pelvis / Legs */}
      <group position={[0, pose.pelvisY, 0]}>
        {/* Left Leg */}
        <group position={[-0.14, 0.48, 0]} rotation={[pose.leftHipX, 0, 0]}>
          <RoundedBox args={[0.16, 0.42, 0.16]} radius={0.07} position={[0, -0.21, 0]} castShadow receiveShadow>
            <meshStandardMaterial color={def.pantsColor} {...TOY_MAT.cloth} />
          </RoundedBox>
          <RoundedBox args={[0.18, 0.11, 0.26]} radius={0.05} position={[0, -0.43, 0.04]} castShadow receiveShadow>
            <meshStandardMaterial color="#FFFFFF" {...TOY_MAT.plastic} />
          </RoundedBox>
        </group>

        {/* Right Leg */}
        <group position={[0.14, 0.48, 0]} rotation={[pose.rightHipX, 0, 0]}>
          <RoundedBox args={[0.16, 0.42, 0.16]} radius={0.07} position={[0, -0.21, 0]} castShadow receiveShadow>
            <meshStandardMaterial color={def.pantsColor} {...TOY_MAT.cloth} />
          </RoundedBox>
          <RoundedBox args={[0.18, 0.11, 0.26]} radius={0.05} position={[0, -0.43, 0.04]} castShadow receiveShadow>
            <meshStandardMaterial color="#FFFFFF" {...TOY_MAT.plastic} />
          </RoundedBox>
        </group>

        {/* Torso Root */}
        <group position={[0, 0.5, 0]} rotation={[pose.torsoPitch, 0, pose.torsoRoll]}>
          {/* Chunky sweater/shirt torso */}
          <RoundedBox args={[0.5, 0.5, 0.34]} radius={0.13} position={[0, 0.26, 0]} castShadow receiveShadow>
            <meshStandardMaterial color={def.bodyColor} {...TOY_MAT.cloth} />
          </RoundedBox>
          {/* Collar ring */}
          <mesh position={[0, 0.5, 0]} castShadow>
            <cylinderGeometry args={[0.14, 0.18, 0.08, 16]} />
            <meshStandardMaterial color="#FFFFFF" {...TOY_MAT.cloth} />
          </mesh>

          {/* Accessories on torso */}
          {def.accessory === "backpack" ? (
            <RoundedBox args={[0.38, 0.38, 0.18]} radius={0.08} position={[0, 0.26, -0.22]} castShadow>
              <meshStandardMaterial color="#FFB703" {...TOY_MAT.cloth} />
            </RoundedBox>
          ) : null}
          {def.accessory === "tie" ? (
            <RoundedBox args={[0.08, 0.24, 0.04]} radius={0.02} position={[0, 0.32, 0.175]} castShadow>
              <meshStandardMaterial color="#E63946" {...TOY_MAT.cloth} />
            </RoundedBox>
          ) : null}
          {def.accessory === "badge" ? (
            <mesh position={[0.13, 0.34, 0.168]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.055, 0.055, 0.025, 16]} />
              <meshStandardMaterial color="#FFD166" {...TOY_MAT.plastic} />
            </mesh>
          ) : null}

          {/* Left Arm */}
          <group position={[-0.33, 0.45, 0]} rotation={[pose.leftShoulderX, 0, pose.leftShoulderZ]}>
            <RoundedBox args={[0.15, 0.36, 0.15]} radius={0.07} position={[0, -0.17, 0]} castShadow receiveShadow>
              <meshStandardMaterial color={def.bodyColor} {...TOY_MAT.cloth} />
            </RoundedBox>
            <mesh position={[0, -0.38, 0]} castShadow>
              <sphereGeometry args={[0.085, 14, 14]} />
              <meshStandardMaterial color={def.skinColor} {...TOY_MAT.skin} />
            </mesh>
          </group>

          {/* Right Arm */}
          <group position={[0.33, 0.45, 0]} rotation={[pose.rightShoulderX, 0, pose.rightShoulderZ]}>
            <RoundedBox args={[0.15, 0.36, 0.15]} radius={0.07} position={[0, -0.17, 0]} castShadow receiveShadow>
              <meshStandardMaterial color={def.bodyColor} {...TOY_MAT.cloth} />
            </RoundedBox>
            <mesh position={[0, -0.38, 0]} castShadow>
              <sphereGeometry args={[0.085, 14, 14]} />
              <meshStandardMaterial color={def.skinColor} {...TOY_MAT.skin} />
            </mesh>
          </group>

          {/* Head Rig (Chunky large cartoon proportion) */}
          <group
            position={[0, 0.84, 0]}
            rotation={[pose.headPitch, pose.headYaw, pose.headRoll]}
          >
            {/* Cranium */}
            <RoundedBox args={[0.66, 0.58, 0.56]} radius={0.22} castShadow receiveShadow>
              <meshStandardMaterial color={def.skinColor} {...TOY_MAT.skin} />
            </RoundedBox>

            {/* Ears */}
            <mesh position={[-0.33, -0.02, 0]} castShadow>
              <sphereGeometry args={[0.08, 12, 12]} />
              <meshStandardMaterial color={def.skinColor} {...TOY_MAT.skin} />
            </mesh>
            <mesh position={[0.33, -0.02, 0]} castShadow>
              <sphereGeometry args={[0.08, 12, 12]} />
              <meshStandardMaterial color={def.skinColor} {...TOY_MAT.skin} />
            </mesh>

            {/* Cute round nose + rosy cheeks */}
            <mesh position={[0, -0.02, 0.295]} castShadow>
              <sphereGeometry args={[0.062, 12, 12]} />
              <meshStandardMaterial color="#EFA886" {...TOY_MAT.skin} />
            </mesh>
            <mesh position={[-0.2, -0.08, 0.275]}>
              <sphereGeometry args={[0.048, 10, 10]} />
              <meshStandardMaterial color="#FF9E9E" transparent opacity={0.45} roughness={0.9} />
            </mesh>
            <mesh position={[0.2, -0.08, 0.275]}>
              <sphereGeometry args={[0.048, 10, 10]} />
              <meshStandardMaterial color="#FF9E9E" transparent opacity={0.45} roughness={0.9} />
            </mesh>

            {/* Large Expressive Eyes + Pupils + Blinking */}
            {[-0.145, 0.145].map((ex, eyeIdx) => (
              <group key={eyeIdx} position={[ex, 0.06, 0.255]} scale={[pose.eyeScale, pose.eyeScale * eyelidScaleY, 1]}>
                {/* Sclera */}
                <mesh scale={[1, 1.15, 0.55]}>
                  <sphereGeometry args={[0.086, 16, 16]} />
                  <meshStandardMaterial color="#FFFFFF" roughness={0.3} metalness={0} />
                </mesh>
                {/* Iris */}
                <mesh position={[pose.pupilOffsetX, pose.pupilOffsetY, 0.04]}>
                  <sphereGeometry args={[0.052, 14, 14]} />
                  <meshStandardMaterial color="#2563EB" roughness={0.25} />
                </mesh>
                {/* Pupil */}
                <mesh position={[pose.pupilOffsetX, pose.pupilOffsetY, 0.052]}>
                  <sphereGeometry args={[0.035, 12, 12]} />
                  <meshStandardMaterial color="#0F172A" roughness={0.15} />
                </mesh>
                {/* Eye sparkle dot */}
                <mesh position={[pose.pupilOffsetX + 0.022, pose.pupilOffsetY + 0.025, 0.068]}>
                  <sphereGeometry args={[0.015, 8, 8]} />
                  <meshBasicMaterial color="#FFFFFF" />
                </mesh>
              </group>
            ))}

            {/* Eyebrows */}
            <RoundedBox
              args={[0.15, 0.038, 0.045]}
              radius={0.016}
              position={[-0.145, 0.19 + pose.leftBrowY, 0.275]}
              rotation={[0, 0, pose.leftBrowRotZ]}
            >
              <meshStandardMaterial color={def.hairColor} {...TOY_MAT.hair} />
            </RoundedBox>
            <RoundedBox
              args={[0.15, 0.038, 0.045]}
              radius={0.016}
              position={[0.145, 0.19 + pose.rightBrowY, 0.275]}
              rotation={[0, 0, pose.rightBrowRotZ]}
            >
              <meshStandardMaterial color={def.hairColor} {...TOY_MAT.hair} />
            </RoundedBox>

            {/* Voice-synced Mouth Viseme */}
            <group position={[0, -0.145, 0.278]} rotation={[0, 0, pose.mouthSmile * 0.06]}>
              <RoundedBox args={[mouthWidth, mouthHeight, 0.045]} radius={0.015}>
                <meshStandardMaterial color="#3B1518" roughness={0.7} />
              </RoundedBox>
              {pose.mouthOpen > 0.35 ? (
                <mesh position={[0, -mouthHeight * 0.22, 0.012]}>
                  <sphereGeometry args={[mouthWidth * 0.24, 10, 10]} />
                  <meshStandardMaterial color="#FF758F" roughness={0.6} />
                </mesh>
              ) : null}
            </group>

            {/* Optional Glasses */}
            {(def.accessory === "glasses" || def.hairStyle === "glasses_nerd") ? (
              <group position={[0, 0.06, 0.285]}>
                <mesh position={[-0.145, 0, 0]}>
                  <torusGeometry args={[0.1, 0.016, 10, 20]} />
                  <meshStandardMaterial color="#1E293B" {...TOY_MAT.plastic} />
                </mesh>
                <mesh position={[0.145, 0, 0]}>
                  <torusGeometry args={[0.1, 0.016, 10, 20]} />
                  <meshStandardMaterial color="#1E293B" {...TOY_MAT.plastic} />
                </mesh>
                <RoundedBox args={[0.1, 0.02, 0.02]} radius={0.008} position={[0, 0.01, 0]}>
                  <meshStandardMaterial color="#1E293B" {...TOY_MAT.plastic} />
                </RoundedBox>
              </group>
            ) : null}

            {/* Hair / Headwear Silhouettes */}
            {def.hairStyle === "short" ? (
              <group>
                <RoundedBox args={[0.68, 0.22, 0.58]} radius={0.1} position={[0, 0.24, -0.02]} castShadow>
                  <meshStandardMaterial color={def.hairColor} {...TOY_MAT.hair} />
                </RoundedBox>
                <RoundedBox args={[0.3, 0.14, 0.2]} radius={0.06} position={[0.08, 0.32, 0.18]} rotation={[0.2, 0, -0.25]} castShadow>
                  <meshStandardMaterial color={def.hairColor} {...TOY_MAT.hair} />
                </RoundedBox>
              </group>
            ) : null}

            {def.hairStyle === "spiky" ? (
              <group position={[0, 0.28, -0.02]}>
                {[-0.18, 0, 0.18].map((sx, i) => (
                  <mesh key={i} position={[sx, 0.09, 0.04]} rotation={[-0.15, 0, -sx * 1.2]} castShadow>
                    <coneGeometry args={[0.12, 0.26, 7]} />
                    <meshStandardMaterial color={def.hairColor} {...TOY_MAT.hair} />
                  </mesh>
                ))}
                <RoundedBox args={[0.66, 0.18, 0.56]} radius={0.09} position={[0, -0.04, 0]} castShadow>
                  <meshStandardMaterial color={def.hairColor} {...TOY_MAT.hair} />
                </RoundedBox>
              </group>
            ) : null}

            {def.hairStyle === "bob" ? (
              <group>
                <RoundedBox args={[0.72, 0.26, 0.6]} radius={0.12} position={[0, 0.21, -0.03]} castShadow>
                  <meshStandardMaterial color={def.hairColor} {...TOY_MAT.hair} />
                </RoundedBox>
                <RoundedBox args={[0.14, 0.34, 0.48]} radius={0.06} position={[-0.32, 0.0, -0.04]} castShadow>
                  <meshStandardMaterial color={def.hairColor} {...TOY_MAT.hair} />
                </RoundedBox>
                <RoundedBox args={[0.14, 0.34, 0.48]} radius={0.06} position={[0.32, 0.0, -0.04]} castShadow>
                  <meshStandardMaterial color={def.hairColor} {...TOY_MAT.hair} />
                </RoundedBox>
              </group>
            ) : null}

            {def.hairStyle === "cap" ? (
              <group position={[0, 0.23, 0]}>
                <RoundedBox args={[0.68, 0.22, 0.58]} radius={0.11} castShadow>
                  <meshStandardMaterial color="#EF476F" {...TOY_MAT.cloth} />
                </RoundedBox>
                <RoundedBox args={[0.52, 0.05, 0.32]} radius={0.02} position={[0, -0.04, 0.32]} castShadow>
                  <meshStandardMaterial color="#D90429" {...TOY_MAT.cloth} />
                </RoundedBox>
              </group>
            ) : null}

            {def.hairStyle === "headphones" ? (
              <group>
                <RoundedBox args={[0.66, 0.2, 0.56]} radius={0.1} position={[0, 0.23, -0.02]} castShadow>
                  <meshStandardMaterial color={def.hairColor} {...TOY_MAT.hair} />
                </RoundedBox>
                <mesh position={[0, 0.14, 0]} castShadow>
                  <torusGeometry args={[0.37, 0.042, 10, 24, Math.PI]} />
                  <meshStandardMaterial color="#FF785A" {...TOY_MAT.plastic} />
                </mesh>
                <mesh position={[-0.38, 0.02, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.11, 0.11, 0.08, 16]} />
                  <meshStandardMaterial color="#FF785A" {...TOY_MAT.plastic} />
                </mesh>
                <mesh position={[0.38, 0.02, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.11, 0.11, 0.08, 16]} />
                  <meshStandardMaterial color="#FF785A" {...TOY_MAT.plastic} />
                </mesh>
              </group>
            ) : null}

            {def.hairStyle === "antenna" ? (
              <group position={[0, 0.3, 0]}>
                <mesh position={[0, 0.11, 0]} castShadow>
                  <cylinderGeometry args={[0.028, 0.032, 0.22, 10]} />
                  <meshStandardMaterial color="#64748B" {...TOY_MAT.plastic} />
                </mesh>
                <mesh position={[0, 0.24, 0]} castShadow>
                  <sphereGeometry args={[0.075, 14, 14]} />
                  <meshStandardMaterial color={def.hairColor} emissive={def.hairColor} emissiveIntensity={0.4} roughness={0.35} />
                </mesh>
              </group>
            ) : null}
          </group>
        </group>
      </group>
    </group>
  );

  return (
    <group position={pose.worldPosition} rotation={[0, pose.yaw, 0]}>
      {def.glbFile ? (
        <ModelErrorBoundary fallback={proceduralBody}>
          <Suspense fallback={proceduralBody}>
            <GlbCharacterMesh file={def.glbFile} scale={scale} />
          </Suspense>
        </ModelErrorBoundary>
      ) : (
        proceduralBody
      )}
    </group>
  );
};
