import React from "react";
import { Audio, Sequence, staticFile, useVideoConfig } from "remotion";
import { WordCaptions } from "../../components/WordCaptions";
import type { ExplainerProps } from "../../types";
import { SubtleEditorialGrid } from "./graphics";
import { Style2SceneRenderer } from "./scenes";
import { getStyle2CaptionPalette, STYLE2 } from "./theme";
import { EditorialTransition } from "./transitions";

export const Style2Video: React.FC<ExplainerProps> = ({
  audioFile,
  scenes,
  words,
  resolvedAssets,
  audioEnvelope,
}) => {
  const { fps } = useVideoConfig();
  const captionPalette = getStyle2CaptionPalette();

  return (
    <SubtleEditorialGrid>
      {audioFile ? <Audio src={staticFile(audioFile)} /> : null}

      {/* Safe vertical editorial frame (868x1170, clear of TikTok bottom 610px and right 148px) */}
      <div
        style={{
          position: "absolute",
          top: STYLE2.safeBox.top,
          bottom: STYLE2.safeBox.bottom,
          left: STYLE2.safeBox.left,
          right: STYLE2.safeBox.right,
        }}
      >
        {scenes.map((scene, idx) => {
          const baseFrom = Math.max(0, Math.round(scene.start * fps));
          const baseDur = Math.max(1, Math.round((scene.end - scene.start) * fps));
          return (
            <Sequence key={idx} from={baseFrom} durationInFrames={baseDur + 5}>
              <EditorialTransition>
                <Style2SceneRenderer
                  scene={scene}
                  index={idx}
                  resolvedAssets={resolvedAssets}
                  audioEnvelope={audioEnvelope}
                />
              </EditorialTransition>
            </Sequence>
          );
        })}
      </div>

      <WordCaptions words={words} palette={captionPalette} />
    </SubtleEditorialGrid>
  );
};
