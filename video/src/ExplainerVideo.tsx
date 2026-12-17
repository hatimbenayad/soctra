import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useVideoConfig } from "remotion";
import { CodeCard } from "./components/CodeCard";
import { PanelCard } from "./components/PanelCard";
import { PopupBadge } from "./components/PopupBadge";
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
        <CodeCard
          title={scene.title}
          code={scene.code}
          language={scene.language}
          palette={palette}
        />
      );
    case "table":
      return (
        <TableCard
          title={scene.title}
          headers={scene.headers}
          rows={scene.rows}
          palette={palette}
        />
      );
    case "popup":
      return (
        <PopupBadge
          title={scene.title}
          badge={scene.badge}
          body={scene.body}
          palette={palette}
        />
      );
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
  const { fps } = useVideoConfig();
  const palette = PALETTES[themeMode];

  return (
    <AbsoluteFill style={{ backgroundColor: palette.bg }}>
      {audioFile ? <Audio src={staticFile(audioFile)} /> : null}

      {/* Top safe-zone header */}
      <div
        style={{
          position: "absolute",
          top: 76,
          left: THEME.safeZone.horizontal,
          right: THEME.safeZone.horizontal,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <span
          style={{
            fontFamily: THEME.fonts.mono,
            fontSize: 26,
            fontWeight: 700,
            color: palette.accent,
            letterSpacing: 1.2,
            textTransform: "uppercase",
          }}
        >
          {title}
        </span>
      </div>

      {/* Main scene stage inside TikTok-safe vertical bounds */}
      <div
        style={{
          position: "absolute",
          top: THEME.safeZone.top,
          bottom: THEME.safeZone.bottom,
          left: THEME.safeZone.horizontal,
          right: THEME.safeZone.horizontal,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {scenes.map((scene, idx) => {
          const from = Math.max(0, Math.round(scene.start * fps));
          const durationInFrames = Math.max(1, Math.round((scene.end - scene.start) * fps));
          return (
            <Sequence key={idx} from={from} durationInFrames={durationInFrames}>
              <div
                style={{
                  width: "100%",
                  height: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <SceneRenderer scene={scene} themeMode={themeMode} />
              </div>
            </Sequence>
          );
        })}
      </div>

      {/* Word-by-word highlighted captions */}
      <WordCaptions words={words} palette={palette} />
    </AbsoluteFill>
  );
};
