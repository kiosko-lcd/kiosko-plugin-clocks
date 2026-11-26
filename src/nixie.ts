/**
 * Nixie tubes, drawn: the glass, the anode mesh, the ten cathodes stacked
 * inside (the unlit ones show faintly, as in a real tube) and the lit one
 * glowing orange. No font and no photo: every digit is a bent wire, a path
 * of lines and arcs in the style of the IN-14 tube.
 *
 * Painting glows is the expensive part (blurred shadows), so each tube size
 * is painted once into sprites (the empty tube, and each digit's glow) and
 * every frame after that is a handful of `drawImage`.
 */
import type { Canvas, CanvasApi, Graphics } from '@kiosko/sdk';
import { mixHex, rgba } from './common.ts';


/** The wire of digit `d` as a path in the rectangle (x, y, w, h). */
export function digitPath(g: Graphics, d: number, x: number, y: number, w: number, h: number): void {
  const X = (u: number) => x + u * w;
  const Y = (v: number) => y + v * h;
  const arc = (cu: number, cv: number, r: number, a0: number, a1: number) => g.ellipse(X(cu), Y(cv), r * w, r * h, 0, a0, a1, false);
  const ring = (cu: number, cv: number, ru: number, rv: number) => {
    g.moveTo(X(cu) + ru * w, Y(cv));
    g.ellipse(X(cu), Y(cv), ru * w, rv * h, 0, 0, Math.PI * 2);
  };
  switch (d) {
    case 0:
      ring(0.5, 0.5, 0.44, 0.48);
      break;
    case 1:
      g.moveTo(X(0.28), Y(0.2));
      g.lineTo(X(0.56), Y(0.02));
      g.lineTo(X(0.56), Y(0.98));
      break;
    case 2:
      g.moveTo(X(0.5 + 0.34 * Math.cos(Math.PI * 1.06)), Y(0.31 + 0.29 * Math.sin(Math.PI * 1.06)));
      g.ellipse(X(0.5), Y(0.31), 0.34 * w, 0.29 * h, 0, Math.PI * 1.06, Math.PI * 2 + 0.55, false);
      g.lineTo(X(0.08), Y(0.98));
      g.lineTo(X(0.94), Y(0.98));
      break;
    case 3:
      g.moveTo(X(0.12), Y(0.02));
      g.lineTo(X(0.88), Y(0.02));
      g.lineTo(X(0.44), Y(0.4));
      arc(0.5, 0.69, 0.36, -1.75, Math.PI * 0.86);
      break;
    case 4:
      g.moveTo(X(0.72), Y(0.98));
      g.lineTo(X(0.72), Y(0.02));
      g.lineTo(X(0.05), Y(0.69));
      g.lineTo(X(0.95), Y(0.69));
      break;
    case 5:
      g.moveTo(X(0.86), Y(0.02));
      g.lineTo(X(0.22), Y(0.02));
      g.lineTo(X(0.16), Y(0.45));
      arc(0.5, 0.68, 0.37, -2.6, Math.PI * 0.86);
      break;
    case 6:
      ring(0.5, 0.68, 0.38, 0.3);
      g.moveTo(X(0.8), Y(0.05));
      g.quadraticCurveTo(X(0.18), Y(0.14), X(0.12), Y(0.66));
      break;
    case 7:
      g.moveTo(X(0.06), Y(0.02));
      g.lineTo(X(0.94), Y(0.02));
      g.lineTo(X(0.36), Y(0.98));
      break;
    case 8:
      ring(0.5, 0.245, 0.31, 0.225);
      ring(0.5, 0.7, 0.38, 0.28);
      break;
    case 9:
      ring(0.5, 0.32, 0.38, 0.3);
      g.moveTo(X(0.88), Y(0.34));
      g.quadraticCurveTo(X(0.82), Y(0.86), X(0.2), Y(0.95));
      break;
  }
}

/** Where the digits sit in a tube of `w` × `h`. */
export const digitBox = (w: number, h: number) => ({ x: w * 0.25, y: h * 0.17, w: w * 0.5, h: h * 0.56 });

