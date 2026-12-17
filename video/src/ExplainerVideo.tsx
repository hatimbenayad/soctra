import React from "react";
import { Audio, Sequence, staticFile, useVideoConfig } from "remotion";
import { BackgroundStage } from "./components/BackgroundStage";
import { BigNumberScene } from "./components/BigNumberScene";
import { CodeCard } from "./components/CodeCard";
import { DiagramCard } from "./components/DiagramCard";
import { KineticTextScene } from "./components/KineticTextScene";
import { PanelCard } from "./components/PanelCard";
import { SceneFrame } from "./components/SceneFrame";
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
    case "kinetic_text":
    case "popup":
      return (
        <KineticTextScene
          title={scene.title}
          badge={scene.badge}
          icon={scene.icon}
          body={scene.body}
          palette={palette}
        />
      );
    case "big_number":
    case "stat":
      return (
        <BigNumberScene
          title={scene.title}
          icon={scene.icon}
          number={scene.number}
          prefix={scene.prefix}
          suffix={scene.suffix}
          body={scene.body}
          stats={scene.stats}
          palette={palette}
        />
      );
    case "diagram":
      return (
        <DiagramCard
          title={scene.title}
          steps={scene.steps}
          stepIcons={scene.stepIcons}
          icon={scene.icon}
          palette={palette}
        />
      );
    case "code":
      return (
        <CodeCard title={scene.title} code={scene.code} language={scene.language} palette={palette} />
      );
    case "table":
      return (
        <TableCard title={scene.title} headers={scene.headers} rows={scene.rows} palette={palette} />
      );
    case "panel":
    default:
      return <PanelCard title={scene.title} body={scene.body} palette={palette} />;
  }
};

export const ExplainerVideo: React.FC<ExplainerProps> = ({
  audioFile,
  themeMode,
  scenes,
  words,
}) => {
  const { fps } = useVideoConfig();
  const palette = PALETTES[themeMode];

  return (
    <BackgroundStage palette={palette}>
      {audioFile ? <Audio src={staticFile(audioFile)} /> : null}

      {/* Full-height stage clear of TikTok right-edge buttons and bottom 20% + captions */}
      <div
        style={{
          position: "absolute",
          top: THEME.safeZone.top,
          bottom: THEME.safeZone.bottom,
          left: THEME.safeZone.left,
          right: THEME.safeZone.right,
        }}
      >
        {scenes.map((scene, idx) => {
          const baseFrom = Math.max(0, Math.round(scene.start * fps));
          const baseDur = Math.max(1, Math.round((scene.end - scene.start) * fps));
          const overlap = idx < scenes.length - 1 ? 5 : 0;
          return (
            <Sequence key={idx} from={baseFrom} durationInFrames={baseDur + overlap}>
              <SceneFrame>
                <SceneRenderer scene={scene} themeMode={themeMode} />
              </SceneFrame>
            </Sequence>
          );
        })}
      </div>

      {/* Keyword-popping captions in TikTok safe zone */}
      <WordCaptions words={words} palette={palette} />
    </BackgroundStage>
  );
};
