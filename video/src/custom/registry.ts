import React from "react";
import type { ResolvedAssetPayload, SceneSpec } from "../types";

export interface CustomSceneProps {
  scene: SceneSpec;
  resolvedAssets?: Record<string, ResolvedAssetPayload>;
  audioEnvelope?: number[];
}

/**
 * Sandbox registry for agent-authored bespoke Remotion scenes.
 * Every registered component MUST follow `.agents/skills/motion-craft/SKILL.md`:
 * - Pure deterministic function of `useCurrentFrame()` (no Math.random, Date.now, CSS transitions)
 * - Stay strictly inside the vertical 9:16 safe zone
 * - Verify with `cd video && npx tsc --noEmit` before rendering
 */
export const CUSTOM_SCENE_REGISTRY: Record<string, React.FC<CustomSceneProps>> = {};
