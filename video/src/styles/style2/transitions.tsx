import React from "react";
import { SceneTransitionShell } from "../../motion";

/**
 * Controlled Swiss editorial velocity-matched transition between scenes.
 */
export const EditorialTransition: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <SceneTransitionShell enterFrames={10} exitFrames={7} pushFrom={1} pushTo={1.032} maxBlurPx={5}>
    {children}
  </SceneTransitionShell>
);
