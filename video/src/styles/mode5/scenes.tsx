import React from "react";
import { CUSTOM_SCENE_REGISTRY } from "../../custom/registry";
import { ComposableMotionScene } from "../../motion";
import type { ResolvedAssetPayload, SceneSpec } from "../../types";
import { DESK_COLORS, loadDeskFonts } from "./theme";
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

/** Dispatches explicit `desk_*`, `custom_motion`, and standard Soctra scene types in Mode 5. */
export const Mode5SceneRenderer: React.FC<{
  scene: SceneSpec;
  resolvedAssets?: Record<string, ResolvedAssetPayload>;
  audioEnvelope?: number[];
}> = ({ scene, resolvedAssets, audioEnvelope }) => {
  const resolvedAsset = scene.illustrationId ? resolvedAssets?.[scene.illustrationId] : undefined;
  if (scene.type === "custom_motion") {
    const CustomComp = scene.customId ? CUSTOM_SCENE_REGISTRY[scene.customId] : undefined;
    if (CustomComp) {
      return <CustomComp scene={scene} resolvedAssets={resolvedAssets} audioEnvelope={audioEnvelope} />;
    }
    const fonts = loadDeskFonts();
    return (
      <ComposableMotionScene
        scene={scene}
        resolvedAssets={resolvedAssets}
        audioEnvelope={audioEnvelope}
        palette={{
          bg: DESK_COLORS.paper,
          surface: DESK_COLORS.card,
          ink: DESK_COLORS.ink,
          muted: DESK_COLORS.inkSoft,
          accent: DESK_COLORS.crimson,
          accentInk: "#FFFFFF",
          border: DESK_COLORS.cardBorder,
          sansFont: fonts.sans,
          serifFont: fonts.serif,
          monoFont: fonts.mono,
        }}
      />
    );
  }
  switch (scene.type) {
    case "desk_strike_swap":
    case "kinetic_text":
      return <DeskStrikeSwapScene scene={scene} resolvedAsset={resolvedAsset} audioEnvelope={audioEnvelope} />;
    case "desk_repo_card":
      return <DeskRepoCardScene scene={scene} resolvedAsset={resolvedAsset} />;
    case "desk_monitor":
      return <DeskMonitorScene scene={scene} />;
    case "desk_terminal_install":
      return <DeskTerminalInstallScene scene={scene} />;
    case "desk_torn_paper":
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
      return <DeskSocialCtaScene scene={scene} />;
    default:
      return <DeskStrikeSwapScene scene={scene} resolvedAsset={resolvedAsset} audioEnvelope={audioEnvelope} />;
  }
};
