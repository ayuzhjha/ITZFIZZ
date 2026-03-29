"use client";

import React, { useEffect, useLayoutEffect, useRef, useCallback } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

// ─── Particle (simplified, no per-frame layout reads) ───────────────────────
interface Particle {
  x: number;
  y: number;
  vy: number;
  vx: number;
  size: number;
  opacity: number;
  phase: number; // for sin pulse
}

export default function Hero() {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef  = useRef<HTMLCanvasElement>(null);
  const heroWrapRef = useRef<HTMLDivElement>(null);      // the tilt target
  const headlineRef = useRef<HTMLDivElement>(null);
  const statsRef    = useRef<HTMLDivElement>(null);
  const glowRef     = useRef<HTMLDivElement>(null);
  const scrollIndicatorRef = useRef<HTMLDivElement>(null);
  const noiseRef    = useRef<HTMLDivElement>(null);
  const ruleLeftRef  = useRef<HTMLDivElement>(null);
  const ruleRightRef = useRef<HTMLDivElement>(null);
  const bgSpotRef    = useRef<HTMLDivElement>(null);
  const amberGlowRef = useRef<HTMLDivElement>(null); // replaces drop-shadow filter
  const layer1Ref    = useRef<HTMLDivElement>(null);
  const layer2Ref    = useRef<HTMLDivElement>(null);

  // Lerped mouse state – updated in mousemove, consumed in single RAF
  const mouseTargetRef = useRef({ x: 0, y: 0 });
  const tiltCurrentRef = useRef({ rx: 0, ry: 0 });

  // Particle data
  const particlesRef = useRef<Particle[]>([]);

  // Cached canvas center (updated on resize, NOT in RAF)
  const canvasCenterRef = useRef({ w: 0, h: 0 });

  // Scroll progress shared with particle RAF
  const scrollProgressRef = useRef(0);

  // Single RAF id
  const rafRef = useRef<number>(0);

  const PARTICLE_COUNT = 38; // sweet-spot: visible but not heavy
  const headlineText = "W E L C O M E   I T Z F I Z Z";

  // ─── Init particles (no DOM reads in loop) ──────────────────────────────
  const initParticles = useCallback((w: number, h: number) => {
    particlesRef.current = Array.from({ length: PARTICLE_COUNT }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vy: 0.15 + Math.random() * 0.35,
      vx: (Math.random() - 0.5) * 0.15,
      size: 0.8 + Math.random() * 1.6,
      opacity: 0.08 + Math.random() * 0.3,
      phase: Math.random() * Math.PI * 2,
    }));
  }, []);

  // ─── Draw particles (zero layout reads) ─────────────────────────────────
  const drawParticles = useCallback((ctx: CanvasRenderingContext2D, time: number) => {
    const { w, h } = canvasCenterRef.current;
    ctx.clearRect(0, 0, w, h);

    const speedMult = 1 + scrollProgressRef.current * 2.5;

    for (const p of particlesRef.current) {
      p.y -= p.vy * speedMult;
      p.x += p.vx;
      if (p.y < -4) {
        p.y = h + 4;
        p.x = Math.random() * w;
      }
      if (p.x < 0) p.x = w;
      if (p.x > w) p.x = 0;

      const pulse = 0.65 + 0.35 * Math.sin(time * 0.0008 + p.phase);
      ctx.globalAlpha = p.opacity * pulse;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, 6.2832);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }, []);

  // ─── Single unified RAF ──────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const updateSize = () => {
      const dpr = Math.min(window.devicePixelRatio ?? 1, 1.5); // cap DPR for perf
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width  = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width  = w + "px";
      canvas.style.height = h + "px";
      canvasCenterRef.current = { w: canvas.width, h: canvas.height };
    };

    updateSize();
    initParticles(canvas.width, canvas.height);

    const ctx = canvas.getContext("2d", { alpha: true })!;

    let lastTime = 0;
    function loop(time: number) {
      // Cap to ~60fps (skip if <12ms since last frame)
      if (time - lastTime > 12) {
        // Tilt lerp – cheap math only, zero DOM reads
        const tr = tiltCurrentRef.current;
        const mt = mouseTargetRef.current;
        tr.rx += (mt.y * 7  - tr.rx) * 0.07;
        tr.ry += (mt.x * 10 - tr.ry) * 0.07;
        if (heroWrapRef.current) {
          heroWrapRef.current.style.transform =
            `rotateX(${tr.rx}deg) rotateY(${tr.ry}deg)`;
        }

        drawParticles(ctx, time);
        lastTime = time;
      }
      rafRef.current = requestAnimationFrame(loop);
    }

    rafRef.current = requestAnimationFrame(loop);

    const onResize = () => {
      updateSize();
      initParticles(canvas.width, canvas.height);
    };
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener("resize", onResize);
    };
  }, [drawParticles, initParticles]);

  // ─── Mouse move (passive listener) ──────────────────────────────────────
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const cx = window.innerWidth  / 2;
      const cy = window.innerHeight / 2;
      mouseTargetRef.current.x =  (e.clientX - cx) / cx;
      mouseTargetRef.current.y =  (cy - e.clientY) / cy;

      // Move spotlight via CSS custom property (no reflow)
      if (bgSpotRef.current) {
        const xp = (e.clientX / window.innerWidth)  * 100;
        const yp = (e.clientY / window.innerHeight) * 100;
        bgSpotRef.current.style.setProperty("--sx", xp + "%");
        bgSpotRef.current.style.setProperty("--sy", yp + "%");
      }
    };

    const onOrientation = (e: DeviceOrientationEvent) => {
      if (e.beta  !== null) mouseTargetRef.current.y = Math.max(-1, Math.min(1, e.beta  / 45));
      if (e.gamma !== null) mouseTargetRef.current.x = Math.max(-1, Math.min(1, e.gamma / 45));
    };

    window.addEventListener("mousemove",        onMove,        { passive: true });
    window.addEventListener("deviceorientation", onOrientation, { passive: true });
    return () => {
      window.removeEventListener("mousemove",        onMove);
      window.removeEventListener("deviceorientation", onOrientation);
    };
  }, []);

  // ─── GSAP timeline + ScrollTrigger ──────────────────────────────────────
  useLayoutEffect(() => {
    const chars = Array.from(
      headlineRef.current?.querySelectorAll(".hchar") ?? []
    ) as HTMLElement[];

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

      // Noise fade
      tl.to(noiseRef.current, { opacity: 1, duration: 0.4, ease: "none" }, 0);

      // Headline chars
      tl.fromTo(
        chars.length ? chars : ".hchar",
        { y: -28, opacity: 0 },
        { y: 0, opacity: 1, stagger: 0.035, duration: 0.55 },
        0.2
      );

      // Rules
      tl.fromTo(
        [ruleLeftRef.current, ruleRightRef.current],
        { scaleX: 0 },
        { scaleX: 1, duration: 0.65, ease: "expo.out", stagger: 0.07 },
        0.8
      );

      // Hero object
      tl.fromTo(
        ".hero-object-wrap",
        { scale: 0.86, opacity: 0 },
        { scale: 1, opacity: 1, duration: 1.1, ease: "expo.out" },
        1.0
      );

      // Stats
      tl.fromTo(
        ".stat-item",
        { y: 18, opacity: 0 },
        { y: 0, opacity: 1, stagger: 0.11, duration: 0.6 },
        1.4
      );

      // Glow pulse (using opacity on a dedicated div — NO filter)
      tl.fromTo(
        glowRef.current,
        { opacity: 0 },
        { opacity: 0.45, duration: 0.5, yoyo: true, repeat: 1, ease: "sine.inOut" },
        1.8
      );

      // Scroll indicator
      tl.fromTo(
        scrollIndicatorRef.current,
        { opacity: 0, y: 8 },
        {
          opacity: 1, y: 0, duration: 0.55,
          onComplete: () => {
            gsap.to(scrollIndicatorRef.current, {
              y: 7, duration: 1.0, ease: "sine.inOut", yoyo: true, repeat: -1,
            });
          },
        },
        2.0
      );

      // ─── Stat counters (triggered by ScrollTrigger, not timeline) ───────
      statsRef.current?.querySelectorAll(".stat-num").forEach((el) => {
        const target  = parseFloat(el.getAttribute("data-target") || "0");
        const isFloat = el.getAttribute("data-target")?.includes(".") ?? false;
        const suffix  = el.getAttribute("data-suffix") || "";
        const obj     = { val: 0 };
        ScrollTrigger.create({
          trigger: el, start: "top 90%", once: true,
          onEnter: () => {
            obj.val = 0;
            gsap.to(obj, {
              val: target, duration: 1.6, ease: "power2.out",
              onUpdate: () => {
                el.textContent =
                  (isFloat ? obj.val.toFixed(1) : Math.round(obj.val).toString()) + suffix;
              },
            });
          },
        });
      });

      // ─── Scroll-driven scrub ─────────────────────────────────────────────
      const oddChars  = chars.filter((_, i) => i % 2 !== 0);
      const evenChars = chars.filter((_, i) => i % 2 === 0);

      const scrollTl = gsap.timeline({ defaults: { ease: "none" } });

      // Parallax depth layers (cheap translate only)
      scrollTl.to(layer1Ref.current, { y: "14vh" }, 0);
      scrollTl.to(layer2Ref.current, { y: "32vh" }, 0);

      // Hero object — translate + scale + rotate (NO filter in scroll)
      scrollTl.to(".hero-object-wrap", { x: "33vw", scale: 0.79, rotate: 5.5 }, 0);

      // Reveal amber glow element instead of drop-shadow filter
      scrollTl.to(amberGlowRef.current, { opacity: 1 }, 0);

      // Headline split out (opacity + translateX only, NO blur filter — cheaper)
      scrollTl.to(oddChars,  { x:  75, opacity: 0 }, 0);
      scrollTl.to(evenChars, { x: -75, opacity: 0 }, 0);

      // Stats slide up
      scrollTl.to(statsRef.current, { y: -38, opacity: 0 }, 0);

      ScrollTrigger.create({
        trigger: sectionRef.current,
        start:   "top top",
        end:     "+=180%",
        pin:     true,
        scrub:   2,          // slightly higher scrub = smoother / less jank
        animation: scrollTl,
        onUpdate: (self) => { scrollProgressRef.current = self.progress; },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <>
      {/* Noise */}
      <div ref={noiseRef} className="noise-overlay" style={{ opacity: 0 }} />

      {/* Particle canvas — fixed, pointer-none, force own GPU layer */}
      <canvas
        ref={canvasRef}
        className="fixed inset-0 pointer-events-none"
        style={{ zIndex: 1, willChange: "transform", transform: "translateZ(0)" }}
      />

      {/* ── Hero section ── */}
      <section
        ref={sectionRef}
        className="relative w-full overflow-hidden bg-[#0a0a0a] text-white flex flex-col"
        style={{ height: "100svh", perspective: "1000px" }}
      >
        {/* Base radial */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            zIndex: 0,
            background: "radial-gradient(circle at 30% 40%, rgba(25,25,55,0.55) 0%, transparent 65%)",
          }}
        />

        {/* Dynamic spotlight — uses CSS vars, no inline change triggers reflow */}
        <div
          ref={bgSpotRef}
          className="absolute inset-0 pointer-events-none"
          style={{
            zIndex: 1,
            // CSS var fallback; updated via setProperty
            "--sx": "50%",
            "--sy": "50%",
            background: "radial-gradient(circle at var(--sx, 50%) var(--sy, 50%), rgba(255,175,55,0.07) 0%, transparent 55%)",
            transform: "translateZ(0)",
          } as React.CSSProperties}
        />

        {/* Layer 1 — grid (slowest parallax) */}
        <div
          ref={layer1Ref}
          className="absolute inset-0 pointer-events-none"
          style={{ zIndex: 2, transform: "translateZ(0)" }}
        >
          <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style={{ opacity: 0.04 }}>
            <defs>
              <pattern id="g" width="64" height="64" patternUnits="userSpaceOnUse">
                <path d="M 64 0 L 0 0 0 64" fill="none" stroke="white" strokeWidth="0.5"/>
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#g)" />
          </svg>
        </div>

        {/* Layer 2 — blobs */}
        <div
          ref={layer2Ref}
          className="absolute inset-0 overflow-hidden pointer-events-none"
          style={{ zIndex: 3, transform: "translateZ(0)" }}
        >
          <div style={{
            position: "absolute", width: 480, height: 480,
            borderRadius: "50%", filter: "blur(110px)",
            background: "rgba(40,40,120,0.18)",
            top: -100, left: -80,
          }} />
          <div style={{
            position: "absolute", width: 360, height: 360,
            borderRadius: "50%", filter: "blur(90px)",
            background: "rgba(120,70,10,0.1)",
            bottom: -80, right: -40,
          }} />
        </div>

        {/* ── Main content ── */}
        <div
          className="relative flex flex-col h-full w-full mx-auto px-6 md:px-12"
          style={{ zIndex: 10, maxWidth: 1400 }}
        >
          {/* TOP — Headline */}
          <div
            className="flex flex-col items-center"
            style={{ paddingTop: "clamp(44px, 7vh, 90px)" }}
          >
            {/* Rules */}
            <div className="w-full flex items-center gap-4 mb-5">
              <div
                ref={ruleLeftRef}
                style={{
                  height: 1, flex: 1,
                  background: "linear-gradient(to right, transparent, rgba(255,255,255,0.25))",
                  transformOrigin: "left",
                  transform: "scaleX(0)",
                }}
              />
              <span style={{
                fontSize: 10, letterSpacing: "0.3em", color: "rgba(255,255,255,0.28)",
                textTransform: "uppercase", fontFamily: "var(--font-inter)",
                whiteSpace: "nowrap",
              }}>
                Digital Studio
              </span>
              <div
                ref={ruleRightRef}
                style={{
                  height: 1, flex: 1,
                  background: "linear-gradient(to left, transparent, rgba(255,255,255,0.25))",
                  transformOrigin: "left",
                  transform: "scaleX(0)",
                }}
              />
            </div>

            {/* Headline */}
            <div ref={headlineRef} style={{ transform: "translateZ(0)", textAlign: "center", width: "100%" }}>
              <h1 style={{
                fontFamily: "var(--font-bebas), sans-serif",
                fontSize: "clamp(32px, 7.2vw, 86px)",
                letterSpacing: "0.3em",
                paddingLeft: "0.3em",
                lineHeight: 1,
                margin: 0,
                textTransform: "uppercase",
                color: "white",
              }}>
                {headlineText.split("").map((char, i) => (
                  <span
                    key={i}
                    className="hchar"
                    style={{
                      display: "inline-block",
                      transform: "translateZ(0)",
                      width: char === " " ? "0.25em" : undefined,
                    }}
                  >
                    {char !== " " ? char : "\u00A0"}
                  </span>
                ))}
              </h1>
            </div>
          </div>

          {/* MIDDLE — Hero Object */}
          <div className="flex-1 flex items-center justify-center relative">
            {/* Ambient glow under car (opacity-only animated on scroll) */}
            <div
              ref={glowRef}
              style={{
                position: "absolute",
                bottom: "8%",
                left: "50%",
                transform: "translateX(-50%) translateZ(0)",
                width: 440,
                height: 55,
                borderRadius: "50%",
                filter: "blur(38px)",
                background: "rgba(255, 170, 30, 0.65)",
                opacity: 0,
                pointerEvents: "none",
              }}
            />

            {/* Amber glow positioned with the car for scroll-reveal (replaces expensive drop-shadow) */}
            <div
              ref={amberGlowRef}
              style={{
                position: "absolute",
                width: "clamp(250px,45vw,600px)",
                height: "clamp(100px,18vw,240px)",
                borderRadius: "50%",
                filter: "blur(50px)",
                background: "rgba(255,140,30,0.18)",
                opacity: 0,
                pointerEvents: "none",
                transform: "translateZ(0)",
              }}
            />

            {/* Tilt wrapper — hero-object-wrap is GSAP target for scroll x/scale/rotate */}
            <div
              className="hero-object-wrap"
              style={{ opacity: 0, transform: "translateZ(0)" }}
            >
              {/* Inner tilt wrapper — mouse rotateX/Y applied here */}
              <div
                ref={heroWrapRef}
                style={{
                  transformStyle: "preserve-3d",
                  transform: "rotateX(0deg) rotateY(0deg)",
                  willChange: "transform",
                }}
              >
                {/* Car visual */}
                <div style={{
                  position: "relative",
                  width: "clamp(260px, 48vw, 660px)",
                  height: "clamp(105px, 19vw, 260px)",
                }}>
                  {/* Chassis bar */}
                  <div style={{
                    position: "absolute", bottom: "16%", left: 0, right: 0, height: "38%",
                    background: "linear-gradient(180deg, #3a3a3a 0%, #111 100%)",
                    borderRadius: 8,
                  }} />
                  {/* Car cabin */}
                  <div style={{
                    position: "absolute",
                    bottom: "52%",
                    left: "18%", right: "14%",
                    height: "62%",
                    borderRadius: "58px 58px 6px 6px",
                    background: "linear-gradient(135deg, #ddd 0%, #aaa 45%, #777 100%)",
                    boxShadow: "0 0 30px rgba(255,255,255,0.07)",
                    overflow: "hidden",
                  }}>
                    {/* Front windshield */}
                    <div style={{
                      position: "absolute", top: "12%", left: "6%", right: "32%", height: "55%",
                      borderRadius: "38px 38px 4px 4px",
                      background: "rgba(0,0,0,0.72)",  // no backdrop-blur
                    }} />
                    {/* Rear window */}
                    <div style={{
                      position: "absolute", top: "14%", right: "6%", left: "56%", height: "50%",
                      borderRadius: "18px 18px 4px 4px",
                      background: "rgba(0,0,0,0.7)",
                    }} />
                    {/* Highlight streak */}
                    <div style={{
                      position: "absolute", top: "18%", left: 0, right: 0,
                      height: 3, background: "rgba(255,255,255,0.18)",
                      transform: "rotate(-4deg)",
                    }} />
                  </div>
                  {/* Headlight (amber) */}
                  <div style={{
                    position: "absolute", bottom: "52%", right: "3%",
                    width: "5%", height: "18%", borderRadius: "50%",
                    background: "rgba(255,215,90,0.95)",
                    boxShadow: "0 0 18px 7px rgba(255,215,70,0.45)",
                  }} />
                  {/* Taillight (red) */}
                  <div style={{
                    position: "absolute", bottom: "52%", left: "4%",
                    width: "4.5%", height: "17%", borderRadius: "50%",
                    background: "rgba(255,55,55,0.85)",
                    boxShadow: "0 0 14px 5px rgba(255,30,30,0.3)",
                  }} />
                  {/* Ground shadow */}
                  <div style={{
                    position: "absolute", bottom: 0, left: "6%", right: "6%",
                    height: 12, borderRadius: "50%",
                    background: "rgba(0,0,0,0.5)", filter: "blur(8px)",
                  }} />
                  {/* Wheel L */}
                  <div style={{
                    position: "absolute", bottom: "4%", left: "8%",
                    width: "clamp(28px, 6.5vw, 86px)", height: "clamp(28px, 6.5vw, 86px)",
                    borderRadius: "50%", border: "3px solid #555",
                    background: "radial-gradient(circle at 33% 33%, #555, #111)",
                  }} />
                  {/* Wheel R */}
                  <div style={{
                    position: "absolute", bottom: "4%", right: "12%",
                    width: "clamp(28px, 6.5vw, 86px)", height: "clamp(28px, 6.5vw, 86px)",
                    borderRadius: "50%", border: "3px solid #555",
                    background: "radial-gradient(circle at 33% 33%, #555, #111)",
                  }} />
                </div>
              </div>
            </div>
          </div>

          {/* BOTTOM — Stats */}
          <div
            ref={statsRef}
            style={{
              paddingBottom: "clamp(28px, 5.5vh, 72px)",
              transform: "translateZ(0)",
            }}
          >
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "clamp(32px, 6vw, 100px)" }}>
              {[
                { target: "98",  suffix: "%", label: "Client Satisfaction" },
                { target: "200", suffix: "+", label: "Projects Delivered"  },
                { target: "12",  suffix: "",  label: "Industry Awards"     },
              ].map(({ target, suffix, label }, i) => (
                <div key={i} className="stat-item" style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                  <span
                    className="stat-num"
                    data-target={target}
                    data-suffix={suffix}
                    style={{
                      fontFamily: "var(--font-bebas), sans-serif",
                      fontSize: "clamp(34px, 5.5vw, 70px)",
                      lineHeight: 1,
                      color: "white",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    0{suffix}
                  </span>
                  <span style={{
                    marginTop: 8, fontSize: 11,
                    letterSpacing: "0.24em", textTransform: "uppercase",
                    color: "rgba(255,255,255,0.38)",
                    fontFamily: "var(--font-inter)",
                  }}>
                    {label}
                  </span>
                </div>
              ))}
            </div>

            {/* Scroll indicator */}
            <div
              ref={scrollIndicatorRef}
              style={{
                marginTop: 36, display: "flex", flexDirection: "column",
                alignItems: "center", gap: 8, opacity: 0,
                transform: "translateZ(0)",
              }}
            >
              <span style={{
                fontSize: 10, letterSpacing: "0.4em",
                color: "rgba(255,255,255,0.28)", textTransform: "uppercase",
              }}>
                Scroll to explore
              </span>
              <div style={{
                width: 1, height: 32,
                background: "linear-gradient(to bottom, rgba(255,255,255,0.3), transparent)",
              }} />
            </div>
          </div>
        </div>
      </section>

      {/* Content after */}
      <div style={{
        position: "relative", zIndex: 10, minHeight: "120vh",
        background: "#0a0a0a", display: "flex", alignItems: "center", justifyContent: "center",
      }}>
        <p style={{ color: "rgba(255,255,255,0.15)", fontSize: 12, letterSpacing: "0.3em", textTransform: "uppercase" }}>
          — More content below —
        </p>
      </div>
    </>
  );
}
