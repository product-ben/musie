/**
 * PicturePlay — Layer 2
 *
 * The picture, played with: one canvas over a card's picture running one of
 * four effects under a finger — Wasser, Morphen, Verrühren, Marmorieren — and
 * the pen in the card's corner that chooses among them.
 *
 * ── WHERE IT CAME FROM ─────────────────────────────────────────────────────
 * Ben chose the four from the experiment „Mit dem Bild spielen“ (2026-11-26 /
 * 27) for the focus sheet (2026-11-30), where they were built in the app
 * (`apps/web/src/picturePlay/`). Moved here on 2026-12-01 so Storybook plays
 * them („apply all the changes on storybook level“). The effects' shaders
 * and numbers are the experiment's, unchanged (`picturePlay/*.ts`).
 *
 * ── TWO PARTS, FOR THE SHEET'S TWO SLOTS ───────────────────────────────────
 *   PicturePlay      the canvas. Goes in `SheetMedia.layer`, over
 *                    `SheetPicture`: the card's FULL height, so an opening
 *                    instruction masks it instead of resizing it (a resize
 *                    starts an effect over).
 *   PicturePlayMenu  the pen in the bottom corner, the reset above it, and
 *                    the menu that covers the picture while it is open. Goes
 *                    in `SheetMedia.overlay`: the card as VISIBLE, so the pen
 *                    rides up with the card's edge, in the overlay's dark
 *                    palette. It mirrors the Sheet's X, which is why it reads
 *                    the Sheet's own `--musy-sheet-head-inset`.
 *
 * ── THE CONSUMER OWNS THE STATE ────────────────────────────────────────────
 * Which effect, whether the menu is open, whether the picture has been
 * touched, and the reset signal — the split Carousel, Sheet and Music Player
 * make. HOW an effect is chosen for a person (the app draws one per browser
 * tab and remembers a choice for the rest of it) is a product decision, and
 * stays with the product.
 *
 * ── A NEW CANVAS PER MOUNT ─────────────────────────────────────────────────
 * Made here rather than rendered by React. A WebGL context, once lost, is the
 * one `getContext` hands back for that canvas — so a canvas whose context was
 * released on cleanup can never draw again. React's StrictMode runs every
 * effect twice in development, which is how that was found (2026-11-30: the
 * second mount compiled nothing). Key the component by effect, too: a new
 * effect is a new canvas.
 *
 * WHERE WEBGL 2 IS MISSING the canvas reports `onUnsupported` and draws
 * nothing; the picture underneath stays — „Gar nicht“ by another road — and
 * the consumer leaves the menu out.
 *
 * The picture is loaded `crossOrigin="anonymous"` so WebGL may read it: from
 * the page's own origin, or from a host that answers
 * `access-control-allow-origin` (the app's artwork bucket does, checked
 * 2026-11-30).
 */
import * as React from 'react';
import { Check, Pencil, RotateCcw } from 'lucide-react';
import { IconButton } from './IconButton';
import { RadioGroupText } from './RadioGroupText';
import { coverGeometry, glContext } from './picturePlay/gl';
import type { Effect, EffectFactory, Geometry } from './picturePlay/gl';
import { createMarble } from './picturePlay/marble';
import { createMorph } from './picturePlay/morph';
import { createStir } from './picturePlay/stir';
import { createWater } from './picturePlay/water';

/** The four effects a picture can run. */
export type PictureEffect = 'water' | 'morph' | 'stir' | 'marble';
/** What the menu offers: the four, and „Gar nicht“. */
export type PictureEffectChoice = PictureEffect | 'none';

/** In menu order; „Gar nicht“ is the last row (Ben, 2026-11-30). */
export const PICTURE_EFFECTS: readonly PictureEffectChoice[] = ['water', 'morph', 'stir', 'marble', 'none'];

/**
 * How long after the finger lifts each effect has healed by itself, so the
 * reset can go again — read off each effect's own constants, not tuned.
 * Wasser: DAMP 0.986 per 1/60 s leaves ~3 % after 4 s. Morphen: RELAX_FREE
 * 1.2 s leaves ~4 % after 4 s. Verrühren: RETURN_TAU 6 s, all but back after
 * 3·TAU. Marmorieren never springs back: `null`.
 */
export const PICTURE_EFFECT_SETTLE_MS: Readonly<Record<PictureEffect, number | null>> = {
  water: 4000,
  morph: 4000,
  stir: 18000,
  marble: null,
};

export function isPictureEffect(value: unknown): value is PictureEffect {
  return value === 'water' || value === 'morph' || value === 'stir' || value === 'marble';
}

export function isPictureEffectChoice(value: unknown): value is PictureEffectChoice {
  return value === 'none' || isPictureEffect(value);
}

