import React from "react";
import { DefaultTactileVideo } from "./styles/default/DefaultVideo";
import { Mode5DeskVideo } from "./styles/mode5/Mode5Video";
import { Mode6VisualVideo } from "./styles/mode6/Mode6Video";
import { Mode7CreatorVideo } from "./styles/mode7/Mode7Video";
import { Style2Video } from "./styles/style2/Style2Video";
import { Mode8VoiceStudioVideo } from "./styles/mode8/Mode8Video";
import type { ExplainerProps } from "./types";

export const ExplainerVideo: React.FC<ExplainerProps> = (props) => {
  if (props.themeMode === "mode8" || props.themeMode === "voice_studio") {
    return <Mode8VoiceStudioVideo {...props} />;
  }
  if (props.themeMode === "mode7" || props.themeMode === "creator") {
    return <Mode7CreatorVideo {...props} />;
  }
  if (props.themeMode === "mode6" || props.themeMode === "visual" || props.themeMode === "nanobanana") {
    return <Mode6VisualVideo {...props} />;
  }
  if (props.themeMode === "mode5" || props.themeMode === "desk") {
    return <Mode5DeskVideo {...props} />;
  }
  if (props.themeMode === "style2") {
    return <Style2Video {...props} />;
  }
  return <DefaultTactileVideo {...props} />;
};
