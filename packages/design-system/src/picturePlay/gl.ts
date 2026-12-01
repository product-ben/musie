/**
 * WebGL 2 helpers for the picture effects — a typed port of the experiment
 * „Mit dem Bild spielen“ (`apps/web/public/experiments/
 * digital-image-entertainment/261126-1028/gl.js`), which Ben chose effects
 * from on 2026-11-27. The shaders and the numbers are the experiment's,
 * unchanged; only the shape is TypeScript.
 *
 * In the design system since 2026-12-01 (moved from `apps/web/src/
 * picturePlay/`), so Storybook can play them: `PicturePlay.tsx` is the
 * component; these files are its engine and are not exported.
 */

/** A rectangle over the whole canvas. vUv: (0, 0) top left, (1, 1) bottom right. */
export const QUAD_VS = `#version 300 es
layout(location = 0) in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

/** The visible crop of the picture: uSrc = x, y, width, height in image coordinates 0…1. */
export const PICTURE_GLSL = `
uniform sampler2D uImg;
uniform vec4 uSrc;
vec3 picture(vec2 uv) {
  uv = clamp(uv, 0.0, 1.0);
  return texture(uImg, uSrc.xy + uv * uSrc.zw).rgb;
}`;

export interface Program {
  readonly program: WebGLProgram;
  /** A uniform's location, cached. */
  u(name: string): WebGLUniformLocation | null;
}

export interface Target {
  readonly tex: WebGLTexture;
  readonly fbo: WebGLFramebuffer;
  readonly w: number;
  readonly h: number;
}

/**
 * Where on the picture the canvas looks — COVER: the picture fills the box
 * and is cropped at its centre, as the card under it is (`object-fit:
 * cover`). sx…sh in image pixels; cssW × cssH the box in CSS pixels.
 */
export interface Geometry {
  cssW: number;
  cssH: number;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export function coverGeometry(image: HTMLImageElement, cssW: number, cssH: number): Geometry {
  const w = Math.max(1, Math.round(cssW));
  const h = Math.max(1, Math.round(cssH));
  const s = Math.max(w / image.naturalWidth, h / image.naturalHeight);
  const sw = w / s;
  const sh = h / s;
  return { cssW: w, cssH: h, sx: (image.naturalWidth - sw) / 2, sy: (image.naturalHeight - sh) / 2, sw, sh };
}

/** Device pixels per CSS pixel, capped at 2 as in the experiment. */
export function dpr(): number {
  return Math.min(typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1, 2);
}

export function glContext(canvas: HTMLCanvasElement): WebGL2RenderingContext | null {
  return canvas.getContext('webgl2', { antialias: false, alpha: false, premultipliedAlpha: false });
}

export function glProgram(gl: WebGL2RenderingContext, fs: string, vs = QUAD_VS): Program {
  const shader = (type: number, src: string) => {
    const s = gl.createShader(type);
    if (s === null) throw new Error('picturePlay: no shader');
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    return s;
  };
  const program = gl.createProgram();
  if (program === null) throw new Error('picturePlay: no program');
  gl.attachShader(program, shader(gl.VERTEX_SHADER, vs));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'link');
  const cache = new Map<string, WebGLUniformLocation | null>();
  return {
    program,
    u(name) {
      if (!cache.has(name)) cache.set(name, gl.getUniformLocation(program, name));
      return cache.get(name) ?? null;
    },
  };
}

/** The rectangle as its own vertex array, so other drawings can sit beside it. */
export function glQuad(gl: WebGL2RenderingContext): { draw(): void } {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  return {
    draw() {
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindVertexArray(null);
    },
  };
}

export function glTexture(gl: WebGL2RenderingContext, filter: number = gl.LINEAR): WebGLTexture {
  const t = gl.createTexture();
  if (t === null) throw new Error('picturePlay: no texture');
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

/** Binds a texture to a unit and sets the sampler uniform. */
export function glBind(gl: WebGL2RenderingContext, prog: Program, name: string, unit: number, tex: WebGLTexture): void {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.uniform1i(prog.u(name), unit);
}

export function glImage(gl: WebGL2RenderingContext, tex: WebGLTexture, image: HTMLImageElement): void {
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
}

/** A two-channel field from the CPU (RG16F), two values per cell. */
export function glFieldRG(gl: WebGL2RenderingContext, tex: WebGLTexture, w: number, h: number, data: Float32Array): void {
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, w, h, 0, gl.RG, gl.FLOAT, data);
}

export function glUpdateRG(gl: WebGL2RenderingContext, tex: WebGLTexture, w: number, h: number, data: Float32Array): void {
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RG, gl.FLOAT, data);
}

/** Can this browser render into half floats? */
export function glCanFloat(gl: WebGL2RenderingContext): boolean {
  return gl.getExtension('EXT_color_buffer_float') !== null;
}

/** A render target. RGBA8 everywhere; RGBA16F only where glCanFloat allows. */
export function glTarget(gl: WebGL2RenderingContext, w: number, h: number, float = false): Target {
  const tex = glTexture(gl);
  if (float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const fbo = gl.createFramebuffer();
  if (fbo === null) throw new Error('picturePlay: no framebuffer');
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { tex, fbo, w, h };
}

/** Sizes the canvas for a geometry (device pixels) and sets the crop uniform. */
export function glFit(
  gl: WebGL2RenderingContext,
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  g: Geometry,
  prog: Program,
): void {
  const ratio = dpr();
  canvas.width = Math.round(g.cssW * ratio);
  canvas.height = Math.round(g.cssH * ratio);
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.useProgram(prog.program);
  gl.uniform4f(
    prog.u('uSrc'),
    g.sx / image.naturalWidth,
    g.sy / image.naturalHeight,
    g.sw / image.naturalWidth,
    g.sh / image.naturalHeight,
  );
}

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/** What every effect is: fed a picture and a size, fingers, and frames. */
export interface Effect {
  /** (Re)starts on this picture at this size — also how Wasser and Morphen reset. */
  setImage(image: HTMLImageElement, g: Geometry): void;
  /** Its own reset, where it has one (Verrühren, Marmorieren). */
  reset?(): void;
  down(id: number, x: number, y: number): void;
  move(id: number, x: number, y: number): void;
  up(id: number): void;
  /** One animation frame; dt in seconds, capped at 0.05. */
  frame(dt: number): void;
}

export type EffectFactory = (gl: WebGL2RenderingContext, canvas: HTMLCanvasElement) => Effect;
