import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { APPLE_CURVES, appleSpring, cinematicPush } from "./motion";

const CLAMP = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

export type AppleTransitionKind = "focus_fade" | "match_zoom" | "mask_wipe";

/**
 * Calm, spatial Apple scene transition wrapper:
 * - focus_fade: gentle scale-up settle + soft exit dissolve
 * - match_zoom: smooth zoom-in entrance & subtle zoom-through handoff
 * - mask_wipe: clean vertical clip-path curtain reveal
 */
export const AppleSceneTransition: React.FC<{
  kind?: AppleTransitionKind;
  isFirst?: boolean;
  children: React.ReactNode;
}> = ({ kind = "focus_fade", isFirst = false, children }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const enterSpan = Math.max(6, Math.round(fps * (isFirst ? 0.25 : 0.35)));
  const exitSpan = Math.max(6, Math.round(fps * 0.28));
  const exitStart = Math.max(enterSpan + 2, durationInFrames - exitSpan);

  const enterP = appleSpring(frame, fps, { preset: "ui" });
  const enterOpacity = isFirst
    ? interpolate(frame, [0, Math.max(4, Math.round(fps * 0.16))], [0.25, 1], CLAMP)
    : interpolate(frame, [0, enterSpan], [0, 1], { ...CLAMP, easing: APPLE_CURVES.easeOut });
  const exitOpacity = interpolate(frame, [exitStart, durationInFrames], [1, 0], {
    ...CLAMP,
    easing: APPLE_CURVES.easeInOut,
  });

  const driftScale = cinematicPush(frame, durationInFrames, 0.985, 1.022);
  let transform = `scale(${driftScale})`;
  let clipPath: string | undefined;

  if (kind === "match_zoom") {
    const zoomIn = isFirst ? 1 : interpolate(enterP, [0, 1], [0.92, 1], CLAMP);
    const zoomOut = interpolate(frame, [exitStart, durationInFrames], [1, 1.06], {
      ...CLAMP,
      easing: APPLE_CURVES.easeInOut,
    });
    transform = `scale(${zoomIn * driftScale * zoomOut})`;
  } else if (kind === "mask_wipe") {
    const wipe = interpolate(frame, [0, enterSpan], [18, 0], {
      ...CLAMP,
      easing: APPLE_CURVES.easeOut,
    });
    clipPath = wipe > 0.1 ? `inset(${wipe}% 0% 0% 0% round 24px)` : undefined;
    const exitY = interpolate(frame, [exitStart, durationInFrames], [0, -16], CLAMP);
    transform = `translateY(${exitY}px) scale(${driftScale})`;
  } else {
    const enterY = isFirst ? 0 : interpolate(enterP, [0, 1], [16, 0], CLAMP);
    const exitY = interpolate(frame, [exitStart, durationInFrames], [0, -12], CLAMP);
    transform = `translateY(${enterY + exitY}px) scale(${driftScale})`;
  }

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        opacity: enterOpacity * exitOpacity,
        transform,
        transformOrigin: "center center",
        clipPath,
      }}
    >
      {children}
    </div>
  );
};