const FACTORIES: Record<PictureEffect, EffectFactory> = {
  water: createWater,
  morph: createMorph,
  stir: createStir,
  marble: createMarble,
};

export interface PicturePlayProps {
  effect: PictureEffect;
  /** The same picture `SheetPicture` shows under it; cropped the same way (cover). */
  src: string;
  /** The canvas's accessible name — what it is and that it can be touched. Rule 7: passed. */
  label: string;
  /** Incremented to reset the picture. */
  resetSignal: number;
  /** A finger came down on the picture. */
  onTouch?: () => void;
  /**
   * The picture has healed by itself since the last finger lifted — never
   * for Marmorieren, which keeps what was done to it.
   */
  onSettle?: () => void;
  /** No WebGL 2, or the picture could not be read. Nothing is drawn. */
  onUnsupported?: () => void;
}

export function PicturePlay({ effect, src, label, resetSignal, onTouch, onSettle, onUnsupported }: PicturePlayProps) {
  const boxRef = React.useRef<HTMLDivElement>(null);
  const engine = React.useRef<{ fx: Effect; refit: () => void } | null>(null);
  const callbacks = React.useRef({ onTouch, onSettle, onUnsupported });
  callbacks.current = { onTouch, onSettle, onUnsupported };

  React.useEffect(() => {
    const box = boxRef.current;
    if (box === null) return undefined;
    const canvas = document.createElement('canvas');
    canvas.className = 'musy-picture-play__canvas';
    const gl = glContext(canvas);
    if (gl === null) {
      callbacks.current.onUnsupported?.();
      return undefined;
    }
    let fx: Effect;
    try {
      fx = FACTORIES[effect](gl, canvas);
    } catch (error) {
      console.error('[musy] picture effect:', error);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      callbacks.current.onUnsupported?.();
      return undefined;
    }
    box.append(canvas);

    let disposed = false;
    let image: HTMLImageElement | null = null;
    let size = '';
    let frame = 0;
    let settle: number | undefined;
    let last = performance.now();
    const settleMs = PICTURE_EFFECT_SETTLE_MS[effect];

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
      window.clearTimeout(settle);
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
      if (settleMs === null) return;
      window.clearTimeout(settle);
      settle = window.setTimeout(() => callbacks.current.onSettle?.(), settleMs);
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(settle);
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

  return <div ref={boxRef} className="musy-picture-play" role="img" aria-label={label} />;
}

export interface PicturePlayMenuProps {
  /** The menu covers the picture. The pen turns into a check. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: PictureEffectChoice;
  /** A row was chosen. The menu closes itself on any row, the current one included. */
  onValueChange: (value: PictureEffectChoice) => void;
  /** Rule 7: every word passed. One label per choice, „Gar nicht“ included. */
  effectLabels: Readonly<Record<PictureEffectChoice, string>>;
  /** The menu's question. */
  legend: string;
  /** The pen's name, menu shut. */
  chooseLabel: string;
  /** The check's name, menu open. */
  chooseCloseLabel: string;
  resetLabel: string;
  /**
   * The picture has been touched and has not healed yet: the reset shows
   * above the pen. Hidden anyway while the menu is open or on „Gar nicht“.
   */
  resettable: boolean;
  onReset: () => void;
}

export function PicturePlayMenu({
  open, onOpenChange, value, onValueChange, effectLabels, legend,
  chooseLabel, chooseCloseLabel, resetLabel, resettable, onReset,
}: PicturePlayMenuProps) {
  const menuId = React.useId();
  const options = PICTURE_EFFECTS.map((id) => ({ value: id, label: effectLabels[id] }));

  return (
    <>
      {/* „The context (label & radio group) menu replaces the image.“ The
          effect keeps running under it. Never empty: five rows, always, so
          the group's empty state cannot show. */}
      {open && (
        <div id={menuId} className="musy-picture-menu">
          <RadioGroupText
            name={`${menuId}-effect`}
            legend={legend}
            options={options}
            value={value}
            onValueChange={(next) => {
              if (isPictureEffectChoice(next) && next !== value) onValueChange(next);
            }}
            onOptionActivate={() => onOpenChange(false)}
          />
        </div>
      )}
      {/* Bottom right, mirroring the X: the reset above the pen; the pen
          always there, a check while its menu is open. */}
      <div className="musy-picture-menu__corner">
        {resettable && !open && value !== 'none' && (
          <IconButton glyph={RotateCcw} label={resetLabel} tooltip={false} onClick={onReset} />
        )}
        <IconButton
          glyph={open ? Check : Pencil}
          label={open ? chooseCloseLabel : chooseLabel}
          tooltip={false}
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          onClick={() => onOpenChange(!open)}
        />
      </div>
    </>
  );
}
