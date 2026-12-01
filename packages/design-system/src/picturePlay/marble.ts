/**
 * Marmorieren, like Ebru — a stroke draws the colour bands into arcs, a
 * stroke back turns them into feathers; a tap drops colour from beneath
 * that pushes its surroundings outward in a ring. Nothing springs back.
 * A displacement field on the CPU with a marbling needle's long, sharp
 * reach, w = (λ / (d + λ))², and the drop formula x' = C + (x − C)·√(1 +
 * r²/|x − C|²) (Lu, Jaffer et al., „Mathematical Marbling“). Ported from the
 * experiment's marble.html, numbers unchanged.
 */
import {
  PICTURE_GLSL, clamp, glBind, glFieldRG, glFit, glImage, glProgram, glQuad, glTexture, glUpdateRG,
} from './gl';
import type { EffectFactory, Geometry } from './gl';

const CELL = 3;          // CSS px per cell — fine, so the lines stay sharp
const TINE = 9;          // λ: how sharply the needle pulls, in CSS px
const TINE_REACH = 10;   // reach in multiples of λ
const DROP = 0.06;       // a drop's radius, share of the shorter side (± 30 %)
const DROP_REACH = 7;    // how far a drop displaces, in multiples of its radius
const TAP_MOVE = 6;      // a finger that moves less than this is a tap

const FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 outColor;
${PICTURE_GLSL}
uniform sampler2D uField;
void main() {
  float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
  vec2 d = texture(uField, vUv).rg * smoothstep(0.0, 0.03, edge);
  outColor = vec4(picture(vUv - d), 1.0);
}`;

export const createMarble: EffectFactory = (gl, canvas) => {
  const prog = glProgram(gl, FS);
  const quad = glQuad(gl);
  const imgTex = glTexture(gl);
  const fieldTex = glTexture(gl);

  let g: Geometry | null = null;
  let fw = 0;
  let fh = 0;
  let disp = new Float32Array(0);
  let scratch = new Float32Array(0);
  let changed = true;
  const fingers = new Map<number, { x: number; y: number; x0: number; y0: number; moved: number }>();

  function sample(u: number, v: number): [number, number] { // displacement at (u, v), from the copy before this change
    const fx = clamp(u * fw - 0.5, 0, fw - 1.001);
    const fy = clamp(v * fh - 0.5, 0, fh - 1.001);
    const x0 = Math.floor(fx); const y0 = Math.floor(fy);
    const tx = fx - x0; const ty = fy - y0;
    const i = (y0 * fw + x0) * 2; const j = i + fw * 2;
    return [
      (scratch[i] * (1 - tx) + scratch[i + 2] * tx) * (1 - ty) + (scratch[j] * (1 - tx) + scratch[j + 2] * tx) * ty,
      (scratch[i + 1] * (1 - tx) + scratch[i + 3] * tx) * (1 - ty) + (scratch[j + 1] * (1 - tx) + scratch[j + 3] * tx) * ty,
    ];
  }
  function box(geo: Geometry, cx: number, cy: number, reach: number): [number, number, number, number] {
    return [
      Math.max(0, Math.floor(((cx - reach) / geo.cssW) * fw)), Math.min(fw - 1, Math.ceil(((cx + reach) / geo.cssW) * fw)),
      Math.max(0, Math.floor(((cy - reach) / geo.cssH) * fh)), Math.min(fh - 1, Math.ceil(((cy + reach) / geo.cssH) * fh)),
    ];
  }

  /* The needle: D'(x) = δ·w(x) + D(x − δ·w(x)), w = (λ / (d + λ))². */
  function tine(geo: Geometry, x0: number, y0: number, x1: number, y1: number) {
    const du = (x1 - x0) / geo.cssW; const dv = (y1 - y0) / geo.cssH;
    if (du === 0 && dv === 0) return;
    scratch.set(disp);
    const reach = TINE * TINE_REACH;
    const [a0, a1, b0, b1] = box(geo, x1, y1, reach);
    for (let cy = b0; cy <= b1; cy++) {
      for (let cx = a0; cx <= a1; cx++) {
        const u = (cx + 0.5) / fw; const v = (cy + 0.5) / fh;
        const d = Math.hypot(u * geo.cssW - x1, v * geo.cssH - y1);
        if (d > reach) continue;
        const w = (TINE / (d + TINE)) ** 2;
        const [ox, oy] = sample(u - du * w, v - dv * w);
        const i = (cy * fw + cx) * 2;
        disp[i] = du * w + ox;
        disp[i + 1] = dv * w + oy;
      }
    }
    changed = true;
  }

  /* The drop: everything around C moves outward; inside lies the colour that lay at C. */
  function drop(geo: Geometry, x: number, y: number) {
    const r = DROP * Math.min(geo.cssW, geo.cssH) * (0.7 + Math.random() * 0.6);
    scratch.set(disp);
    const [a0, a1, b0, b1] = box(geo, x, y, r * DROP_REACH);
    for (let cy = b0; cy <= b1; cy++) {
      for (let cx = a0; cx <= a1; cx++) {
        const px = ((cx + 0.5) / fw) * geo.cssW; const py = ((cy + 0.5) / fh) * geo.cssH;
        const ex = px - x; const ey = py - y;
        const d = Math.hypot(ex, ey);
        if (d > r * DROP_REACH) continue;
        let sx = x; let sy = y;
        if (d > r) { const k = Math.sqrt(1 - (r * r) / (d * d)); sx = x + ex * k; sy = y + ey * k; }
        const su = sx / geo.cssW; const sv = sy / geo.cssH;
        const [ox, oy] = sample(su, sv);
        const i = (cy * fw + cx) * 2;
        disp[i] = (cx + 0.5) / fw - (su - ox);
        disp[i + 1] = (cy + 0.5) / fh - (sv - oy);
      }
    }
    changed = true;
  }

  return {
    setImage(image, geo) {
      g = geo;
      glFit(gl, canvas, image, geo, prog);
      glImage(gl, imgTex, image);
      fw = Math.max(8, Math.round(geo.cssW / CELL));
      fh = Math.max(8, Math.round(geo.cssH / CELL));
      disp = new Float32Array(fw * fh * 2);
      scratch = new Float32Array(fw * fh * 2);
      glFieldRG(gl, fieldTex, fw, fh, disp);
      fingers.clear();
      changed = true;
    },
    reset() {
      disp.fill(0);
      changed = true;
    },
    down(id, x, y) {
      fingers.set(id, { x, y, x0: x, y0: y, moved: 0 });
    },
    move(id, x, y) {
      const f = fingers.get(id);
      if (f === undefined || g === null) return;
      f.moved = Math.max(f.moved, Math.hypot(x - f.x0, y - f.y0));
      if (f.moved < TAP_MOVE) return; // still a tap
      tine(g, f.x, f.y, x, y);
      f.x = x; f.y = y;
    },
    up(id) {
      const f = fingers.get(id);
      if (f !== undefined && g !== null && f.moved < TAP_MOVE) drop(g, f.x0, f.y0);
      fingers.delete(id);
    },
    frame() {
      if (g === null || !changed) return;
      gl.useProgram(prog.program);
      glUpdateRG(gl, fieldTex, fw, fh, disp);
      glBind(gl, prog, 'uImg', 0, imgTex);
      glBind(gl, prog, 'uField', 1, fieldTex);
      quad.draw();
      changed = false;
    },
  };
};
