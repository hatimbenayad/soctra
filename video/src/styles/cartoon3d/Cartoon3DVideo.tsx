import React from "react";
import { ThreeCanvas } from "@remotion/three";
import { Audio, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { ExplainerProps } from "../../types";
import {
  computeRightHandWorldPos,
  solveCharacterPose,
  type SolvedCharacterPose,
} from "./characterAnimation";
import { CartoonCamera, computeShotCamera } from "./CartoonCamera";
import { CartoonCharacter } from "./CartoonCharacter";
import { CartoonSubtitles } from "./CartoonSubtitles";
import { MiniatureEnvironment } from "./environments";
import { LightingRig } from "./LightingRig";
import { getWorldPalette } from "./materials";
import { Prop3DInstance } from "./Props3D";
import type { Cartoon3DConfig, CharacterActionState, Scene3DDirective, Vec3 } from "./types";

const FALLBACK_CONFIG: Cartoon3DConfig = {
  environment: "tech_lab",
  palette: "mint_lab",
  characters: [
    {
      id: "hero",
      name: "Byte",
      role: "guide",
      bodyColor: "#3B82F6",
      pantsColor: "#233044",
      skinColor: "#F6C8A5",
      hairColor: "#2B2118",
      hairStyle: "headphones",
      accessory: "glasses",
      scale: 1,
    },
  ],
  props: [
    { id: "main_desk", kind: "desk", position: [0, 0, -0.45], scale: 1 },
    { id: "laptop", kind: "laptop", position: [0, 0.86, -0.38], scale: 1 },
  ],
};

function resolveTargetVec(
  ref: string | Vec3 | undefined,
  charPosMap: Record<string, Vec3>,
  propPosMap: Record<string, Vec3>,
  fallback: Vec3,
): Vec3 {
  if (!ref) return fallback;
  if (Array.isArray(ref)) return ref;
  if (ref === "camera") return [0, 1.35, 3.8];
  if (ref.startsWith("character:")) {
    const cid = ref.slice("character:".length);
    return charPosMap[cid] ? [charPosMap[cid][0], charPosMap[cid][1] + 1.25, charPosMap[cid][2]] : fallback;
  }
  if (ref.startsWith("prop:")) {
    const pid = ref.slice("prop:".length);
    return propPosMap[pid] ?? fallback;
  }
  return fallback;
}

export const Cartoon3DVideo: React.FC<ExplainerProps> = ({
  audioFile,
  scenes,
  words,
  cartoon3d,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const now = frame / fps;

  const cfg = cartoon3d ?? FALLBACK_CONFIG;
  const palette = getWorldPalette(cfg.environment, cfg.palette);

  // Find active beat & previous beat for smooth camera blend
  let activeIdx = 0;
  for (let i = 0; i < scenes.length; i++) {
    if (now >= scenes[i].start) {
      activeIdx = i;
    }
  }
  const activeScene = scenes[activeIdx] ?? scenes[0];
  const prevScene = activeIdx > 0 ? scenes[activeIdx - 1] : undefined;

  const beatStartFrame = Math.max(0, Math.round((activeScene?.start ?? 0) * fps));
  const beatDurFrames = Math.max(1, Math.round(((activeScene?.end ?? 3) - (activeScene?.start ?? 0)) * fps));
  const beatFrame = Math.max(0, frame - beatStartFrame);
  const beatProgress = Math.min(1, beatFrame / beatDurFrames);

  const directive: Scene3DDirective = activeScene?.scene3d ?? {
    cameraShot: "medium",
    cameraFocus: `character:${cfg.characters[0]?.id ?? "hero"}`,
    cameraMotion: "gentle_push",
    speakerId: cfg.characters[0]?.id ?? "hero",
    characterStates: {},
    propStates: {},
  };

  // Base static maps for target resolution
  const propBasePos: Record<string, Vec3> = {};
  for (const p of cfg.props) {
    propBasePos[p.id] = directive.propStates?.[p.id]?.position ?? p.position;
  }

  const charApproxPos: Record<string, Vec3> = {};
  cfg.characters.forEach((c, idx) => {
    const st: CharacterActionState | undefined = directive.characterStates?.[c.id];
    charApproxPos[c.id] = st?.position ?? [(idx - 0.5) * 1.4, 0, 0.35];
  });

  // Solve character kinematics deterministically
  const solvedPoses: Record<string, SolvedCharacterPose> = {};
  cfg.characters.forEach((c, idx) => {
    const st: CharacterActionState = directive.characterStates?.[c.id] ?? {
      position: charApproxPos[c.id],
      lookAt: "camera",
      emotion: "happy",
      action: directive.speakerId === c.id ? "talk" : "idle",
    };
    const lookAtWorld = resolveTargetVec(st.lookAt, charApproxPos, propBasePos, [0, 1.3, 3.5]);
    const targetPropWorld = st.targetPropId ? propBasePos[st.targetPropId] : undefined;

    solvedPoses[c.id] = solveCharacterPose({
      characterIndex: idx,
      state: st,
      lookAtWorld,
      targetPropWorld,
      frame,
      fps,
      beatFrame,
      beatDurationFrames: beatDurFrames,
      isSpeaker: directive.speakerId === c.id,
      words,
    });
  });

  const liveCharPosMap: Record<string, Vec3> = {};
  for (const c of cfg.characters) {
    liveCharPosMap[c.id] = solvedPoses[c.id].worldPosition;
  }

  // Resolve props (including live hand socket attachment during pickup/hold)
  const livePropPosMap: Record<string, Vec3> = {};
  for (const p of cfg.props) {
    const pst = directive.propStates?.[p.id];
    let pos = pst?.position ?? p.position;
    if (pst?.attachedTo) {
      const parts = pst.attachedTo.split(":");
      if (parts.length === 3 && parts[0] === "character" && solvedPoses[parts[1]]) {
        const ch = cfg.characters.find((c) => c.id === parts[1]);
        const handPos = computeRightHandWorldPos(solvedPoses[parts[1]], ch?.scale ?? 1);
        const carryOffset: Vec3 = [handPos[0], handPos[1] + 0.06, handPos[2] + 0.22];
        // Blend cleanly from surface position into hand socket on pickup
        const isPickup = directive.characterStates?.[parts[1]]?.action === "pickup";
        const grabAlpha = isPickup ? Math.max(0, Math.min(1, (beatProgress - 0.34) / 0.25)) : 1;
        pos = [
          pos[0] + (carryOffset[0] - pos[0]) * grabAlpha,
          pos[1] + (carryOffset[1] - pos[1]) * grabAlpha,
          pos[2] + (carryOffset[2] - pos[2]) * grabAlpha,
        ];
      }
    }
    livePropPosMap[p.id] = pos;
  }

  const cameraFocusWorld = resolveTargetVec(
    directive.cameraFocus,
    liveCharPosMap,
    livePropPosMap,
    liveCharPosMap[cfg.characters[0]?.id ?? "hero"] ?? [0, 1.1, 0],
  );

  // Previous camera pose for smooth transition at beat cut (first 12 frames = 0.4s)
  let prevCam: { position: Vec3; lookAt: Vec3 } | undefined;
  const blendFrames = 12;
  const transitionAlpha = prevScene && beatFrame < blendFrames ? beatFrame / blendFrames : 1;
  if (prevScene?.scene3d && transitionAlpha < 1) {
    const pFocus = resolveTargetVec(
      prevScene.scene3d.cameraFocus,
      liveCharPosMap,
      livePropPosMap,
      [0, 1.1, 0],
    );
    prevCam = computeShotCamera({
      shot: prevScene.scene3d.cameraShot,
      focusWorld: pFocus,
      motion: prevScene.scene3d.cameraMotion,
      beatProgress: 1,
      allCharacterPositions: Object.values(liveCharPosMap),
    });
  }

  return (
    <div style={{ width, height, position: "relative", overflow: "hidden", backgroundColor: palette.sky }}>
      {audioFile ? <Audio src={staticFile(audioFile)} /> : null}

      <ThreeCanvas
        width={width}
        height={height}
        shadows="percentage"
        camera={{ fov: 38, near: 0.1, far: 60, position: [0, 1.8, 4.4] }}
        gl={{ antialias: true, preserveDrawingBuffer: true }}
      >
        <LightingRig palette={palette} />
        <MiniatureEnvironment kind={cfg.environment} palette={palette} />

        {cfg.characters.map((charDef) => (
          <CartoonCharacter
            key={charDef.id}
            def={charDef}
            pose={solvedPoses[charDef.id]}
          />
        ))}

        {cfg.props.map((propDef) => (
          <Prop3DInstance
            key={propDef.id}
            def={propDef}
            state={directive.propStates?.[propDef.id]}
            resolvedPosition={livePropPosMap[propDef.id]}
            beatProgress={beatProgress}
          />
        ))}

        <CartoonCamera
          shot={directive.cameraShot}
          focusWorld={cameraFocusWorld}
          motion={directive.cameraMotion}
          beatProgress={beatProgress}
          allCharacterPositions={Object.values(liveCharPosMap)}
          prevCamera={prevCam}
          transitionAlpha={transitionAlpha}
        />
      </ThreeCanvas>

      {/* Bold TikTok-style lower-middle captions */}
      <CartoonSubtitles words={words} />
    </div>
  );
};
