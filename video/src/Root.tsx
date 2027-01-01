import React from "react";
import { Composition } from "remotion";
import { ExplainerVideo } from "./ExplainerVideo";
import { THEME } from "./theme";
import type { ExplainerProps } from "./types";

const defaultProps: ExplainerProps = {
  title: "Soctra Explainer",
  audioFile: "",
  totalDuration: 5,
  themeMode: "default",
  scenes: [
    {
      type: "default_phone_scroll",
      title: "Soctra Video Template",
      body: ["Minimal 2D panels", "Synced word-by-word captions"],
      start: 0,
      end: 5,
    },
  ],
  words: [],
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="ExplainerVideo"
      component={ExplainerVideo}
      durationInFrames={THEME.fps * 5}
      fps={THEME.fps}
      width={THEME.width}
      height={THEME.height}
      defaultProps={defaultProps}
      calculateMetadata={({ props }) => {
        const effectiveFps = props.fps === 60 ? 60 : THEME.fps;
        const frames = Math.max(1, Math.ceil((props.totalDuration || 5) * effectiveFps));
        return {
          durationInFrames: frames,
          fps: effectiveFps,
          width: THEME.width,
          height: THEME.height,
        };
      }}
    />
  );
};
