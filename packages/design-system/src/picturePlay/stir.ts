/**
 * Farbe verrühren — the picture is a liquid: a finger stirs, the colours
 * swirl and settle, and over time the picture flows back into its shape.
 * The flow is a small CPU simulation (Stam, „Stable Fluids“: advection,
 * pressure projection); on the GPU it carries the picture's colours (two
 * targets in turn; RGBA16F where the browser can, else RGBA8). Ported from
 * the experiment's stir.html, numbers unchanged — Ben, 2026-11-26: radius
 * 50 px, and the stirred picture eases all the way back to the original.
 */
import {
  PICTURE_GLSL, clamp, glBind, glCanFloat, glFieldRG, glFit, glImage, glProgram, glQuad, glTarget, glTexture,
  glUpdateRG,
} from './gl';
import type { EffectFactory, Geometry, Target } from './gl';

const CELL = 6;            // CSS px per cell of the flow
const FORCE = 55;          // how hard a finger pushes the liquid
const FORCE_R = 50;        // the stirring finger's radius in CSS px
const DAMP = 0.992;        // per step: the swirls settle in a few seconds
const PRESSURE_ITER = 20;  // pressure-projection passes
const RETURN_TAU = 6;      // seconds: how fast the stirring eases back (≈ all back after 3·TAU)

