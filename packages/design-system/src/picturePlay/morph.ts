/**
 * Morphen — the picture gives like a soft material and finds its own shape
 * again. A displacement field on the CPU, pinned at the frame. Ported from
 * the experiment's morph.html, numbers unchanged.
 */
import {
  PICTURE_GLSL, clamp, glBind, glFieldRG, glFit, glImage, glProgram, glQuad, glTexture, glUpdateRG,
} from './gl';
import type { EffectFactory, Geometry } from './gl';

const CELL = 8;
const RADIUS = 0.22;      // the finger's reach, share of the shorter side
const RELAX_FREE = 1.2;   // time constant in seconds, let go
const RELAX_HELD = 8;     // the same while a finger is down
const STRETCH_LIGHT = 0.12;

const FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
${PICTURE_GLSL}
uniform sampler2D uField;
uniform vec2 uTexel;
uniform float uStretch;
void main() {
  float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
  float pin = smoothstep(0.0, 0.06, edge);
  vec2 d = texture(uField, vUv).rg * pin;
  vec3 c = picture(vUv - d);
  float dl = texture(uField, vUv - vec2(uTexel.x, 0.0)).r;
  float dr = texture(uField, vUv + vec2(uTexel.x, 0.0)).r;
  float du = texture(uField, vUv - vec2(0.0, uTexel.y)).g;
  float dd = texture(uField, vUv + vec2(0.0, uTexel.y)).g;
  float stretch = ((dr - dl) / (2.0 * uTexel.x) + (dd - du) / (2.0 * uTexel.y)) * pin;
  outColor = vec4(c * (1.0 + clamp(stretch, -1.0, 1.0) * uStretch), 1.0);
}`;

export const createMorph: EffectFactory = (gl, canvas) => {
  const prog = glProgram(gl, FS);
  const quad = glQuad(gl);
  const imgTex = glTexture(gl);
  const fieldTex = glTexture(gl);

  let g: Geometry | null = null;
  let fw = 0;
  let fh = 0;
  let disp = new Float32Array(0);
  let scratch = new Float32Array(0);
  const fingers = new Map<number, { x: number; y: number }>();

  function sample(u: number, v: number): [number, number] {
    const fx = clamp(u * fw - 0.5, 0, fw - 1);
    const fy = clamp(v * fh - 0.5, 0, fh - 1);
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const x1 = Math.min(fw - 1, x0 + 1);
    const y1 = Math.min(fh - 1, y0 + 1);
    const tx = fx - x0;
    const ty = fy - y0;
    const out: [number, number] = [0, 0];
    for (let k = 0; k < 2; k++) {
      const a = scratch[(y0 * fw + x0) * 2 + k];
      const b = scratch[(y0 * fw + x1) * 2 + k];
      const c = scratch[(y1 * fw + x0) * 2 + k];
      const d = scratch[(y1 * fw + x1) * 2 + k];
      out[k] = (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
    }
    return out;
  }

  /* Forward deformation: after the push, the point under the finger shows
     what lay where the finger was. D'(x) = δ·w(x) + D(x − δ·w(x)). */
  function push(geo: Geometry, x0: number, y0: number, x1: number, y1: number) {
    const du = (x1 - x0) / geo.cssW;
    const dv = (y1 - y0) / geo.cssH;
    if (du === 0 && dv === 0) return;
    const rad = RADIUS * Math.min(geo.cssW, geo.cssH);
    const sig2 = 2 * (rad / 2) ** 2;
    scratch.set(disp);
    const cx0 = Math.max(0, Math.floor(((x1 - rad) / geo.cssW) * fw));
    const cx1 = Math.min(fw - 1, Math.ceil(((x1 + rad) / geo.cssW) * fw));
    const cy0 = Math.max(0, Math.floor(((y1 - rad) / geo.cssH) * fh));
    const cy1 = Math.min(fh - 1, Math.ceil(((y1 + rad) / geo.cssH) * fh));
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const u = (cx + 0.5) / fw;
        const v = (cy + 0.5) / fh;
        const d2 = (u * geo.cssW - x1) ** 2 + (v * geo.cssH - y1) ** 2;
        if (d2 > rad * rad) continue;
        const w = Math.exp(-d2 / sig2);
        const [ox, oy] = sample(u - du * w, v - dv * w);
        const i = (cy * fw + cx) * 2;
        disp[i] = du * w + ox;
        disp[i + 1] = dv * w + oy;
      }
    }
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
      gl.uniform2f(prog.u('uTexel'), 1 / fw, 1 / fh);
      gl.uniform1f(prog.u('uStretch'), STRETCH_LIGHT);
      fingers.clear();
    },
    down(id, x, y) {
      fingers.set(id, { x, y });
    },
    move(id, x, y) {
      const f = fingers.get(id);
      if (f === undefined || g === null) return;
      push(g, f.x, f.y, x, y);
      f.x = x;
      f.y = y;
    },
    up(id) {
      fingers.delete(id);
    },
    frame(dt) {
      if (g === null) return;
      const k = Math.exp(-dt / (fingers.size > 0 ? RELAX_HELD : RELAX_FREE));
      for (let i = 0; i < disp.length; i++) disp[i] *= k;
      gl.useProgram(prog.program);
      glUpdateRG(gl, fieldTex, fw, fh, disp);
      glBind(gl, prog, 'uImg', 0, imgTex);
      glBind(gl, prog, 'uField', 1, fieldTex);
      quad.draw();
    },
  };
};
