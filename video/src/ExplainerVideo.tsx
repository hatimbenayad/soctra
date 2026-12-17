import React from "react";
import { Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { BackgroundStage } from "./components/BackgroundStage";
import { CodeCard } from "./components/CodeCard";
import { DiagramCard } from "./components/DiagramCard";
import { PanelCard } from "./components/PanelCard";
import { PopupBadge } from "./components/PopupBadge";
import { SceneFrame } from "./components/SceneFrame";
import { StatCard } from "./components/StatCard";
import { TableCard } from "./components/TableCard";
import { WordCaptions } from "./components/WordCaptions";
import { PALETTES, THEME } from "./theme";
import type { ExplainerProps, SceneSpec } from "./types";

const SceneRenderer: React.FC<{ scene: SceneSpec; themeMode: ExplainerProps["themeMode"] }> = ({
  scene,
  themeMode,
}) => {
  const palette = PALETTES[themeMode];

  switch (scene.type) {
    case "code":
      return (
        <CodeCard title={scene.title} code={scene.code} language={scene.language} palette={palette} />
      );
    case "table":
      return (
        <TableCard title={scene.title} headers={scene.headers} rows={scene.rows} palette={palette} />
      );
    case "popup":
      return (
        <PopupBadge title={scene.title} badge={scene.badge} body={scene.body} palette={palette} />
      );
    case "diagram":
      return <DiagramCard title={scene.title} steps={scene.steps} palette={palette} />;
    case "stat":
      return <StatCard title={scene.title} stats={scene.stats} palette={palette} />;
    case "panel":
    default:
      return <PanelCard title={scene.title} body={scene.body} palette={palette} />;
  }
};

export const ExplainerVideo: React.FC<ExplainerProps> = ({
  title,
  audioFile,
  themeMode,
  scenes,
  words,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const palette = PALETTES[themeMode];

  const now = frame / fps;
  let sceneIndex = 0;
  scenes.forEach((scene, idx) => {
    if (now >= scene.start) {
      sceneIndex = idx;
    }
  });

  return (
    <BackgroundStage
      palette={palette}
      title={title}
      sceneIndex={sceneIndex}
      sceneCount={scenes.length}
    >
      {audioFile ? <Audio src={staticFile(audioFile)} /> : null}

      {/* Main scene stage inside TikTok-safe vertical bounds */}
      <div
        style={{
          position: "absolute",
          top: THEME.safeZone.top,
          bottom: THEME.safeZone.bottom,
          left: THEME.safeZone.horizontal,
          right: THEME.safeZone.horizontal,
        }}
      >
        {scenes.map((scene, idx) => {
          const from = Math.max(0, Math.round(scene.start * fps));
          const durationInFrames = Math.max(1, Math.round((scene.end - scene.start) * fps));
          return (
            <Sequence key={idx} from={from} durationInFrames={durationInFrames}>
              <SceneFrame>
                <SceneRenderer scene={scene} themeMode={themeMode} />
              </SceneFrame>
            </Sequence>
          );
        })}
      </div>

      {/* Word-by-word highlighted captions */}
      <WordCaptions words={words} palette={palette} />
    </BackgroundStage>
  );
};