/** The glass outline of a tube (`w` × `h`, base included at the bottom). */
function glassPath(g: Graphics, w: number, h: number): void {
  const x0 = w * 0.06;
  const x1 = w * 0.94;
  const top = h * 0.015;
  const bottom = h * 0.88;
  const rTop = (x1 - x0) * 0.42;
  const rb = w * 0.08;
  g.beginPath();
  g.moveTo(x0, top + rTop);
  g.ellipse(w / 2, top + rTop, (x1 - x0) / 2, rTop, 0, Math.PI, Math.PI * 2);
  g.lineTo(x1, bottom - rb);
  g.quadraticCurveTo(x1, bottom, x1 - rb, bottom);
  g.lineTo(x0 + rb, bottom);
  g.quadraticCurveTo(x0, bottom, x0, bottom - rb);
  g.closePath();
}

export interface Glow {
  /** Outer haze, the wire and its white-hot core. */
  haze: string;
  wire: string;
  core: string;
}

/** Neon's own orange, or the theme's accent. */
export function glowOf(color: string | null): Glow {
  if (!color) return { haze: '#ff5a0a', wire: '#ff8f33', core: '#ffe6bf' };
  return { haze: color, wire: mixHex(color, '#ffffff', 0.25), core: mixHex(color, '#ffffff', 0.8) };
}

/** The empty tube: glass, base, mesh and the unlit cathodes. */
export function paintTube(g: Graphics, w: number, h: number, glow: Glow): void {
  // Base: a dark socket with a rim of light.
  const by = h * 0.86;
  const base = g.createLinearGradient(0, by, 0, h);
  base.addColorStop(0, '#3a3633');
  base.addColorStop(0.35, '#1d1b1a');
  base.addColorStop(1, '#0a0909');
  g.fillStyle = base;
  g.beginPath();
  g.roundRect(w * 0.03, by, w * 0.94, h - by - 1, w * 0.06);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.12)';
  g.fillRect(w * 0.06, by + 1, w * 0.88, Math.max(1, h * 0.006));
  // The glass: darker in the middle, lighter at the edges where it curves away.
  glassPath(g, w, h);
  const body = g.createLinearGradient(0, 0, w, 0);
  body.addColorStop(0, 'rgba(70,58,50,0.95)');
  body.addColorStop(0.18, 'rgba(26,20,17,0.97)');
  body.addColorStop(0.5, 'rgba(14,11,10,0.98)');
  body.addColorStop(0.82, 'rgba(26,20,17,0.97)');
  body.addColorStop(1, 'rgba(70,58,50,0.95)');
  g.fillStyle = body;
  g.fill();
  // A warm haze behind the cathodes, as if lit from inside.
  const db = digitBox(w, h);
  const warm = g.createRadialGradient(w / 2, db.y + db.h / 2, 0, w / 2, db.y + db.h / 2, db.h * 0.9);
  warm.addColorStop(0, rgba(glow.haze, 0.1));
  warm.addColorStop(1, rgba(glow.haze, 0));
  g.fillStyle = warm;
  g.fill();
  g.save();
  glassPath(g, w, h);
  g.clip();
  // The anode: a fine diamond mesh in front of the digits.
  g.strokeStyle = 'rgba(170,150,130,0.10)';
  g.lineWidth = Math.max(0.5, w * 0.008);
  const step = Math.max(3, w * 0.085);
  g.beginPath();
  for (let k = -h; k < w + h; k += step) {
    g.moveTo(k, 0);
    g.lineTo(k + h * 0.6, h);
    g.moveTo(k, 0);
    g.lineTo(k - h * 0.6, h);
  }
  g.stroke();
  // The ten cathodes, stacked, unlit.
  g.strokeStyle = 'rgba(160,130,100,0.14)';
  g.lineWidth = Math.max(0.6, w * 0.016);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (let d = 0; d < 10; d++) {
    g.beginPath();
    digitPath(g, d, db.x, db.y, db.w, db.h);
    g.stroke();
  }
  // Light on the glass: a streak down the left, a gleam on the dome.
  const streak = g.createLinearGradient(w * 0.12, 0, w * 0.24, 0);
  streak.addColorStop(0, 'rgba(255,255,255,0)');
  streak.addColorStop(0.5, 'rgba(255,255,255,0.10)');
  streak.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = streak;
  g.fillRect(w * 0.12, h * 0.14, w * 0.12, h * 0.62);
  g.beginPath();
  g.ellipse(w * 0.36, h * 0.07, w * 0.16, h * 0.025, -0.35, 0, Math.PI * 2);
  g.fillStyle = 'rgba(255,255,255,0.10)';
  g.fill();
  g.restore();
  glassPath(g, w, h);
  g.strokeStyle = 'rgba(255,240,225,0.16)';
  g.lineWidth = Math.max(1, w * 0.012);
  g.stroke();
}

