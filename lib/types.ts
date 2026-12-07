
export interface Flake {
  x: number;
  y: number;
  radius: number;
  depth: number;
  speedY: number;
  swayAmp: number;
  swaySpeed: number;
  phase: number;
  opacity: number;
  kind: "bokeh" | "crystal";
  rotation: number;
  rotationSpeed: number;
}

export interface FairyBulb {
  id: number;
  x: number;
  y: number;
  angle: number;
  color: string;
  filament: string;
  glowId: string;
  duration: number;
  delay: number;
}

export interface GarlandNeedle {
  id: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  stroke: string;
  width: number;
}

export interface GarlandPin {
  id: number;
  x: number;
  y: number;
  compact: boolean;
}

export interface HangingOrnament {
  id: number;
  x: number;
  y: number;
  stringLength: number;
  kind: "bauble-ruby" | "bauble-gold" | "star";
  radius: number;
  phase: number;
}

export interface OrnamentPhysicsBody {
  id: number;
  anchorX: number;
  anchorY: number;
  restLength: number;
  radius: number;
  phase: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  rot: number;
  dragging: boolean;
  pointerId: number | null;
  targetX: number;
  targetY: number;
  dragMoved: number;
}