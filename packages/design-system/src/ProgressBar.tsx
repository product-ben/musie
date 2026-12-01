/**
 * ProgressBar — Layer 2
 *
 * A thin bar that fills as something runs — the minimum time of an exercise,
 * in the focus sheet's head (Figma Layer 1 file, page 30; Ben, 2026-11-30).
 * Not a control: it cannot be dragged. Hover it with a mouse, or tap it, and
 * the value shows in words in a pill under the end of the fill.
 *
 * ── DRAWN EVERY FRAME, WITHOUT REACT ─────────────────────────────────────
 * `read()` is asked once per animation frame and the fill's width is written
 * straight to the element. A bar fed from `timeupdate` (four times a second)
 * stepped visibly — Ben: „sieht laggy aus“ — and a CSS transition between
 * the steps lags behind a pause. React only hears about the pill.
 *
 * The spoken value (`aria-valuenow`, `aria-valuetext`) is written from the
 * same loop, but only when it changes: once a percent, once a second.
 *
 * ── THE PILL IS THE SLIDER'S ─────────────────────────────────────────────
 * `.musy-value-pill`: the same box as the Slider's current value while it is
 * held (label-md, --sp-1 / --sp-2, fully round, --surface-sunken). Under the
 * end of the fill and kept inside the bar. A mouse shows it while over the
 * bar; a tap shows it for three seconds, and a second tap hides it.
 *
 * ── TWO TONES ────────────────────────────────────────────────────────────
 * `default`: --progress-fill on --progress-track (3:1 against the track and
 * the page, WCAG 1.4.11). `onMedia`: Figma's pair over a picture, and the
 * pill in the dark palette, as everything inside a picture is.
 */
import * as React from 'react';

export type ProgressBarTone = 'default' | 'onMedia';

export interface ProgressBarReading {
  /** 0–1. Clamped. */
  share: number;
  /** The value in words — spoken, and shown in the pill. */
  text: string;
}

export interface ProgressBarProps {
  /** Accessible name. Rule 7: passed, never defaulted. */
  label: string;
  /** Asked every animation frame while mounted. Keep it cheap. */
  read: () => ProgressBarReading;
  tone?: ProgressBarTone;
  className?: string;
}

const TAP_SHOWS_MS = 3000;

export function ProgressBar({ label, read, tone = 'default', className }: ProgressBarProps) {
  const [pill, setPill] = React.useState(false);
  const trackRef = React.useRef<HTMLDivElement>(null);
  const fillRef = React.useRef<HTMLDivElement>(null);
  const pillRef = React.useRef<HTMLSpanElement>(null);
  const timer = React.useRef<number | undefined>(undefined);
  const readRef = React.useRef(read);
  readRef.current = read;

  React.useEffect(() => {
    let frame = 0;
    let percent = -1;
    let said = '';
    const draw = () => {
      const { share: raw, text } = readRef.current();
      const share = Math.min(1, Math.max(0, Number.isFinite(raw) ? raw : 0));
      const track = trackRef.current;
      const fill = fillRef.current;
      if (fill !== null) fill.style.inlineSize = `${share * 100}%`;
      if (track !== null) {
        const now = Math.round(share * 100);
        if (now !== percent) {
          percent = now;
          track.setAttribute('aria-valuenow', String(now));
        }
        if (text !== said) {
          said = text;
          track.setAttribute('aria-valuetext', text);
        }
      }
      const tag = pillRef.current;
      if (tag !== null && track !== null) {
        if (tag.textContent !== text) tag.textContent = text;
        const width = track.clientWidth;
        const half = tag.offsetWidth / 2;
        const at = Math.min(Math.max(share * width, half), Math.max(half, width - half));
        tag.style.insetInlineStart = `${at}px`;
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  React.useEffect(() => () => window.clearTimeout(timer.current), []);

  /* The pill's figure from its first frame, before the loop places it. */
  React.useLayoutEffect(() => {
    if (pill && pillRef.current !== null) pillRef.current.textContent = readRef.current().text;
  }, [pill]);

  const onEnter = (event: React.PointerEvent) => {
    if (event.pointerType === 'mouse') setPill(true);
  };
  const onLeave = (event: React.PointerEvent) => {
    if (event.pointerType === 'mouse') setPill(false);
  };
  const onTap = (event: React.PointerEvent) => {
    if (event.pointerType === 'mouse') return;
    window.clearTimeout(timer.current);
    setPill((shown) => {
      if (shown) return false;
      timer.current = window.setTimeout(() => setPill(false), TAP_SHOWS_MS);
      return true;
    });
  };

  return (
    <div
      className={['musy-progress', className ?? ''].filter(Boolean).join(' ')}
      data-tone={tone === 'onMedia' ? 'on-media' : undefined}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
      onPointerUp={onTap}
    >
      <div
        ref={trackRef}
        className="musy-progress__track"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div ref={fillRef} className="musy-progress__fill" />
      </div>
      {pill && (
        <span
          className="musy-progress__pill-row"
          data-theme={tone === 'onMedia' ? 'dark' : undefined}
          aria-hidden="true"
        >
          <span ref={pillRef} className="musy-value-pill musy-progress__pill" />
        </span>
      )}
    </div>
  );
}