/** One digit glowing, on a transparent tube-sized canvas. */
export function paintDigit(g: Graphics, d: number, w: number, h: number, glow: Glow): void {
  const db = digitBox(w, h);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const pass = (lw: number, color: string, blur: number, blurColor: string) => {
    g.save();
    g.beginPath();
    digitPath(g, d, db.x, db.y, db.w, db.h);
    g.lineWidth = lw;
    g.strokeStyle = color;
    if (blur > 0) {
      g.shadowBlur = blur;
      g.shadowColor = blurColor;
    }
    g.stroke();
    g.restore();
  };
  pass(Math.max(2, w * 0.11), rgba(glow.haze, 0.22), w * 0.32, rgba(glow.haze, 0.95));
  pass(Math.max(1.4, w * 0.05), glow.wire, w * 0.1, rgba(glow.haze, 0.9));
  pass(Math.max(0.7, w * 0.018), glow.core, 0, '');
}

/** A neon bulb (the colon): a small glass capsule with a glowing dot. */
export function paintBulb(g: Graphics, w: number, h: number, glow: Glow, lit: boolean): void {
  const cx = w / 2;
  const cy = h / 2;
  g.beginPath();
  g.ellipse(cx, cy, w * 0.42, h * 0.46, 0, 0, Math.PI * 2);
  const body = g.createLinearGradient(0, 0, w, 0);
  body.addColorStop(0, 'rgba(80,66,56,0.9)');
  body.addColorStop(0.5, 'rgba(20,16,14,0.95)');
  body.addColorStop(1, 'rgba(80,66,56,0.9)');
  g.fillStyle = body;
  g.fill();
  g.strokeStyle = 'rgba(255,240,225,0.18)';
  g.lineWidth = Math.max(0.8, w * 0.05);
  g.stroke();
  if (!lit) return;
  g.save();
  g.beginPath();
  g.ellipse(cx, cy, w * 0.2, h * 0.24, 0, 0, Math.PI * 2);
  g.shadowBlur = w * 0.8;
  g.shadowColor = rgba(glow.haze, 1);
  const dot = g.createRadialGradient(cx, cy, 0, cx, cy, w * 0.24);
  dot.addColorStop(0, glow.core);
  dot.addColorStop(0.5, glow.wire);
  dot.addColorStop(1, rgba(glow.haze, 0.6));
  g.fillStyle = dot;
  g.fill();
  g.restore();
}

export interface Sprites {
  tube: Canvas;
  digits: Canvas[];
  bulb: Canvas;
}

const cache = new Map<string, Sprites>();

/** The sprites of a tube of `w` × `h` (whole pixels), painted once and kept. */
export function spritesFor(api: Pick<CanvasApi, 'createCanvas'>, w: number, h: number, glow: Glow): Sprites {
  const key = `${w}x${h}|${glow.haze}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const make = (cw: number, ch: number, paint: (g: Graphics) => void) => {
    const c = api.createCanvas(Math.max(1, cw), Math.max(1, ch));
    paint(c.getContext('2d') as unknown as Graphics);
    return c as unknown as Canvas;
  };
  const bw = Math.max(4, Math.round(w * 0.24));
  const bh = Math.max(5, Math.round(w * 0.34));
  const s: Sprites = {
    tube: make(w, h, (g) => paintTube(g, w, h, glow)),
    digits: Array.from({ length: 10 }, (_, d) => make(w, h, (g) => paintDigit(g, d, w, h, glow))),
    bulb: make(bw, bh, (g) => paintBulb(g, bw, bh, glow, true)),
  };
  // A handful of sizes at most: a panel's tiles, the editor's previews.
  if (cache.size > 24) cache.delete(cache.keys().next().value!);
  cache.set(key, s);
  return s;
}
