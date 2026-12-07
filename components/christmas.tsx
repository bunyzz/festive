"use client";

import React, { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { motion, useReducedMotion } from "framer-motion";
import type {
  FairyBulb,
  Flake,
  GarlandNeedle,
  GarlandPin,
  HangingOrnament,
  OrnamentPhysicsBody,
} from "@/lib/types";

const BULB_PALETTE = [
  { color: "#ffd98a", filament: "#fffdf4", glowId: "festive-glow-gold" },
  { color: "#f27972", filament: "#ffe7e4", glowId: "festive-glow-ruby" },
  { color: "#72dca9", filament: "#e8fff3", glowId: "festive-glow-pine" },
  { color: "#fff0cf", filament: "#ffffff", glowId: "festive-glow-ivory" },
  { color: "#f9ba62", filament: "#fff8e8", glowId: "festive-glow-amber" },
] as const;

const PINE_TONES = [
  "rgba(42, 92, 68, 0.72)",
  "rgba(58, 118, 86, 0.62)",
  "rgba(31, 70, 52, 0.78)",
  "rgba(128, 178, 152, 0.36)",
] as const;

const SVG_HEIGHT = 160;
const PIN_Y = 24;
const GRAVITY = 0.54;
const REFERENCE_REST_LENGTH = 38;
const MAX_STRETCH = 24;
const PHYSICS_SUBSTEPS = 3;

const SKY_SPARKLES = [
  { id: 0, left: "8%", top: "14%", size: 10, duration: 4.4, delay: -0.6 },
  { id: 1, left: "19%", top: "9%", size: 7, duration: 5.2, delay: -2.1 },
  { id: 2, left: "82%", top: "11%", size: 9, duration: 4.8, delay: -1.4 },
  { id: 3, left: "92%", top: "17%", size: 7, duration: 5.6, delay: -3.2 },
  { id: 4, left: "28%", top: "19%", size: 6, duration: 6.1, delay: -0.9 },
  { id: 5, left: "73%", top: "18%", size: 6, duration: 5.4, delay: -2.7 },
] as const;

function subscribeViewportWidth(callback: () => void) {
  window.addEventListener("resize", callback);
  window.addEventListener("orientationchange", callback);
  return () => {
    window.removeEventListener("resize", callback);
    window.removeEventListener("orientationchange", callback);
  };
}

function getViewportWidthSnapshot(): number {
  return Math.max(window.innerWidth, 320);
}

function getViewportWidthServerSnapshot(): number {
  return 1440;
}

function shortestAngleDelta(fromDeg: number, toDeg: number): number {
  let diff = ((toDeg - fromDeg + 540) % 360) - 180;
  if (diff < -180) diff += 360;
  return diff;
}

function buildGarland(viewportWidth: number): {
  wirePath: string;
  bulbs: FairyBulb[];
  needles: GarlandNeedle[];
  pins: GarlandPin[];
  ornaments: HangingOrnament[];
} {
  // Even swag count anchors high right above the centered pill nav
  const swagCount = viewportWidth < 640 ? 2 : viewportWidth < 1600 ? 4 : 6;
  const swagWidth = viewportWidth / swagCount;
  const halfSwags = swagCount / 2;

  const segments: string[] = [];
  const bulbs: FairyBulb[] = [];
  const needles: GarlandNeedle[] = [];
  const pins: GarlandPin[] = [];
  const ornaments: HangingOrnament[] = [];

  let bulbId = 0;
  let needleId = 0;
  let ornamentId = 0;

  for (let i = 1; i < swagCount; i++) {
    const isCenterPin = i === halfSwags;
    pins.push({
      id: i,
      x: i * swagWidth,
      y: PIN_Y,
      compact: isCenterPin,
    });
  }

  for (let i = 0; i < swagCount; i++) {
    const x0 = i * swagWidth;
    const x2 = (i + 1) * swagWidth;
    const cx = (x0 + x2) / 2;

    const isCenterAdjacent = i === halfSwags - 1 || i === halfSwags;
    const controlY = isCenterAdjacent
      ? viewportWidth < 640
        ? 30
        : 36
      : 52;

    const startX = i === 0 ? -8 : x0;
    const endX = i === swagCount - 1 ? viewportWidth + 8 : x2;

    if (i === 0) {
      segments.push(`M ${startX} ${PIN_Y}`);
    }
    segments.push(
      `Q ${cx.toFixed(1)} ${controlY}, ${endX.toFixed(1)} ${PIN_Y}`
    );

    const samplePoint = (t: number) => {
      const omt = 1 - t;
      const x = omt * omt * startX + 2 * omt * t * cx + t * t * endX;
      const y = omt * omt * PIN_Y + 2 * omt * t * controlY + t * t * PIN_Y;
      const dx = 2 * omt * (cx - startX) + 2 * t * (endX - cx);
      const dy = 2 * omt * (controlY - PIN_Y) + 2 * t * (PIN_Y - controlY);
      const tangent = Math.atan2(dy, dx);
      return { x, y, tangent };
    };

    // Subtle frosted pine needles hugging the draped cord
    const needleSteps = Math.max(18, Math.round(swagWidth / 13));
    for (let k = 0; k < needleSteps; k++) {
      const t = (k + 0.5) / needleSteps;
      const { x, y, tangent } = samplePoint(t);
      const side = k % 2 === 0 ? 1 : -1;
      const spread = 0.62 + ((k * 17) % 10) * 0.04;
      const angle = tangent + side * spread;
      const len = 6.5 + ((k * 7) % 5) * 1.1;

      needles.push({
        id: needleId,
        x1: x,
        y1: y,
        x2: x + Math.cos(angle) * len,
        y2: y + Math.sin(angle) * len,
        stroke: PINE_TONES[needleId % PINE_TONES.length],
        width: needleId % 4 === 3 ? 1 : 1.35,
      });
      needleId += 1;
    }

    // Vintage C9 bulbs distributed cleanly along each swag
    const bulbsInSwag = Math.max(4, Math.round(swagWidth / 70));
    for (let j = 0; j < bulbsInSwag; j++) {
      const t = (j + 0.5) / bulbsInSwag;
      const { x, y, tangent } = samplePoint(t);
      const angleDeg = Math.max(
        -18,
        Math.min(18, ((tangent * 180) / Math.PI) * 0.45)
      );

      const tone = BULB_PALETTE[bulbId % BULB_PALETTE.length];
      bulbs.push({
        id: bulbId,
        x,
        y,
        angle: angleDeg,
        color: tone.color,
        filament: tone.filament,
        glowId: tone.glowId,
        duration: 3.1 + (bulbId % 5) * 0.65,
        delay: -((bulbId * 0.71) % 3.6),
      });
      bulbId += 1;
    }

    // Draggable hanging baubles & stars on the outer swags (clear of the center pill)
    const isOuterSwag = i === 0 || i === swagCount - 1;
    if (isOuterSwag) {
      const dropPoints: Array<{
        t: number;
        length: number;
        kind: HangingOrnament["kind"];
        radius: number;
      }> =
        viewportWidth >= 1024
          ? [
              {
                t: i === 0 ? 0.34 : 0.66,
                length: 38,
                kind: i === 0 ? "bauble-ruby" : "bauble-gold",
                radius: 8,
              },
              {
                t: i === 0 ? 0.68 : 0.32,
                length: 26,
                kind: "star",
                radius: 6.8,
              },
            ]
          : viewportWidth >= 640
            ? [
                {
                  t: i === 0 ? 0.34 : 0.66,
                  length: 30,
                  kind: i === 0 ? "bauble-ruby" : "bauble-gold",
                  radius: 7.2,
                },
              ]
            : [
                {
                  t: i === 0 ? 0.2 : 0.8,
                  length: 26,
                  kind: i === 0 ? "bauble-ruby" : "bauble-gold",
                  radius: 6.6,
                },
              ];

      for (const drop of dropPoints) {
        const { x, y } = samplePoint(drop.t);
        ornaments.push({
          id: ornamentId,
          x,
          y,
          stringLength: drop.length,
          kind: drop.kind,
          radius: drop.radius,
          phase: ornamentId * 1.7 + 0.4,
        });
        ornamentId += 1;
      }
    }
  }

  return {
    wirePath: segments.join(" "),
    bulbs,
    needles,
    pins,
    ornaments,
  };
}

function createBokehSprite(): HTMLCanvasElement {
  const size = 36;
  const sprite = document.createElement("canvas");
  sprite.width = size;
  sprite.height = size;
  const ctx = sprite.getContext("2d");
  if (ctx) {
    const half = size / 2;
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, "rgba(255, 253, 250, 0.98)");
    grad.addColorStop(0.42, "rgba(240, 244, 255, 0.62)");
    grad.addColorStop(1, "rgba(240, 244, 255, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  return sprite;
}

function createCrystalSprite(): HTMLCanvasElement {
  const size = 40;
  const sprite = document.createElement("canvas");
  sprite.width = size;
  sprite.height = size;
  const ctx = sprite.getContext("2d");
  if (ctx) {
    const half = size / 2;
    ctx.translate(half, half);
    ctx.strokeStyle = "rgba(246, 248, 255, 0.92)";
    ctx.lineCap = "round";
    ctx.lineWidth = 1.6;

    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((Math.PI / 3) * i);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -14);
      ctx.moveTo(0, -7);
      ctx.lineTo(-3.4, -10.2);
      ctx.moveTo(0, -7);
      ctx.lineTo(3.4, -10.2);
      ctx.moveTo(0, -10.5);
      ctx.lineTo(-2.2, -12.6);
      ctx.moveTo(0, -10.5);
      ctx.lineTo(2.2, -12.6);
      ctx.stroke();
      ctx.restore();
    }

    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 10);
    grad.addColorStop(0, "rgba(255, 255, 255, 0.85)");
    grad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  return sprite;
}

