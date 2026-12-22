import React from "react";
import { Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { ExplainerProps } from "../../types";
import { Mode6SceneRenderer } from "./scenes";
import { resolveVisualAccent, visualSpring, VISUAL_THEME } from "./theme";
import { VisualCaptions } from "./VisualCaptions";
import { VisualStage } from "./VisualStage";

const CLAMP = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

const VisualSceneWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const enter = visualSpring(frame, fps, 0, 200, 22);
  const exitStart = Math.max(8, durationInFrames - 6);
  const exitOpacity = interpolate(frame, [exitStart, durationInFrames], [1, 0], CLAMP);

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        opacity: interpolate(enter, [0, 0.3], [0, 1], CLAMP) * exitOpacity,
        transform: `translateY(${interpolate(enter, [0, 1], [20, 0], CLAMP)}px)`,
      }}
    >
      {children}
    </div>
  );
};

export const Mode6VisualVideo: React.FC<ExplainerProps> = ({ audioFile, scenes, words }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const now = frame / fps;

  let activeIdx = 0;
  for (let i = 0; i < scenes.length; i++) {
    if (now >= scenes[i].start && now < scenes[i].end) {
      activeIdx = i;
      break;
    }
  }
  const activeScene = scenes[activeIdx];
  const activeAccent = resolveVisualAccent(activeScene?.accentColor, activeIdx);
  const inverted = Boolean(activeScene?.invert);

  return (
    <VisualStage accent={activeAccent} inverted={inverted}>
      {audioFile ? <Audio src={staticFile(audioFile)} /> : null}

      <div
        style={{
          position: "absolute",
          top: VISUAL_THEME.safeBox.top,
          left: VISUAL_THEME.safeBox.left,
          right: VISUAL_THEME.safeBox.right,
          bottom: VISUAL_THEME.safeBox.bottom,
          zIndex: 10,
        }}
      >
        {scenes.map((scene, idx) => {
          const baseFrom = Math.max(0, Math.round(scene.start * fps));
          const baseDur = Math.max(1, Math.round((scene.end - scene.start) * fps));
          const overlap = idx < scenes.length - 1 ? 5 : 0;
          const sceneAccent = resolveVisualAccent(scene.accentColor, idx);

          return (
            <Sequence key={idx} from={baseFrom} durationInFrames={baseDur + overlap}>
              <VisualSceneWrapper>
                <Mode6SceneRenderer scene={scene} accent={sceneAccent} />
              </VisualSceneWrapper>
            </Sequence>
          );
        })}
      </div>

      <VisualCaptions words={words} accent={activeAccent} inverted={inverted} />
    </VisualStage>
  );
};
