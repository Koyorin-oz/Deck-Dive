"use client";

import { useEffect } from "react";

interface SceneView {
  /** Where the surface sits, as a CSS length from the top of the screen. Negative: far above. */
  waterline: string;
  /** How dark the water is: 0 at the surface, 1 on the trench floor. */
  depth: number;
  /** Shows the reef a party gathers in. */
  reef?: boolean;
  /** A dive's readouts fill the top of the screen: the corner buttons move under them. */
  hud?: boolean;
}

/** What a screen with no view of its own shows: open water, well under the surface. */
const AWAY: SceneView = { waterline: "-45vh", depth: 0.5 };

function show(view: SceneView) {
  const root = document.documentElement;
  root.style.setProperty("--waterline", view.waterline);
  root.style.setProperty("--depth", String(Math.min(1, Math.max(0, view.depth))));
  root.style.setProperty("--reef", view.reef ? "1" : "0");
  root.toggleAttribute("data-hud", view.hud === true);
}

/** Points the scene behind the page at what this screen is about. */
export function useScene({ waterline, depth, reef = false, hud = false }: SceneView) {
  useEffect(() => {
    show({ waterline, depth, reef, hud });
  }, [waterline, depth, reef, hud]);

  useEffect(() => () => show(AWAY), []);
}