function createFlake(width: number, height: number, randomY: boolean): Flake {
  const depth = Math.pow(Math.random(), 1.45);
  const isCrystal = depth > 0.45 && Math.random() < 0.34;
  const radius = isCrystal ? 4.5 + depth * 4.8 : 1.5 + depth * 4;
  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -radius * 2,
    depth,
    radius,
    speedY: (isCrystal ? 0.28 : 0.34) + depth * 0.88,
    swayAmp: 0.18 + Math.random() * 0.44,
    swaySpeed: 0.005 + Math.random() * 0.009,
    phase: Math.random() * Math.PI * 2,
    opacity: isCrystal ? 0.36 + depth * 0.44 : 0.22 + depth * 0.54,
    kind: isCrystal ? "crystal" : "bokeh",
    rotation: Math.random() * Math.PI * 2,
    rotationSpeed: (Math.random() - 0.5) * 0.016,
  };
}

export function FestiveOverlay() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const ornamentBodiesRef = useRef<Map<number, OrnamentPhysicsBody>>(new Map());
  const ornamentStringRefs = useRef<Map<number, SVGPathElement>>(new Map());
  const ornamentBodyRefs = useRef<Map<number, SVGGElement>>(new Map());
  const prefersReducedMotion = useReducedMotion();
  const viewportWidth = useSyncExternalStore(
    subscribeViewportWidth,
    getViewportWidthSnapshot,
    getViewportWidthServerSnapshot
  );

  const { wirePath, bulbs, needles, pins, ornaments } = useMemo(
    () => buildGarland(viewportWidth),
    [viewportWidth]
  );

  // Sync physics bodies whenever ornament anchors change (mount / resize) and run 2D pendulum simulation
  useEffect(() => {
    const bodies = ornamentBodiesRef.current;
    const activeIds = new Set<number>();

    for (const o of ornaments) {
      activeIds.add(o.id);
      const restLength = o.stringLength + o.radius;
      const existing = bodies.get(o.id);
      if (existing) {
        const prevRest = existing.restLength;
        existing.anchorX = o.x;
        existing.anchorY = o.y;
        existing.restLength = restLength;
        existing.radius = o.radius;
        existing.phase = o.phase;
        if (!existing.dragging && prevRest > 0 && prevRest !== restLength) {
          const ratio = restLength / prevRest;
          existing.px *= ratio;
          existing.py *= ratio;
        }
      } else {
        bodies.set(o.id, {
          id: o.id,
          anchorX: o.x,
          anchorY: o.y,
          restLength,
          radius: o.radius,
          phase: o.phase,
          px: 0,
          py: restLength,
          vx: 0,
          vy: 0,
          rot: 0,
          dragging: false,
          pointerId: null,
          targetX: 0,
          targetY: restLength,
          dragMoved: 0,
        });
      }
    }

    for (const id of Array.from(bodies.keys())) {
      if (!activeIds.has(id)) {
        bodies.delete(id);
      }
    }

    const applyDom = (body: OrnamentPhysicsBody) => {
      const bodyEl = ornamentBodyRefs.current.get(body.id);
      const stringEl = ornamentStringRefs.current.get(body.id);
      if (!bodyEl || !stringEl) return;

      bodyEl.setAttribute(
        "transform",
        `translate(${body.px.toFixed(2)}, ${body.py.toFixed(2)}) rotate(${body.rot.toFixed(2)})`
      );

      // Attach string directly to the ornament's top crown as it rotates
      const rad = (body.rot * Math.PI) / 180;
      const attachX = body.px + body.radius * Math.sin(rad);
      const attachY = body.py - body.radius * Math.cos(rad);
      const stringSpan = Math.hypot(attachX, attachY);
      const slackLength = Math.max(0, body.restLength - body.radius);

      if (stringSpan < slackLength - 1.5) {
        const slack =
          Math.sqrt(Math.max(0, slackLength * slackLength - stringSpan * stringSpan)) *
          0.42;
        const midX = attachX * 0.5;
        const midY = attachY * 0.5 + slack;
        stringEl.setAttribute(
          "d",
          `M 0 0 Q ${midX.toFixed(2)} ${midY.toFixed(2)} ${attachX.toFixed(2)} ${attachY.toFixed(2)}`
        );
      } else {
        stringEl.setAttribute(
          "d",
          `M 0 0 L ${attachX.toFixed(2)} ${attachY.toFixed(2)}`
        );
      }
    };

    const getRelativePointer = (e: PointerEvent, body: OrnamentPhysicsBody) => {
      const svg = svgRef.current;
      if (svg) {
        const rect = svg.getBoundingClientRect();
        const scaleX = rect.width > 0 ? viewportWidth / rect.width : 1;
        const scaleY = rect.height > 0 ? SVG_HEIGHT / rect.height : 1;
        return {
          relX: (e.clientX - rect.left) * scaleX - body.anchorX,
          relY: (e.clientY - rect.top) * scaleY - body.anchorY,
        };
      }
      return {
        relX: e.clientX - body.anchorX,
        relY: e.clientY - body.anchorY,
      };
    };

    const onPointerMove = (e: PointerEvent) => {
      for (const body of bodies.values()) {
        if (!body.dragging || body.pointerId !== e.pointerId) continue;
        const { relX, relY } = getRelativePointer(e, body);
        const dist = Math.hypot(relX, relY);

        let tx = relX;
        let ty = relY;
        if (dist > body.restLength && dist > 0.001) {
          // Soft elastic resistance past rest length so the string feels taut and attached
          const clamped =
            body.restLength +
            MAX_STRETCH * (1 - Math.exp(-(dist - body.restLength) / 42));
          tx = (relX / dist) * clamped;
          ty = (relY / dist) * clamped;
        }

        body.dragMoved += Math.hypot(tx - body.targetX, ty - body.targetY);
        body.targetX = tx;
        body.targetY = ty;
      }
    };

    const releasePointer = (e: PointerEvent) => {
      for (const body of bodies.values()) {
        if (!body.dragging || body.pointerId !== e.pointerId) continue;
        body.dragging = false;
        body.pointerId = null;

        // A quick tap/click without much drag gives a playful swing impulse
        if (body.dragMoved < 4) {
          body.vx += (Math.random() < 0.5 ? -1 : 1) * 4.2;
        }
      }
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", releasePointer);
    window.addEventListener("pointercancel", releasePointer);

    let animId = 0;
    let lastTime = performance.now();

    const stepPhysics = (now: number) => {
      const dt = Math.min(Math.max((now - lastTime) / 16.667, 0.1), 2.2);
      lastTime = now;
      const stepDt = dt / PHYSICS_SUBSTEPS;

      for (const body of bodies.values()) {
        if (body.dragging) {
          const prevX = body.px;
          const prevY = body.py;
          const follow = Math.min(0.48 * dt, 0.85);
          body.px += (body.targetX - body.px) * follow;
          body.py += (body.targetY - body.py) * follow;

          const instVx = (body.px - prevX) / Math.max(dt, 0.25);
          const instVy = (body.py - prevY) / Math.max(dt, 0.25);
          body.vx = Math.max(-24, Math.min(24, body.vx * 0.5 + instVx * 0.5));
          body.vy = Math.max(-24, Math.min(24, body.vy * 0.5 + instVy * 0.5));
        } else {
          const damping = prefersReducedMotion ? 0.94 : 0.991;
          // Scale gravity with restLength so every bauble and star swings with identical gravity feel
          const effectiveGravity =
            GRAVITY * (body.restLength / REFERENCE_REST_LENGTH);
          for (let s = 0; s < PHYSICS_SUBSTEPS; s++) {
            body.vy += effectiveGravity * stepDt;
            if (!prefersReducedMotion) {
              body.vx += Math.sin(now * 0.0013) * 0.004 * stepDt;
            }

            body.px += body.vx * stepDt;
            body.py += body.vy * stepDt;

            const dampFactor = Math.pow(damping, stepDt);
            body.vx *= dampFactor;
            body.vy *= dampFactor;

            const dist = Math.hypot(body.px, body.py);
            if (dist > body.restLength && dist > 0.001) {
              const nx = body.px / dist;
              const ny = body.py / dist;
              const stretch = dist - body.restLength;
              const radialVel = body.vx * nx + body.vy * ny;

              if (stretch > 1.5) {
                // Smooth elastic snap-back from an over-stretched drag
                const pull = Math.min(stretch * 0.3, 10) * stepDt;
                body.vx -= nx * pull;
                body.vy -= ny * pull;

                if (dist > body.restLength + MAX_STRETCH) {
                  body.px = nx * (body.restLength + MAX_STRETCH);
                  body.py = ny * (body.restLength + MAX_STRETCH);
                }
                if (radialVel > 0) {
                  body.vx -= radialVel * nx * 0.85;
                  body.vy -= radialVel * ny * 0.85;
                } else {
                  body.vx -= radialVel * nx * 0.08 * stepDt;
                  body.vy -= radialVel * ny * 0.08 * stepDt;
                }
              } else {
                // Crisp pendulum arc constraint at rest length
                body.px = nx * body.restLength;
                body.py = ny * body.restLength;
                if (radialVel > 0) {
                  body.vx -= radialVel * nx;
                  body.vy -= radialVel * ny;
                }
              }
            }
          }
        }

        // Align ornament naturally with string angle + subtle rotational lag
        const dist = Math.hypot(body.px, body.py);
        const targetRot =
          dist > 4
            ? (Math.atan2(-body.px, body.py) * 180) / Math.PI
            : 0;
        body.rot +=
          shortestAngleDelta(body.rot, targetRot) * Math.min(0.24 * dt, 0.75);

        applyDom(body);
      }

      animId = window.requestAnimationFrame(stepPhysics);
    };

    for (const body of bodies.values()) {
      applyDom(body);
    }

    animId = window.requestAnimationFrame(stepPhysics);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", releasePointer);
      window.removeEventListener("pointercancel", releasePointer);
    };
  }, [ornaments, prefersReducedMotion, viewportWidth]);

  const handleOrnamentPointerDown = (
    id: number,
    e: React.PointerEvent<SVGGElement>
  ) => {
    const body = ornamentBodiesRef.current.get(id);
    if (!body) return;
    e.preventDefault();
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors on unsupported devices
    }

    const svg = svgRef.current;
    let relX = e.clientX - body.anchorX;
    let relY = e.clientY - body.anchorY;
    if (svg) {
      const rect = svg.getBoundingClientRect();
      const scaleX = rect.width > 0 ? viewportWidth / rect.width : 1;
      const scaleY = rect.height > 0 ? SVG_HEIGHT / rect.height : 1;
      relX = (e.clientX - rect.left) * scaleX - body.anchorX;
      relY = (e.clientY - rect.top) * scaleY - body.anchorY;
    }
    const dist = Math.hypot(relX, relY);

    body.dragging = true;
    body.pointerId = e.pointerId;
    body.dragMoved = 0;

    if (dist > body.restLength && dist > 0.001) {
      const clamped =
        body.restLength +
        MAX_STRETCH * (1 - Math.exp(-(dist - body.restLength) / 42));
      body.targetX = (relX / dist) * clamped;
      body.targetY = (relY / dist) * clamped;
    } else {
      body.targetX = relX;
      body.targetY = relY;
    }
  };

  // Snowfall canvas effect
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let pointerWind = 0;
    let smoothWind = 0;
    let lastTime = performance.now();
    let elapsedFrames = 0;

    const bokehSprite = createBokehSprite();
    const crystalSprite = createCrystalSprite();

    const targetFlakeCount = (w: number) =>
      Math.min(Math.max(Math.floor(w / 14), 52), 125);

    const flakes: Flake[] = Array.from(
      { length: targetFlakeCount(width) },
      () => createFlake(width, height, true)
    );

    const drawFrame = () => {
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        ctx.globalAlpha = f.opacity;
        const size = f.radius * 2;
        if (f.kind === "crystal") {
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.rotate(f.rotation);
          ctx.drawImage(crystalSprite, -f.radius, -f.radius, size, size);
          ctx.restore();
        } else {
          ctx.drawImage(
            bokehSprite,
            f.x - f.radius,
            f.y - f.radius,
            size,
            size
          );
        }
      }
      ctx.globalAlpha = 1;
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const prevWidth = width;
      const prevHeight = height;
      width = window.innerWidth;
      height = window.innerHeight;

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (prevWidth > 0 && prevHeight > 0) {
        const scaleX = width / prevWidth;
        const scaleY = height / prevHeight;
        for (const f of flakes) {
          f.x *= scaleX;
          f.y *= scaleY;
        }
      }

      const desired = targetFlakeCount(width);
      while (flakes.length < desired) {
        flakes.push(createFlake(width, height, true));
      }
      if (flakes.length > desired) {
        flakes.length = desired;
      }

      if (prefersReducedMotion) {
        drawFrame();
      }
    };

    resize();

    if (prefersReducedMotion) {
      drawFrame();
      window.addEventListener("resize", resize);
      window.addEventListener("orientationchange", resize);
      return () => {
        window.removeEventListener("resize", resize);
        window.removeEventListener("orientationchange", resize);
      };
    }

    const onMouseMove = (e: MouseEvent) => {
      pointerWind = (e.clientX / Math.max(width, 1) - 0.5) * 0.55;
    };

    const onVisibilityChange = () => {
      if (!document.hidden) {
        lastTime = performance.now();
      }
    };

    const render = (now: number) => {
      const dt = Math.min(Math.max((now - lastTime) / 16.667, 0.1), 2.5);
      lastTime = now;
      elapsedFrames += dt;

      const ambientBreeze =
        Math.sin(elapsedFrames * 0.0022) * 0.18 +
        Math.sin(elapsedFrames * 0.0051) * 0.08;
      smoothWind +=
        (pointerWind + ambientBreeze - smoothWind) * Math.min(0.02 * dt, 0.2);

      for (const f of flakes) {
        f.y += f.speedY * dt;
        f.x +=
          (Math.sin(elapsedFrames * f.swaySpeed + f.phase) * f.swayAmp +
            smoothWind * (0.4 + f.depth * 0.9)) *
          dt;
        if (f.kind === "crystal") {
          f.rotation += f.rotationSpeed * dt;
        }

        if (f.y > height + f.radius * 2) {
          f.y = -f.radius * 2;
          f.x = Math.random() * width;
        }
        if (f.x > width + f.radius * 2) f.x = -f.radius * 2;
        if (f.x < -f.radius * 2) f.x = width + f.radius * 2;
      }

      drawFrame();
      animId = window.requestAnimationFrame(render);
    };

    animId = window.requestAnimationFrame(render);
    window.addEventListener("resize", resize);
    window.addEventListener("orientationchange", resize);
    window.addEventListener("mousemove", onMouseMove, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("orientationchange", resize);
      window.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [prefersReducedMotion]);

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.65, ease: "easeOut" }}
        className="pointer-events-none fixed inset-0 z-10 overflow-hidden"
      >
        {/* Cozy winter ambient glow: warm candlelight top */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            backgroundImage: [
              "radial-gradient(ellipse 68% 36% at 50% -6%, rgba(255, 210, 132, 0.15), transparent 68%)",
              "radial-gradient(ellipse 42% 24% at 14% 0%, rgba(242, 118, 112, 0.085), transparent 66%)",
              "radial-gradient(ellipse 42% 24% at 86% 0%, rgba(114, 220, 169, 0.08), transparent 66%)",
            ].join(", "),
          }}
        />

        {/* Quiet twinkling winter sky starlight glints */}
        {SKY_SPARKLES.map((star) => (
          <svg
            key={star.id}
            aria-hidden="true"
            viewBox="0 0 16 16"
            width={star.size}
            height={star.size}
            className={
              prefersReducedMotion
                ? "absolute opacity-40"
                : "festive-sparkle absolute"
            }
            style={{
              left: star.left,
              top: star.top,
              ...(prefersReducedMotion
                ? undefined
                : {
                    animationDuration: `${star.duration}s`,
                    animationDelay: `${star.delay}s`,
                  }),
            }}
          >
            <path
              d="M8 0.8 L9.3 6.7 L15.2 8 L9.3 9.3 L8 15.2 L6.7 9.3 L0.8 8 L6.7 6.7 Z"
              fill="#fff1cf"
            />
          </svg>
        ))}

        {/* Mixed Soft Bokeh & Crystalline Canvas Snowfall */}
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="absolute inset-0 h-full w-full"
        />
      </motion.div>

      {/* Evergreen Garland, Holly Pins, Physics-Driven Draggable Ornaments & Vintage C9 Lights anchored to top of page */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.65, ease: "easeOut" }}
        className="pointer-events-none absolute inset-x-0 top-0 z-30 overflow-x-clip"
        style={{ height: SVG_HEIGHT }}
      >
        <svg
          ref={svgRef}
          aria-hidden="true"
          width={viewportWidth}
          height={SVG_HEIGHT}
          viewBox={`0 0 ${viewportWidth} ${SVG_HEIGHT}`}
          preserveAspectRatio="xMidYMin meet"
          style={{ height: SVG_HEIGHT }}
          className="pointer-events-none block w-full overflow-visible"
        >
        <defs>
          <radialGradient id="festive-glow-gold">
            <stop offset="0%" stopColor="#ffe194" stopOpacity="0.76" />
            <stop offset="38%" stopColor="#ffc864" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#ffc864" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="festive-glow-ruby">
            <stop offset="0%" stopColor="#ff8b84" stopOpacity="0.72" />
            <stop offset="38%" stopColor="#e85a5a" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#e85a5a" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="festive-glow-pine">
            <stop offset="0%" stopColor="#8ef0c2" stopOpacity="0.68" />
            <stop offset="38%" stopColor="#4cc490" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#4cc490" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="festive-glow-ivory">
            <stop offset="0%" stopColor="#fff6dc" stopOpacity="0.76" />
            <stop offset="38%" stopColor="#ffe4ad" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#ffe4ad" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="festive-glow-amber">
            <stop offset="0%" stopColor="#ffcb7a" stopOpacity="0.72" />
            <stop offset="38%" stopColor="#f59e3d" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#f59e3d" stopOpacity="0" />
          </radialGradient>

          <radialGradient id="bauble-ruby-grad" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#ffaba4" />
            <stop offset="45%" stopColor="#c93b45" />
            <stop offset="100%" stopColor="#651624" />
          </radialGradient>
          <radialGradient id="bauble-gold-grad" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#fff3ca" />
            <stop offset="48%" stopColor="#dca345" />
            <stop offset="100%" stopColor="#7a4c15" />
          </radialGradient>
          <linearGradient id="ornament-star-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fff4cf" />
            <stop offset="55%" stopColor="#f0bd63" />
            <stop offset="100%" stopColor="#b57925" />
          </linearGradient>
        </defs>

        {/* Frosted evergreen pine needles hugging the draped cord */}
        <g aria-hidden="true" strokeLinecap="round">
          {needles.map((n) => (
            <line
              key={n.id}
              x1={n.x1.toFixed(1)}
              y1={n.y1.toFixed(1)}
              x2={n.x2.toFixed(1)}
              y2={n.y2.toFixed(1)}
              stroke={n.stroke}
              strokeWidth={n.width}
            />
          ))}
        </g>

        {/* Braided dark evergreen cord */}
        <path
          aria-hidden="true"
          d={wirePath}
          fill="none"
          stroke="rgba(16, 28, 22, 0.82)"
          strokeWidth="2.4"
        />
        <path
          aria-hidden="true"
          d={wirePath}
          fill="none"
          stroke="rgba(116, 164, 138, 0.42)"
          strokeWidth="1.15"
        />

        {/* Holly berry & evergreen leaf pins at swag peaks */}
        {pins.map((pin) => {
          const scale = pin.compact ? 0.78 : 1;
          return (
            <g
              key={pin.id}
              aria-hidden="true"
              transform={`translate(${pin.x.toFixed(1)}, ${pin.y.toFixed(1)}) scale(${scale})`}
            >
              <path
                d="M 0 1 C -5 -3, -10 -2, -12 3 C -8 5, -4 5, 0 2 Z"
                fill="#244d38"
                stroke="rgba(130, 186, 154, 0.35)"
                strokeWidth="0.6"
              />
              <path
                d="M 0 1 C 5 -3, 10 -2, 12 3 C 8 5, 4 5, 0 2 Z"
                fill="#1d3f2d"
                stroke="rgba(130, 186, 154, 0.35)"
                strokeWidth="0.6"
              />
              <circle cx="-2.1" cy="2.3" r="1.8" fill="#d9454c" />
              <circle cx="2.1" cy="2.3" r="1.8" fill="#c83842" />
              <circle cx="0" cy="0.3" r="1.9" fill="#eb575e" />
              <circle
                cx="-0.5"
                cy="-0.3"
                r="0.55"
                fill="rgba(255,255,255,0.65)"
              />
            </g>
          );
        })}

        {/* Vintage C9 teardrop fairy bulbs */}
        {bulbs.map((bulb) => (
          <g
            key={bulb.id}
            aria-hidden="true"
            transform={`translate(${bulb.x.toFixed(1)}, ${bulb.y.toFixed(1)}) rotate(${bulb.angle.toFixed(1)})`}
          >
            <rect
              x="-2"
              y="-1"
              width="4"
              height="3.8"
              rx="0.9"
              fill="#1d2d24"
            />
            <rect
              x="-1.5"
              y="2.4"
              width="3"
              height="1.2"
              rx="0.4"
              fill="#b59254"
              opacity="0.72"
            />
            <circle
              cx="0"
              cy="7.6"
              r="21"
              fill={`url(#${bulb.glowId})`}
              className={
                prefersReducedMotion ? undefined : "festive-glow-twinkle"
              }
              style={
                prefersReducedMotion
                  ? { opacity: 0.74 }
                  : {
                      animationDuration: `${bulb.duration}s`,
                      animationDelay: `${bulb.delay}s`,
                    }
              }
            />
            <path
              d="M -2.2 3.6 C -3.4 5.4, -3.1 8.8, 0 11.6 C 3.1 8.8, 3.4 5.4, 2.2 3.6 Z"
              fill={bulb.color}
              className={
                prefersReducedMotion ? undefined : "festive-bulb-twinkle"
              }
              style={
                prefersReducedMotion
                  ? { opacity: 0.94 }
                  : {
                      animationDuration: `${bulb.duration}s`,
                      animationDelay: `${bulb.delay}s`,
                    }
              }
            />
            <ellipse
              cx="-0.3"
              cy="6.6"
              rx="0.95"
              ry="1.9"
              fill={bulb.filament}
              opacity="0.9"
            />
          </g>
        ))}

        {/* Draggable physics baubles & stars attached by flexible gold threads */}
        {ornaments.map((ornament) => {
          const restY = ornament.stringLength + ornament.radius;
          return (
            <g
              key={ornament.id}
              transform={`translate(${ornament.x.toFixed(1)}, ${ornament.y.toFixed(1)})`}
            >
              {/* Flexible gold thread (straight when taut, curved when slack) */}
              <path
                ref={(el) => {
                  if (el) {
                    ornamentStringRefs.current.set(ornament.id, el);
                  } else {
                    ornamentStringRefs.current.delete(ornament.id);
                  }
                }}
                d={`M 0 0 L 0 ${ornament.stringLength}`}
                fill="none"
                stroke="rgba(255, 226, 168, 0.42)"
                strokeWidth="1"
                strokeLinecap="round"
              />

              {/* Interactive ornament body */}
              <g
                ref={(el) => {
                  if (el) {
                    ornamentBodyRefs.current.set(ornament.id, el);
                  } else {
                    ornamentBodyRefs.current.delete(ornament.id);
                  }
                }}
                transform={`translate(0, ${restY})`}
                onPointerDown={(e) => handleOrnamentPointerDown(ornament.id, e)}
                style={{ touchAction: "none" }}
                className="pointer-events-auto cursor-grab select-none active:cursor-grabbing"
              >
                {/* Generous invisible hit area for effortless grabbing */}
                <circle
                  cx="0"
                  cy="0"
                  r={ornament.radius + 14}
                  fill="transparent"
                />

                {ornament.kind === "star" ? (
                  <>
                    <circle
                      cx="0"
                      cy="0"
                      r={ornament.radius * 2.1}
                      fill="url(#festive-glow-gold)"
                      opacity="0.45"
                    />
                    <path
                      d={`M 0 ${-ornament.radius} L ${(ornament.radius * 0.28).toFixed(1)} ${(-ornament.radius * 0.28).toFixed(1)} L ${ornament.radius} 0 L ${(ornament.radius * 0.28).toFixed(1)} ${(ornament.radius * 0.28).toFixed(1)} L 0 ${ornament.radius} L ${(-ornament.radius * 0.28).toFixed(1)} ${(ornament.radius * 0.28).toFixed(1)} L ${-ornament.radius} 0 L ${(-ornament.radius * 0.28).toFixed(1)} ${(-ornament.radius * 0.28).toFixed(1)} Z`}
                      fill="url(#ornament-star-grad)"
                    />
                  </>
                ) : (
                  <>
                    {/* Tiny brass bauble crown */}
                    <rect
                      x="-2.3"
                      y={-ornament.radius - 2.3}
                      width="4.6"
                      height="2.7"
                      rx="0.8"
                      fill="#d6ad5c"
                    />
                    {/* Soft colored halo */}
                    <circle
                      cx="0"
                      cy="0"
                      r={ornament.radius * 2.2}
                      fill={
                        ornament.kind === "bauble-ruby"
                          ? "url(#festive-glow-ruby)"
                          : "url(#festive-glow-gold)"
                      }
                      opacity="0.38"
                    />
                    {/* Glass bauble sphere */}
                    <circle
                      cx="0"
                      cy="0"
                      r={ornament.radius}
                      fill={
                        ornament.kind === "bauble-ruby"
                          ? "url(#bauble-ruby-grad)"
                          : "url(#bauble-gold-grad)"
                      }
                    />
                    {/* Specular glass reflection */}
                    <ellipse
                      cx={-ornament.radius * 0.32}
                      cy={-ornament.radius * 0.32}
                      rx={ornament.radius * 0.22}
                      ry={ornament.radius * 0.14}
                      transform={`rotate(-28 ${(-ornament.radius * 0.32).toFixed(1)} ${(-ornament.radius * 0.32).toFixed(1)})`}
                      fill="rgba(255, 255, 255, 0.75)"
                    />
                  </>
                )}
              </g>
            </g>
          );
        })}
      </svg>
      </motion.div>
    </>
  );
}
