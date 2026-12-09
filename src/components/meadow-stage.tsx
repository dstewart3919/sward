import { useEffect, useRef } from "react";
import { hydrateField, useField } from "@/grass/field-store";
import { mountMeadow } from "@/grass/meadow";

export function MeadowStage() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    hydrateField();
    let handle: { dispose: () => void } | null = null;
    try {
      handle = mountMeadow(canvas);
    } catch (err) {
      useField.setState({
        error: err instanceof Error ? err.message : "WebGL failed to start",
        ready: false,
      });
    }
    return () => {
      handle?.dispose();
    };
  }, []);

  return (
    <canvas
      ref={ref}
      className="absolute inset-0 h-full w-full touch-none"
      aria-label="Meadow. Drag to look around, tap the grass for a gust."
    />
  );
}
