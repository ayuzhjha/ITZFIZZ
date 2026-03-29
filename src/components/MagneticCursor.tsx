"use client";

import { useEffect, useRef, useCallback } from "react";

export default function MagneticCursor() {
  const ringRef = useRef<HTMLDivElement>(null);
  const dotRef  = useRef<HTMLDivElement>(null);

  // Target = exact mouse position
  // Current = lerped ring position
  const target  = useRef({ x: -100, y: -100 });
  const current = useRef({ x: -100, y: -100 });
  const rafRef  = useRef<number>(0);

  const loop = useCallback(() => {
    const dx = target.current.x - current.current.x;
    const dy = target.current.y - current.current.y;

    // Only update DOM if meaningful movement (avoids needless paints)
    if (Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05) {
      current.current.x += dx * 0.12;
      current.current.y += dy * 0.12;

      const ring = ringRef.current;
      const dot  = dotRef.current;
      if (ring) {
        ring.style.transform =
          `translate(${current.current.x}px, ${current.current.y}px) translate(-50%, -50%)`;
      }
      if (dot) {
        dot.style.transform =
          `translate(${target.current.x}px, ${target.current.y}px) translate(-50%, -50%)`;
      }
    }

    rafRef.current = requestAnimationFrame(loop);
  }, []);

  useEffect(() => {
    let currentMode = "default";

    const setMode = (mode: "default" | "text" | "object") => {
      if (mode === currentMode) return;
      currentMode = mode;
      const ring = ringRef.current;
      if (!ring) return;

      if (mode === "text") {
        ring.style.width  = "76px";
        ring.style.height = "76px";
        ring.style.borderColor  = "rgba(255,255,255,0.9)";
        ring.style.borderStyle  = "solid";
        ring.style.borderWidth  = "2px";
        ring.style.mixBlendMode = "difference";
        ring.dataset.mode = "";
      } else if (mode === "object") {
        ring.style.width  = "46px";
        ring.style.height = "46px";
        ring.style.borderColor  = "rgba(255,180,40,0.9)";
        ring.style.borderStyle  = "dashed";
        ring.style.borderWidth  = "1.5px";
        ring.style.mixBlendMode = "normal";
        ring.dataset.mode = "crosshair";
      } else {
        ring.style.width  = "32px";
        ring.style.height = "32px";
        ring.style.borderColor  = "rgba(255,255,255,0.55)";
        ring.style.borderStyle  = "solid";
        ring.style.borderWidth  = "1.5px";
        ring.style.mixBlendMode = "difference";
        ring.dataset.mode = "";
      }
    };

    const onMove = (e: MouseEvent) => {
      target.current.x = e.clientX;
      target.current.y = e.clientY;
    };

    const onOver = (e: MouseEvent) => {
      const t = e.target as Element;
      if      (t.closest(".hero-object-wrap")) setMode("object");
      else if (t.closest(".hchar") || t.closest(".stat-item")) setMode("text");
      else    setMode("default");
    };

    document.addEventListener("mousemove", onMove, { passive: true });
    document.addEventListener("mouseover", onOver, { passive: true });
    rafRef.current = requestAnimationFrame(loop);

    return () => {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseover", onOver);
      cancelAnimationFrame(rafRef.current);
    };
  }, [loop]);

  return (
    <>
      {/* Lag ring */}
      <div
        ref={ringRef}
        style={{
          position: "fixed", top: 0, left: 0,
          width: 32, height: 32,
          pointerEvents: "none", zIndex: 9999,
          borderRadius: "50%",
          border: "1.5px solid rgba(255,255,255,0.55)",
          mixBlendMode: "difference",
          willChange: "transform",
          transition: "width 0.18s ease, height 0.18s ease, border-color 0.18s ease, border-style 0.1s",
        }}
      >
        {/* Crosshair lines (visible only via parent data-mode=crosshair via CSS) */}
        <div style={{
          position: "absolute", top: "50%", left: 0, right: 0,
          height: 1, marginTop: -0.5,
          background: "rgba(255,180,40,0.65)",
        }} />
        <div style={{
          position: "absolute", left: "50%", top: 0, bottom: 0,
          width: 1, marginLeft: -0.5,
          background: "rgba(255,180,40,0.65)",
        }} />
      </div>

      {/* Exact dot */}
      <div
        ref={dotRef}
        style={{
          position: "fixed", top: 0, left: 0,
          width: 5, height: 5,
          pointerEvents: "none", zIndex: 9999,
          borderRadius: "50%",
          background: "white",
          mixBlendMode: "difference",
          willChange: "transform",
        }}
      />
    </>
  );
}
