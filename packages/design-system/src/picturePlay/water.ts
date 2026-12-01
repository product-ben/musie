/**
 * Wasser — a touch throws ripples that bend the picture beneath and die away.
 * A height field on the CPU (two-buffer wave), uploaded as a texture each
 * frame. Ported from the experiment's water.html, numbers unchanged.
 */
import {
  PICTURE_GLSL, glBind, glFieldRG, glFit, glImage, glProgram, glQuad, glTexture, glUpdateRG,
} from './gl';
import type { EffectFactory, Geometry } from './gl';

const CELL = 4;        // CSS px per cell
const DAMP = 0.986;    // per step; after 1 s a wave is down to about 40 %
const HZ = 60;         // steps per second, whatever the frame rate
const TAP = 3.0;       // depth of a tap
const TAP_R = 4;       // in cells
const DRAG = 0.7;      // depth of a dragged finger's trail
const DRAG_R = 3;
const REFRACT_PX = 6;  // how far the surface shifts the picture beneath
const SLOPE = 0.45;    // how steep the waves look to the light

const FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
${PICTURE_GLSL}
uniform sampler2D uField;
uniform vec2 uTexel;
uniform vec2 uRefract;
uniform float uSlope;
void main() {
  float hl = texture(uField, vUv - vec2(uTexel.x, 0.0)).r;
  float hr = texture(uField, vUv + vec2(uTexel.x, 0.0)).r;
  float hu = texture(uField, vUv - vec2(0.0, uTexel.y)).r;
  float hd = texture(uField, vUv + vec2(0.0, uTexel.y)).r;
  vec2 g = vec2(hr - hl, hd - hu);
  vec3 c = picture(vUv + g * uRefract);
  vec3 n = normalize(vec3(-g * uSlope, 1.0));
  vec3 L = normalize(vec3(-0.5, -0.6, 1.0));
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  float diffuse = dot(n, L) - L.z;
  float spec = max(pow(max(dot(n, H), 0.0), 90.0) - pow(H.z, 90.0), 0.0);
  outColor = vec4(c + diffuse * 0.35 + spec * 0.5, 1.0);
}`;

export const createWater: EffectFactory = (gl, canvas) => {
  const prog = glProgram(gl, FS);
  const quad = glQuad(gl);
  const imgTex = glTexture(gl);
  const fieldTex = glTexture(gl);

  let fw = 0;
  let fh = 0;
  let cur = new Float32Array(0);
  let prev = new Float32Array(0);
  let upload = new Float32Array(0);
  let acc = 0;
  let ready = false;
  const fingers = new Map<number, { x: number; y: number }>();

  function step() {
    for (let y = 1; y < fh - 1; y++) {
      let i = y * fw + 1;
      for (let x = 1; x < fw - 1; x++, i++) {
        prev[i] = ((cur[i - 1] + cur[i + 1] + cur[i - fw] + cur[i + fw]) * 0.5 - prev[i]) * DAMP;
      }
    }
    const t = cur;
    cur = prev;
    prev = t;
  }

  function splash(cx: number, cy: number, r: number, amount: number) {
    const x0 = Math.max(1, Math.floor(cx - r));
    const x1 = Math.min(fw - 2, Math.ceil(cx + r));
    const y0 = Math.max(1, Math.floor(cy - r));
    const y1 = Math.min(fh - 2, Math.ceil(cy + r));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d < r) cur[y * fw + x] -= amount * 0.5 * (1 + Math.cos((Math.PI * d) / r));
      }
    }
  }

  return {
    setImage(image, g: Geometry) {
      glFit(gl, canvas, image, g, prog);
      glImage(gl, imgTex, image);
      fw = Math.max(8, Math.round(g.cssW / CELL));
      fh = Math.max(8, Math.round(g.cssH / CELL));
      cur = new Float32Array(fw * fh);
      prev = new Float32Array(fw * fh);
      upload = new Float32Array(fw * fh * 2);
      glFieldRG(gl, fieldTex, fw, fh, upload);
      gl.uniform2f(prog.u('uTexel'), 1 / fw, 1 / fh);
      gl.uniform2f(prog.u('uRefract'), REFRACT_PX / g.cssW, REFRACT_PX / g.cssH);
      gl.uniform1f(prog.u('uSlope'), SLOPE);
      fingers.clear();
      ready = true;
    },
    down(id, x, y) {
      fingers.set(id, { x, y });
      if (ready) splash(x / CELL, y / CELL, TAP_R, TAP);
    },
    move(id, x, y) {
      const f = fingers.get(id);
      if (f === undefined || !ready) return;
      const n = Math.floor(Math.hypot(x - f.x, y - f.y) / CELL / 1.5);
      if (n === 0) return; // only after some travel — tiny steps would add up
      for (let k = 1; k <= n; k++) {
        const t = k / n;
        splash((f.x + (x - f.x) * t) / CELL, (f.y + (y - f.y) * t) / CELL, DRAG_R, DRAG);
      }
      f.x = x;
      f.y = y;
    },
    up(id) {
      fingers.delete(id);
    },
    frame(dt) {
      if (!ready) return;
      acc += dt;
      while (acc >= 1 / HZ) { step(); acc -= 1 / HZ; }
      for (let i = 0; i < cur.length; i++) upload[i * 2] = cur[i];
      gl.useProgram(prog.program);
      glUpdateRG(gl, fieldTex, fw, fh, upload);
      glBind(gl, prog, 'uImg', 0, imgTex);
      glBind(gl, prog, 'uField', 1, fieldTex);
      quad.draw();
    },
  };
};