/* Render targets are upside down in GL (row 0 = bottom); fb() flips on read. */
const FB = 'vec2 fb(vec2 uv) { return vec2(uv.x, 1.0 - uv.y); }';
const FS_COPY_PICTURE = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 outColor;
${PICTURE_GLSL}
void main() { outColor = vec4(picture(vUv), 1.0); }`;
const FS_ADVECT = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 outColor;
${FB}
uniform sampler2D uDye; uniform sampler2D uOrig; uniform sampler2D uVel;
uniform vec2 uVelToUv; uniform float uDt; uniform float uReturn; uniform float uMinStep; uniform float uDither; uniform float uSeed;
void main() {
  vec2 v = texture(uVel, vUv).rg;
  vec2 back = clamp(vUv - v * uVelToUv * uDt, vec2(0.0), vec2(1.0));
  vec3 c = texture(uDye, fb(back)).rgb;
  vec3 diff = texture(uOrig, fb(vUv)).rgb - c;
  vec3 prop = diff * uReturn;
  vec3 least = sign(diff) * min(abs(diff), vec3(uMinStep));
  c += mix(least, prop, step(vec3(uMinStep), abs(prop)));
  float n = fract(sin(dot(gl_FragCoord.xy + uSeed, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  outColor = vec4(c + n * uDither, 1.0);
}`;
const FS_SHOW = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 outColor;
${FB}
uniform sampler2D uDye;
void main() { outColor = vec4(texture(uDye, fb(vUv)).rgb, 1.0); }`;

export const createStir: EffectFactory = (gl, canvas) => {
  const copyProg = glProgram(gl, FS_COPY_PICTURE);
  const advectProg = glProgram(gl, FS_ADVECT);
  const showProg = glProgram(gl, FS_SHOW);
  const quad = glQuad(gl);
  const imgTex = glTexture(gl);
  const velTex = glTexture(gl);

  let g: Geometry | null = null;
  let nx = 0;
  let ny = 0;
  let u = new Float32Array(0);
  let v = new Float32Array(0);
  let u0 = new Float32Array(0);
  let v0 = new Float32Array(0);
  let p = new Float32Array(0);
  let div = new Float32Array(0);
  let vel = new Float32Array(0);
  let orig: Target | null = null;
  let dyeA: Target | null = null;
  let dyeB: Target | null = null;
  const fingers = new Map<number, { x: number; y: number }>();

  /* ── the flow (CPU) ── */
  function sampleField(f: Float32Array, xIn: number, yIn: number) { // x, y in cells
    const x = clamp(xIn, 0, nx - 1.001);
    const y = clamp(yIn, 0, ny - 1.001);
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const tx = x - x0;
    const ty = y - y0;
    const i = y0 * nx + x0;
    return (f[i] * (1 - tx) + f[i + 1] * tx) * (1 - ty) + (f[i + nx] * (1 - tx) + f[i + nx + 1] * tx) * ty;
  }
  function walls() {
    for (let x = 0; x < nx; x++) { u[x] = v[x] = 0; u[(ny - 1) * nx + x] = v[(ny - 1) * nx + x] = 0; }
    for (let y = 0; y < ny; y++) { u[y * nx] = v[y * nx] = 0; u[y * nx + nx - 1] = v[y * nx + nx - 1] = 0; }
  }
  function stepFluid(dt: number) {
    u0.set(u); v0.set(v);
    for (let y = 1; y < ny - 1; y++) {
      for (let x = 1; x < nx - 1; x++) {
        const i = y * nx + x;
        const bx = x - (u0[i] * dt) / CELL;
        const by = y - (v0[i] * dt) / CELL;
        u[i] = sampleField(u0, bx, by) * DAMP;
        v[i] = sampleField(v0, bx, by) * DAMP;
      }
    }
    walls();
    for (let y = 1; y < ny - 1; y++) {
      for (let x = 1; x < nx - 1; x++) {
        const i = y * nx + x;
        div[i] = (u[i + 1] - u[i - 1] + v[i + nx] - v[i - nx]) * 0.5 * CELL;
        p[i] = 0;
      }
    }
    for (let k = 0; k < PRESSURE_ITER; k++) {
      for (let y = 1; y < ny - 1; y++) {
        for (let x = 1; x < nx - 1; x++) {
          const i = y * nx + x;
          p[i] = (p[i - 1] + p[i + 1] + p[i - nx] + p[i + nx] - div[i]) * 0.25;
        }
      }
    }
    for (let y = 1; y < ny - 1; y++) {
      for (let x = 1; x < nx - 1; x++) {
        const i = y * nx + x;
        u[i] -= (p[i + 1] - p[i - 1]) / (2 * CELL);
        v[i] -= (p[i + nx] - p[i - nx]) / (2 * CELL);
      }
    }
    walls();
  }
  function stir(x0: number, y0: number, x1: number, y1: number) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const R = FORCE_R;
    const sig2 = 2 * (R / 2) ** 2;
    const cx0 = Math.max(1, Math.floor((x1 - R) / CELL)); const cx1 = Math.min(nx - 2, Math.ceil((x1 + R) / CELL));
    const cy0 = Math.max(1, Math.floor((y1 - R) / CELL)); const cy1 = Math.min(ny - 2, Math.ceil((y1 + R) / CELL));
    for (let y = cy0; y <= cy1; y++) {
      for (let x = cx0; x <= cx1; x++) {
        const d2 = ((x + 0.5) * CELL - x1) ** 2 + ((y + 0.5) * CELL - y1) ** 2;
        const w = Math.exp(-d2 / sig2);
        u[y * nx + x] += dx * FORCE * w;
        v[y * nx + x] += dy * FORCE * w;
      }
    }
  }

  /* ── the colour (GPU) ── */
  function drawInto(target: Target | null, prog: typeof copyProg) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target === null ? null : target.fbo);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(prog.program);
  }
  function paintPicture() {
    for (const t of [orig, dyeA]) {
      if (t === null) continue;
      drawInto(t, copyProg);
      glBind(gl, copyProg, 'uImg', 0, imgTex);
      quad.draw();
    }
  }

  return {
    setImage(image, geo) {
      g = geo;
      glFit(gl, canvas, image, geo, copyProg);
      glImage(gl, imgTex, image);
      nx = Math.max(8, Math.round(geo.cssW / CELL));
      ny = Math.max(8, Math.round(geo.cssH / CELL));
      const n = nx * ny;
      u = new Float32Array(n); v = new Float32Array(n); u0 = new Float32Array(n);
      v0 = new Float32Array(n); p = new Float32Array(n); div = new Float32Array(n);
      vel = new Float32Array(n * 2);
      glFieldRG(gl, velTex, nx, ny, vel);
      for (const t of [orig, dyeA, dyeB]) if (t !== null) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); }
      const float = glCanFloat(gl);
      orig = glTarget(gl, canvas.width, canvas.height);
      dyeA = glTarget(gl, canvas.width, canvas.height, float);
      dyeB = glTarget(gl, canvas.width, canvas.height, float);
      paintPicture();
      gl.useProgram(advectProg.program);
      gl.uniform2f(advectProg.u('uVelToUv'), 1 / geo.cssW, 1 / geo.cssH);
      gl.uniform1f(advectProg.u('uDither'), float ? 0 : 1 / 255);
      gl.uniform1f(advectProg.u('uMinStep'), float ? 1 / 2048 : 0); // one 16-bit step near 1
      fingers.clear();
    },
    reset() {
      if (g === null) return;
      u.fill(0); v.fill(0);
      paintPicture();
    },
    down(id, x, y) {
      fingers.set(id, { x, y });
    },
    move(id, x, y) {
      const f = fingers.get(id);
      if (f === undefined || g === null) return;
      stir(f.x, f.y, x, y);
      f.x = x; f.y = y;
    },
    up(id) {
      fingers.delete(id);
    },
    frame(dt) {
      if (g === null || dyeA === null || dyeB === null || orig === null) return;
      stepFluid(1 / 60);
      for (let i = 0; i < nx * ny; i++) { vel[i * 2] = u[i]; vel[i * 2 + 1] = v[i]; }
      glUpdateRG(gl, velTex, nx, ny, vel);
      const ret = 1 - Math.exp(-dt / RETURN_TAU);
      drawInto(dyeB, advectProg);
      gl.uniform1f(advectProg.u('uDt'), dt);
      gl.uniform1f(advectProg.u('uReturn'), ret);
      gl.uniform1f(advectProg.u('uSeed'), Math.random() * 1000);
      glBind(gl, advectProg, 'uDye', 0, dyeA.tex);
      glBind(gl, advectProg, 'uOrig', 1, orig.tex);
      glBind(gl, advectProg, 'uVel', 2, velTex);
      quad.draw();
      [dyeA, dyeB] = [dyeB, dyeA];
      drawInto(null, showProg);
      glBind(gl, showProg, 'uDye', 0, dyeA.tex);
      quad.draw();
    },
  };
};
