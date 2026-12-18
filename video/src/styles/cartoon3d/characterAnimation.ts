import { spring } from "remotion";
import type { WordTiming } from "../../types";
import type { CharacterActionState, EmotionType, Vec3 } from "./types";

export interface SolvedCharacterPose {
  worldPosition: Vec3;
  yaw: number;
  pelvisY: number;
  torsoPitch: number;
  torsoRoll: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
  leftShoulderX: number;
  leftShoulderZ: number;
  rightShoulderX: number;
  rightShoulderZ: number;
  leftHipX: number;
  rightHipX: number;
  blinkAmount: number;
  eyeScale: number;
  pupilOffsetX: number;
  pupilOffsetY: number;
  leftBrowY: number;
  rightBrowY: number;
  leftBrowRotZ: number;
  rightBrowRotZ: number;
  mouthOpen: number;
  mouthSmile: number; // -1 sad .. +1 happy
  mouthOShape: number; // 0..1 rounded surprise shape
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

function smoothstep(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

/** Compute spoken-audio syllable openness (0..1) from Kokoro word timestamps. */
export function computeSpeechMouthOpen(
  timeSec: number,
  isSpeaker: boolean,
  words: WordTiming[],
): number {
  if (!isSpeaker || !words.length) {
    return 0;
  }
  for (const w of words) {
    if (timeSec >= w.start && timeSec <= w.end) {
      const span = Math.max(0.06, w.end - w.start);
      const progress = (timeSec - w.start) / span;
      const syllables = Math.max(1, Math.round(w.word.replace(/[^a-zA-Z0-9]/g, "").length / 3));
      const envelope = Math.pow(Math.sin(Math.PI * progress * syllables), 2);
      return clamp(0.28 + 0.72 * envelope, 0.25, 1.0);
    }
  }
  return 0;
}

interface EmotionOffsets {
  leftBrowY: number;
  rightBrowY: number;
  leftBrowRotZ: number;
  rightBrowRotZ: number;
  eyeScale: number;
  headPitch: number;
  headRoll: number;
  torsoPitch: number;
  mouthSmile: number;
  mouthOShape: number;
  bounceAmp: number;
}

const EMOTION_PRESETS: Record<EmotionType, EmotionOffsets> = {
  happy: {
    leftBrowY: 0.02,
    rightBrowY: 0.02,
    leftBrowRotZ: 0.08,
    rightBrowRotZ: -0.08,
    eyeScale: 1.04,
    headPitch: -0.03,
    headRoll: 0.04,
    torsoPitch: 0.0,
    mouthSmile: 0.85,
    mouthOShape: 0.0,
    bounceAmp: 0.025,
  },
  confused: {
    leftBrowY: 0.035,
    rightBrowY: -0.015,
    leftBrowRotZ: 0.24,
    rightBrowRotZ: -0.22,
    eyeScale: 1.0,
    headPitch: 0.04,
    headRoll: 0.22,
    torsoPitch: 0.04,
    mouthSmile: -0.2,
    mouthOShape: 0.15,
    bounceAmp: 0.01,
  },
  surprised: {
    leftBrowY: 0.055,
    rightBrowY: 0.055,
    leftBrowRotZ: 0.12,
    rightBrowRotZ: -0.12,
    eyeScale: 1.2,
    headPitch: -0.08,
    headRoll: 0.0,
    torsoPitch: -0.08,
    mouthSmile: 0.0,
    mouthOShape: 0.9,
    bounceAmp: 0.035,
  },
  angry: {
    leftBrowY: -0.028,
    rightBrowY: -0.028,
    leftBrowRotZ: -0.35,
    rightBrowRotZ: 0.35,
    eyeScale: 0.92,
    headPitch: 0.08,
    headRoll: 0.0,
    torsoPitch: 0.12,
    mouthSmile: -0.8,
    mouthOShape: 0.0,
    bounceAmp: 0.02,
  },
  fear: {
    leftBrowY: 0.045,
    rightBrowY: 0.045,
    leftBrowRotZ: 0.32,
    rightBrowRotZ: -0.32,
    eyeScale: 1.22,
    headPitch: 0.05,
    headRoll: -0.05,
    torsoPitch: -0.1,
    mouthSmile: -0.55,
    mouthOShape: 0.55,
    bounceAmp: 0.015,
  },
  excited: {
    leftBrowY: 0.04,
    rightBrowY: 0.04,
    leftBrowRotZ: 0.14,
    rightBrowRotZ: -0.14,
    eyeScale: 1.12,
    headPitch: -0.06,
    headRoll: 0.08,
    torsoPitch: 0.06,
    mouthSmile: 1.0,
    mouthOShape: 0.15,
    bounceAmp: 0.055,
  },
  sad: {
    leftBrowY: -0.01,
    rightBrowY: -0.01,
    leftBrowRotZ: 0.28,
    rightBrowRotZ: -0.28,
    eyeScale: 0.9,
    headPitch: 0.2,
    headRoll: -0.06,
    torsoPitch: 0.14,
    mouthSmile: -0.85,
    mouthOShape: 0.0,
    bounceAmp: 0.008,
  },
  curious: {
    leftBrowY: 0.04,
    rightBrowY: 0.005,
    leftBrowRotZ: 0.15,
    rightBrowRotZ: 0.05,
    eyeScale: 1.08,
    headPitch: 0.05,
    headRoll: 0.15,
    torsoPitch: 0.09,
    mouthSmile: 0.35,
    mouthOShape: 0.2,
    bounceAmp: 0.018,
  },
};

export function solveCharacterPose(params: {
  characterIndex: number;
  state: CharacterActionState;
  lookAtWorld: Vec3;
  targetPropWorld?: Vec3;
  frame: number;
  fps: number;
  beatFrame: number;
  beatDurationFrames: number;
  isSpeaker: boolean;
  words: WordTiming[];
}): SolvedCharacterPose {
  const {
    characterIndex,
    state,
    lookAtWorld,
    targetPropWorld,
    frame,
    fps,
    beatFrame,
    beatDurationFrames,
    isSpeaker,
    words,
  } = params;

  const t = frame / fps;
  const beatT = clamp(beatFrame / Math.max(1, beatDurationFrames), 0, 1);
  const preset = EMOTION_PRESETS[state.emotion] ?? EMOTION_PRESETS.happy;

  // Deterministic walk path interpolation
  const pStart = state.position;
  const pEnd = state.targetPosition ?? state.position;
  const moveSmooth = smoothstep(clamp(beatT / 0.85, 0, 1));
  const worldPosition: Vec3 = [
    lerp(pStart[0], pEnd[0], moveSmooth),
    lerp(pStart[1], pEnd[1], moveSmooth),
    lerp(pStart[2], pEnd[2], moveSmooth),
  ];

  // Look-at horizontal yaw + subtle pupil gaze offset
  const dx = lookAtWorld[0] - worldPosition[0];
  const dy = lookAtWorld[1] - (worldPosition[1] + 1.35);
  const dz = lookAtWorld[2] - worldPosition[2];
  const desiredYaw = Math.hypot(dx, dz) > 0.05 ? Math.atan2(dx, dz) : 0;

  let walkYaw = desiredYaw;
  if (state.action === "walk" && state.targetPosition) {
    const wdx = pEnd[0] - pStart[0];
    const wdz = pEnd[2] - pStart[2];
    if (Math.hypot(wdx, wdz) > 0.05 && beatT < 0.8) {
      walkYaw = Math.atan2(wdx, wdz);
    }
  }

  // Clamp head turn relative to body yaw
  let relYaw = desiredYaw - walkYaw;
  while (relYaw > Math.PI) relYaw -= Math.PI * 2;
  while (relYaw < -Math.PI) relYaw += Math.PI * 2;
  const headYaw = clamp(relYaw, -0.55, 0.55);

  const pupilOffsetX = clamp(relYaw * 0.035, -0.025, 0.025);
  const pupilOffsetY = clamp(dy * 0.015, -0.018, 0.018);

  // Periodic natural blink every 3.1s, phase shifted per character
  const blinkCycle = (t + characterIndex * 1.15) % 3.1;
  const blinkAmount = blinkCycle < 0.14 ? Math.sin((blinkCycle / 0.14) * Math.PI) : 0;

  // Baseline alive idle motion
  const breathPhase = t * 2.4 + characterIndex * 1.3;
  const idleSway = Math.sin(breathPhase) * 0.03;
  let pelvisY = Math.sin(breathPhase * 2) * preset.bounceAmp * 0.4;
  let torsoPitch = preset.torsoPitch + Math.sin(breathPhase) * 0.025;
  let torsoRoll = Math.sin(breathPhase * 0.5) * 0.03;
  let headPitch = preset.headPitch + Math.sin(breathPhase + 0.5) * 0.03;
  let headRoll = preset.headRoll + idleSway;

  let leftShoulderX = 0.08 + Math.sin(breathPhase) * 0.06;
  let leftShoulderZ = 0.14;
  let rightShoulderX = 0.08 - Math.sin(breathPhase) * 0.06;
  let rightShoulderZ = -0.14;
  let leftHipX = 0;
  let rightHipX = 0;

  // Fear shiver micro-motion
  if (state.emotion === "fear") {
    torsoRoll += Math.sin(frame * 1.6) * 0.025;
    pelvisY += Math.abs(Math.sin(frame * 1.3)) * 0.012;
  }

  // Action kinematics
  if (state.action === "talk" || isSpeaker) {
    const gestureWave = Math.sin(t * 6.2 + characterIndex);
    leftShoulderX = -0.45 + gestureWave * 0.28;
    leftShoulderZ = 0.35 + Math.cos(t * 4.1) * 0.12;
    rightShoulderX = -0.52 - gestureWave * 0.32;
    rightShoulderZ = -0.35 - Math.sin(t * 4.1) * 0.12;
    headPitch += Math.sin(t * 7.5) * 0.05;
  }

  if (state.action === "walk") {
    const stride = Math.sin(t * 9.5);
    leftHipX = stride * 0.55;
    rightHipX = -stride * 0.55;
    leftShoulderX = -stride * 0.45;
    rightShoulderX = stride * 0.45;
    pelvisY += Math.abs(stride) * 0.08;
    torsoRoll = stride * 0.06;
  }

  if (state.action === "point") {
    const reach = spring({ frame: beatFrame, fps, config: { damping: 14, stiffness: 140 } });
    rightShoulderX = lerp(0.1, -1.25, reach);
    rightShoulderZ = lerp(-0.14, -0.35, reach);
    if (targetPropWorld) {
      const pdy = targetPropWorld[1] - (worldPosition[1] + 0.95);
      rightShoulderX = lerp(0.1, clamp(-1.35 + pdy * 0.4, -1.8, -0.4), reach);
    }
    torsoPitch += lerp(0, 0.12, reach);
  }

  if (state.action === "pickup") {
    // 0..0.38 dip/reach forward, 0.38..1.0 lift object up near chest/side
    if (beatT < 0.38) {
      const p = smoothstep(beatT / 0.38);
      torsoPitch += lerp(0, 0.35, p);
      rightShoulderX = lerp(0.1, -1.1, p);
      pelvisY -= lerp(0, 0.08, p);
    } else {
      const lift = smoothstep((beatT - 0.38) / 0.28);
      torsoPitch += lerp(0.35, 0.04, lift);
      rightShoulderX = lerp(-1.1, -0.78, lift);
      rightShoulderZ = lerp(-0.14, -0.32, lift);
    }
  }

  if (state.action === "hold") {
    rightShoulderX = -0.82 + Math.sin(t * 2.5) * 0.05;
    rightShoulderZ = -0.3;
  }

  if (state.action === "react") {
    const pop = spring({ frame: beatFrame, fps, config: { damping: 10, stiffness: 190 } });
    const arc = Math.sin(clamp(beatT * 2.2, 0, 1) * Math.PI);
    pelvisY += arc * 0.22;
    leftShoulderX = -0.45 * pop;
    leftShoulderZ = -1.25 * pop;
    rightShoulderX = -0.45 * pop;
    rightShoulderZ = 1.25 * pop;
    torsoPitch -= arc * 0.12;
  }

  if (state.action === "type") {
    torsoPitch = 0.18;
    leftShoulderX = -0.95 + Math.sin(t * 18) * 0.09;
    rightShoulderX = -0.95 + Math.cos(t * 18) * 0.09;
    leftShoulderZ = 0.15;
    rightShoulderZ = -0.15;
  }

  if (state.action === "celebrate") {
    const hop = Math.abs(Math.sin(t * 6.5)) * 0.18;
    pelvisY += hop;
    leftShoulderX = -0.35;
    rightShoulderX = -0.35;
    leftShoulderZ = -2.28 + Math.sin(t * 8) * 0.18;
    rightShoulderZ = 2.28 - Math.sin(t * 8) * 0.18;
  }

  const speechOpen = computeSpeechMouthOpen(t, isSpeaker, words);
  const mouthOpen = Math.max(speechOpen, preset.mouthOShape * 0.65);

  return {
    worldPosition,
    yaw: walkYaw,
    pelvisY,
    torsoPitch,
    torsoRoll,
    headPitch,
    headYaw,
    headRoll,
    leftShoulderX,
    leftShoulderZ,
    rightShoulderX,
    rightShoulderZ,
    leftHipX,
    rightHipX,
    blinkAmount,
    eyeScale: preset.eyeScale,
    pupilOffsetX,
    pupilOffsetY,
    leftBrowY: preset.leftBrowY,
    rightBrowY: preset.rightBrowY,
    leftBrowRotZ: preset.leftBrowRotZ,
    rightBrowRotZ: preset.rightBrowRotZ,
    mouthOpen,
    mouthSmile: preset.mouthSmile,
    mouthOShape: preset.mouthOShape,
  };
}

/** Deterministic world coordinates of a character's right hand palm for zero-lag prop holding. */
export function computeRightHandWorldPos(pose: SolvedCharacterPose, scale: number): Vec3 {
  // Local hand offset relative to right shoulder [0.33, 0.96, 0] with arm length ~0.40 down -Y
  const armLen = 0.39 * scale;
  const rx = pose.rightShoulderX;
  const rz = pose.rightShoulderZ;

  // Approximate local offset after rotateZ(rz) -> rotateX(rx) on [0, -armLen, 0]
  const hx0 = -Math.sin(rz) * -armLen;
  const hy0 = Math.cos(rz) * -armLen;
  const localHandX = 0.33 * scale + hx0;
  const localHandY = (0.96 + pose.pelvisY) * scale + Math.cos(rx) * hy0;
  const localHandZ = -Math.sin(rx) * hy0;

  // Apply root yaw rotation around Y axis
  const cy = Math.cos(pose.yaw);
  const sy = Math.sin(pose.yaw);
  const wx = pose.worldPosition[0] + localHandX * cy + localHandZ * sy;
  const wy = pose.worldPosition[1] + localHandY;
  const wz = pose.worldPosition[2] - localHandX * sy + localHandZ * cy;
  return [wx, wy, wz];
}
