"use client";

import { useEffect, useState } from "react";

export function useViewportGridHeight({
  initial,
  min,
  max,
  offset,
}: {
  initial: number;
  min: number;
  max: number;
  offset: number;
}) {
  const [viewportHeight, setViewportHeight] = useState<number | null>(null);
  const [adjustment, setAdjustment] = useState(0);

  useEffect(() => {
    const updateHeight = () => setViewportHeight(window.innerHeight);
    updateHeight();
    window.addEventListener("resize", updateHeight);
    return () => window.removeEventListener("resize", updateHeight);
  }, []);

  const baseHeight = viewportHeight === null ? initial : viewportHeight - offset;
  const height = Math.min(max, Math.max(min, baseHeight + adjustment));
  const setHeight = (nextHeight: number) => {
    setAdjustment(Math.min(max, Math.max(min, nextHeight)) - baseHeight);
  };

  return [height, setHeight] as const;
}
