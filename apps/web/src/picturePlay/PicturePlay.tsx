/**
 * The picture, played with — one canvas over the card, running one effect.
 *
 * It fills its parent (the card's layer, as tall as the card is with the
 * instruction closed, so the instruction opening never resizes it — a
 * resize starts the effect over). The picture is cropped like the card
 * under it (cover), so the canvas and the card show the same crop.
 *
 * A NEW CANVAS PER MOUNT, made here rather than rendered by React. A WebGL
 * context, once lost, is the one `getContext` hands back for that canvas —
 * so a canvas whose context was released on cleanup can never draw again.
 * React's StrictMode runs every effect twice in development, which is how
 * that was found (2026-11-30: the second mount compiled nothing). So the
 * effect owns its canvas from creation to removal.
 *
 * WHERE WEBGL 2 IS MISSING the canvas reports `onUnsupported` and draws
 * nothing; the card underneath stays, which is „Gar nicht“ by another road.
 *
 * Card pictures come from Supabase Storage's public `artworks` bucket, which
 * answers `access-control-allow-origin: *` (checked 2026-11-30), or from the
 * app's own origin; the image is loaded `crossOrigin="anonymous"` so WebGL
 * may read it.
 */
import * as React from 'react';
import { coverGeometry, glContext } from './gl';
import type { Effect, EffectFactory, Geometry } from './gl';
import type { PlayableEffectId } from './effects';
import { createMarble } from './marble';
import { createMorph } from './morph';
import { createStir } from './stir';
import { createWater } from './water';

const FACTORIES: Record<PlayableEffectId, EffectFactory> = {
  water: createWater,
  morph: createMorph,
  stir: createStir,
  marble: createMarble,
};

export interface PicturePlayProps {
  effect: PlayableEffectId;
  src: string;
  /** The picture's accessible name — what it is and that it can be touched. */
  label: string;
  /** Incremented to reset the picture. */
  resetSignal: number;
  onTouch?: () => void;
  onRelease?: () => void;
  onUnsupported?: () => void;
}

export function PicturePlay({ effect, src, label, resetSignal, onTouch, onRelease, onUnsupported }: PicturePlayProps) {
  const boxRef = React.useRef<HTMLDivElement>(null);
  const engine = React.useRef<{ fx: Effect; refit: () => void } | null>(null);
  const callbacks = React.useRef({ onTouch, onRelease, onUnsupported });
  callbacks.current = { onTouch, onRelease, onUnsupported };

  React.useEffect(() => {
    const box = boxRef.current;
    if (box === null) return undefined;
    const canvas = document.createElement('canvas');
    canvas.className = 'musie-picture-play__canvas';
    const gl = glContext(canvas);
    if (gl === null) {
      callbacks.current.onUnsupported?.();
      return undefined;
    }
    let fx: Effect;
    try {
      fx = FACTORIES[effect](gl, canvas);
    } catch (error) {
      console.error('[musie] picture effect:', error);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      callbacks.current.onUnsupported?.();
      return undefined;
    }
    box.append(canvas);

    let disposed = false;
    let image: HTMLImageElement | null = null;
    let size = '';
    let frame = 0;
    let last = performance.now();

    const geometry = (picture: HTMLImageElement): Geometry => {
      const rect = box.getBoundingClientRect();
      return coverGeometry(picture, rect.width, rect.height);
    };
    const refit = () => {
      if (image !== null) fx.setImage(image, geometry(image));
    };
    engine.current = { fx, refit };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      fx.frame(dt);
      frame = requestAnimationFrame(loop);
    };

    const picture = new Image();
    picture.crossOrigin = 'anonymous';
    picture.onload = () => {
      if (disposed) return;
      image = picture;
      refit();
      last = performance.now();
      frame = requestAnimationFrame(loop);
    };
    picture.onerror = () => {
      if (!disposed) callbacks.current.onUnsupported?.();
    };
    picture.src = src;

    /* A new size starts the effect over on that size (as in the experiment). */
    const observer = new ResizeObserver(() => {
      const rect = box.getBoundingClientRect();
      const key = `${Math.round(rect.width)}x${Math.round(rect.height)}`;
      if (key === size) return;
      size = key;
      refit();
    });
    observer.observe(box);

    /* ── THE FINGERS ── captured, so a drag that leaves the card still ends
       on it; every coalesced sample, so a fast stroke stays a line. */
    const at = (event: { clientX: number; clientY: number }) => {
      const rect = canvas.getBoundingClientRect();
      return [event.clientX - rect.left, event.clientY - rect.top] as const;
    };
    const down = (event: PointerEvent) => {
      event.preventDefault();
      canvas.setPointerCapture(event.pointerId);
      const [x, y] = at(event);
      fx.down(event.pointerId, x, y);
      callbacks.current.onTouch?.();
    };
    const move = (event: PointerEvent) => {
      if (!canvas.hasPointerCapture(event.pointerId)) return;
      const list = typeof event.getCoalescedEvents === 'function' ? event.getCoalescedEvents() : [];
      for (const sample of list.length > 0 ? list : [event]) {
        const [x, y] = at(sample);
        fx.move(event.pointerId, x, y);
      }
    };
    const up = (event: PointerEvent) => {
      fx.up(event.pointerId);
      callbacks.current.onRelease?.();
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      engine.current = null;
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.remove();
    };
  }, [effect, src]);

  /* Reset: the effect's own where it has one, else start over on the picture. */
  const firstReset = React.useRef(resetSignal);
  React.useEffect(() => {
    if (resetSignal === firstReset.current) return;
    const current = engine.current;
    if (current === null) return;
    if (current.fx.reset !== undefined) current.fx.reset();
    else current.refit();
  }, [resetSignal]);

  return <div ref={boxRef} className="musie-picture-play" role="img" aria-label={label} />;
}
