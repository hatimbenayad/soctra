import React from "react";
import type { SceneSpec } from "../../types";
import {
  DeskMonitorScene,
  DeskRepoCardScene,
  DeskStrikeSwapScene,
  DeskTerminalInstallScene,
} from "./scenesCore";
import {
  DeskFallbackDiagramScene,
  DeskKeyCardScene,
  DeskSocialCtaScene,
  DeskTornPaperScene,
} from "./scenesExtra";

/** Dispatches both explicit `desk_*` templates and standard Soctra scene types in Mode 5. */
export const Mode5SceneRenderer: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  switch (scene.type) {
    case "desk_strike_swap":
    case "kinetic_text":
      return <DeskStrikeSwapScene scene={scene} />;
    case "desk_repo_card":
    case "list":
    case "table":
      return <DeskRepoCardScene scene={scene} />;
    case "desk_monitor":
    case "panel":
      return <DeskMonitorScene scene={scene} />;
    case "desk_terminal_install":
    case "terminal":
      return <DeskTerminalInstallScene scene={scene} />;
    case "desk_torn_paper":
    case "code":
      return <DeskTornPaperScene scene={scene} />;
    case "desk_key_card":
    case "big_number":
    case "stat":
      return <DeskKeyCardScene scene={scene} />;
    case "desk_fallback_diagram":
    case "split":
    case "diagram":
      return <DeskFallbackDiagramScene scene={scene} />;
    case "desk_social_cta":
    case "popup":
    case "quote":
      return <DeskSocialCtaScene scene={scene} />;
    default:
      return <DeskStrikeSwapScene scene={scene} />;
  }
};
