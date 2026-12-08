"use client";

import { useEffect } from "react";

/** Darkens the backdrop: 0 is the surface, 1 the trench floor. */
export function useDepthVar(ratio: number) {
  useEffect(() => {
    document.documentElement.style.setProperty("--depth", String(Math.min(1, Math.max(0, ratio))));
  }, [ratio]);

  useEffect(() => {
    return () => {
      document.documentElement.style.setProperty("--depth", "0");
    };
  }, []);
}
