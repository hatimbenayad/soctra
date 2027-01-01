import React from "react";
import { Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { BackgroundStage } from "./components/BackgroundStage";
import { BigNumberScene } from "./components/BigNumberScene";
import { DiagramCard } from "./components/DiagramCard";
import { KineticTextScene } from "./components/KineticTextScene";
import { SceneFrame } from "./components/SceneFrame";
import { WordCaptions } from "./components/WordCaptions";
import { AppleKeynoteVideo } from "./styles/apple/AppleVideo";
import { DefaultTactileVideo } from "./styles/default/DefaultVideo";
import { Mode5DeskVideo } from "./styles/mode5/Mode5Video";
import { Mode6VisualVideo } from "./styles/mode6/Mode6Video";
import { Mode7CreatorVideo } from "./styles/mode7/Mode7Video";
import { Style2Video } from "./styles/style2/Style2Video";
import { Mode8VoiceStudioVideo } from "./styles/mode8/Mode8Video";
import { getPalette, THEME } from "./theme";
import type { ExplainerProps, SceneSpec } from "./types";

const SceneRenderer: React.FC<{
  scene: SceneSpec;
  sceneIndex: number;
  themeMode: ExplainerProps["themeMode"];
  resolvedAssets?: ExplainerProps["resolvedAssets"];
}> = ({ scene, sceneIndex, themeMode, resolvedAssets }) => {
  const palette = getPalette(themeMode, Boolean(scene.invert));
  // Rotate between palette.accent and palette.accent2 across scenes (1 accent per scene)
  const accentColor = sceneIndex % 2 === 0 ? palette.accent : palette.accent2;
  const illustAsset = scene.illustrationId ? resolvedAssets?.[scene.illustrationId] : undefined;

  switch (scene.type) {
    case "big_number":
    case "stat":
      return (
        <BigNumberScene
          title={scene.title}
          number={scene.number}
          prefix={scene.prefix}
          suffix={scene.suffix}
          body={scene.body}
          stats={scene.stats}
          illustrationId={scene.illustrationId}
          illustrationAnimation={scene.illustrationAnimation}
          illustrationAsset={illustAsset}
          opensLoop={scene.opensLoop}
          loopTease={scene.loopTease}
          palette={palette}
          accentColor={accentColor}
        />
      );
    case "diagram":
      return (
        <DiagramCard
          title={scene.title}
          steps={scene.steps}
          stepIcons={scene.stepIcons}
          icon={scene.icon}
          illustrationId={scene.illustrationId}
          illustrationAnimation={scene.illustrationAnimation}
          illustrationAsset={illustAsset}
          opensLoop={scene.opensLoop}
          loopTease={scene.loopTease}
          palette={palette}
          accentColor={accentColor}
        />
      );
    case "kinetic_text":
    case "popup":
    default:
      return (
        <KineticTextScene
          title={scene.title}
          badge={scene.badge}
          icon={scene.icon}
          body={scene.body}
          illustrationId={scene.illustrationId}
          illustrationAnimation={scene.illustrationAnimation}
          illustrationAsset={illustAsset}
          sceneStart={scene.start}
          opensLoop={scene.opensLoop}
          closesLoop={scene.closesLoop}
          revealWord={scene.revealWord}
          revealTime={scene.revealTime}
          loopTease={scene.loopTease}
          palette={palette}
          accentColor={accentColor}
        />
      );
  }
};

const Style1Video: React.FC<ExplainerProps> = ({
  audioFile,
  themeMode,
  scenes,
  words,
  resolvedAssets,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const now = frame / fps;

  let activeScene = scenes[0];
  for (const s of scenes) {
    if (now >= s.start) {
      activeScene = s;
    }
  }
  const palette = getPalette(themeMode, Boolean(activeScene?.invert));
  const ghost =
    activeScene?.ghost ??
    (activeScene?.number !== undefined
      ? String(activeScene.number)
      : activeScene?.title
        ? activeScene.title.trim().split(/\s+/)[0].replace(/[^A-Za-z0-9]/g, "").toUpperCase()
        : undefined);

  return (
    <BackgroundStage palette={palette} ghost={ghost}>
      {audioFile ? <Audio src={staticFile(audioFile)} /> : null}

      {/* Editorial safe box: x 64..932 (868w), y 140..1310 (1170h) */}
      <div
        style={{
          position: "absolute",
          top: THEME.safeBox.top,
          bottom: THEME.safeBox.bottom,
          left: THEME.safeBox.left,
          right: THEME.safeBox.right,
        }}
      >
        {scenes.map((scene, idx) => {
          const baseFrom = Math.max(0, Math.round(scene.start * fps));
          const baseDur = Math.max(1, Math.round((scene.end - scene.start) * fps));
          const overlap = idx < scenes.length - 1 ? 5 : 0;
          return (
            <Sequence key={idx} from={baseFrom} durationInFrames={baseDur + overlap}>
              <SceneFrame>
                <SceneRenderer scene={scene} sceneIndex={idx} themeMode={themeMode} resolvedAssets={resolvedAssets} />
              </SceneFrame>
            </Sequence>
          );
        })}
      </div>

      {/* Captions stay in TikTok safe zone */}
      <WordCaptions words={words} palette={palette} />
    </BackgroundStage>
  );
};

export const ExplainerVideo: React.FC<ExplainerProps> = (props) => {
  if (props.themeMode === "mode8" || props.themeMode === "voice_studio") {
    return <Mode8VoiceStudioVideo {...props} />;
  }
  if (props.themeMode === "mode7" || props.themeMode === "creator") {
    return <Mode7CreatorVideo {...props} />;
  }
  if (props.themeMode === "default") {
    return <DefaultTactileVideo {...props} />;
  }
  if (props.themeMode === "mode6" || props.themeMode === "visual" || props.themeMode === "nanobanana") {
    return <Mode6VisualVideo {...props} />;
  }
  if (props.themeMode === "mode5" || props.themeMode === "desk") {
    return <Mode5DeskVideo {...props} />;
  }
  if (props.themeMode === "apple") {
    return <AppleKeynoteVideo {...props} />;
  }
  if (props.themeMode === "style2") {
    return <Style2Video {...props} />;
  }
  return <Style1Video {...props} />;
};
