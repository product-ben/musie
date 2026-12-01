/**
 * Sheet — Layer 2
 *
 * A full-screen surface: one screen, or a walk through several, downwards.
 *
 * ── THE FOCUS-SHEET LAYOUT, FOR EVERY SHEET — Ben, 2026-11-30 ────────────
 * Rebuilt from the experiment /experiments/focus-sheet/ (Figma Layer 1 file,
 * page 30, and Ben's comments on 375:9175), and for every consumer at once:
 * „alle die neue Variante“. The plan is the Claude Doc „Fokus-Sheet: Plan für
 * die Umsetzung in der App“; the decisions are in apps/web/OPEN-QUESTIONS.md.
 *
 *   THE FRAME  is the room above the foot. A sheet with a picture — `media`,
 *              or a page marked `media` — gets a CARD: cropped to the
 *              window's shape (taller than wide: the whole height, at most
 *              9:16; wider than tall: 16:9), centred, --radius-media
 *              corners. Every other sheet's frame is the full width.
 *   THE HEAD   lies over the frame's top edge: the optional ProgressBar,
 *              then the X. The X is this component's own (Lightbox's corner
 *              X is left out), because on a card it has to move with the
 *              card. Over a picture the head takes the dark palette.
 *   THE FOOT   is one row at the bottom — `lead` at the start (play, pause,
 *              an info toggle), `foot` and the paging at the end — and under
 *              it the INSTRUCTION, which slides up from below the screen's
 *              edge when it opens and takes its room from the frame. On a
 *              card that room is a MASK: the picture keeps its full height
 *              and is cut off from below, so whatever plays on it is never
 *              resized (a resize starts an effect over).
 *   THE STAGE  is something to play, behind all of it, edge to edge.
 *
 * ── WHY THIS IS A COMPONENT AND NOT A PATTERN IN A SCREEN ─────────────────
 * L14.3: a pattern that recurs is a component request — and the paging cannot
 * live in a screen at all. The scroll container is this component's own
 * `<ol>`, nested inside the body Lightbox gives it; a screen setting
 * `scroll-snap-type` on Lightbox's body would be reaching into another
 * component's geometry (rule 1, 10-layout.md L7), and `useScrollSnap` owns
 * the mode on `<html>`, which inside a modal is not the scroller.
 *
 * ── THE FRAME IS STILL LIGHTBOX'S ─────────────────────────────────────────
 * Scrim, edge-to-edge surface, the clip that grows out of the opening control,
 * focus moved in and restored, inertness, scroll lock, Escape, the portal.
 * This composes `surface="immersive"` rather than reimplementing any of it.
 *
 * ── ONE GESTURE IS ONE PAGE ───────────────────────────────────────────────
 * `scroll-snap-stop: always` (Ben, 2026-09-22): a page you are asked to
 * breathe with is not a page a thumb should be able to skim past.
 *
 * ── THE CONSUMER OWNS THE INDEX; THIS OWNS THE SCROLLER ───────────────────
 * A sheet holding its own index could not express "the CTA appears once the
 * last page has been reached", which is a fact about the session.
 */
import * as React from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { Dots } from './Dots';
import type { DotsTone } from './Dots';
import { IconButton } from './IconButton';
import { Lightbox } from './Lightbox';
import type { LightboxOrigin } from './Lightbox';
import { ProgressBar } from './ProgressBar';
import type { ProgressBarReading } from './ProgressBar';

/** Where a single body sits between the header and the foot. */
export type SheetContentAlign = 'distributed' | 'top';

export interface SheetPage {
  /** Stable identity. The React key. */
  id: string;
  /** The page's whole screen. Laid out at the frame's full height. */
  content: React.ReactNode;
  /**
   * THIS PAGE IS A PICTURE — the sheet's frame becomes a card, and while this
   * page is the current one the head and the dots take the picture's tone.
   * Draw the picture with `SheetPicture`, which fills the card (cover).
   */
  media?: boolean;
}

/** The picture of a card sheet, and what lies on it. */
export interface SheetMedia {
  /**
   * The picture and whatever plays on it, at the card's FULL height and
   * anchored at its top — an opening instruction masks it from below instead
   * of resizing it.
   */
  layer: React.ReactNode;
  /**
   * Over the card as it is VISIBLE — it moves with the card's bottom edge as
   * the instruction opens. In the dark palette; takes presses only on what it
   * holds.
   */
  overlay?: React.ReactNode;
}

export interface SheetProgress {
  /** The bar's accessible name. */
  label: string;
  /** Asked every animation frame: the share done and its words. */
  read: () => ProgressBarReading;
}

export interface SheetInstruction {
  open: boolean;
  /** What to do, in words. */
  text: React.ReactNode;
  /** A way on beside the words — „Bereit zum Reflektieren?“ while the minimum runs. */
  action?: React.ReactNode;
}

export interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Accessible name, announced and never drawn. */
  title: string;
  /** Rule 7: passed, never inherited. */
  closeLabel: string;
  /** The X cannot be pressed — while a menu covers the picture, say. Escape still reaches `onOpenChange`. */
  closeDisabled?: boolean;
  /** The rect this grew out of. Straight through to Lightbox. */
  origin?: LightboxOrigin | null;
  /** A bar over the frame's top edge, beside the X. */
  progress?: SheetProgress;
  /** A picture: the frame becomes a card. */
  media?: SheetMedia;
  /**
   * Top of the frame, in the same place in every variant (Ben, 2026-10-14:
   * *"the header section should always be top aligned"*). Beside the X; below
   * it when a progress bar takes the head row.
   */
  header?: React.ReactNode;
  /** PAGED MODE. One entry per screen, in reading order. */
  pages?: readonly SheetPage[];
  index?: number;
  onIndexChange?: (index: number) => void;
  /** Rule 7, and 4.1.2: a row of unnamed dots is a row of nothing. */
  dotLabel?: (position: number, total: number) => string;
  nextLabel?: string;
  previousLabel?: string;
  /** The single body, for a sheet with no pages. Ignored when `pages` is given. */
  children?: React.ReactNode;
  /**
   * `distributed` (default) centres a single body in the frame — one screen to
   * look at. `top` puts it under the headline, a section apart, and lets it
   * scroll — a list somebody works through (Ben, 2026-10-16).
   */
  contentAlign?: SheetContentAlign;
  /** The foot row's START: play, pause, an info toggle. */
  lead?: React.ReactNode;
  /** The foot row's END: the way on. Computed by the consumer from the index. */
  foot?: React.ReactNode;
  /** Slides up under the foot row from below the screen's edge. */
  instruction?: SheetInstruction;
  /**
   * ── A STAGE UNDER EVERYTHING — the instruments, 2026-11-09 ─────────────
   * Something to PLAY, edge to edge, behind the frame and the foot. They let a
   * press through wherever they hold no control, so a string under the head
   * is still a string.
   */
  stage?: React.ReactNode;
  /** The head row, for a stage that keeps clear of it. */
  headRef?: React.Ref<HTMLDivElement>;
  /** The foot's row of actions (not the instruction under it), likewise. */
  footRef?: React.Ref<HTMLDivElement>;
  className?: string;
}

/**
 * Which page the scroller has settled on — rounded, because a snap can land a
 * fraction of a pixel short of its target.
 */
function nearestPage(scroller: HTMLElement): number {
  const page = scroller.clientHeight;
  if (page === 0) return 0;
  return Math.round(scroller.scrollTop / page);
}

/** Taller than wide: portrait card. Wider than tall: 16:9 (Ben, 2026-11-30). */
const WIDE = '(orientation: landscape)';

interface CardSize {
  width: number;
  /** As tall as the card is with the instruction CLOSED. */
  height: number;
}

function setRef<T>(ref: React.Ref<T> | undefined, value: T | null) {
  if (typeof ref === 'function') ref(value);
  else if (ref !== null && ref !== undefined) (ref as React.MutableRefObject<T | null>).current = value;
}

export function Sheet({
  open, onOpenChange, title, closeLabel, closeDisabled = false, origin = null,
  progress, media, header, pages, index = 0, onIndexChange, dotLabel, nextLabel, previousLabel,
  children, contentAlign = 'distributed', lead, foot, instruction, stage, headRef, footRef, className,
}: SheetProps) {
  /* STATE, NOT A REF: Lightbox portals its popup in a later commit than the
     one that sets `open`, so a ref read in an effect on `open` finds nothing
     and the card was never measured (found walking the listen sheet). */
  const [root, setRoot] = React.useState<HTMLDivElement | null>(null);
  const scrollerRef = React.useRef<HTMLOListElement>(null);
  const actionsRef = React.useRef<HTMLDivElement | null>(null);
  const padRef = React.useRef<HTMLDivElement>(null);
  const [card, setCard] = React.useState<CardSize | null>(null);
  const paged = pages !== undefined && pages.length > 0;
  const total = pages?.length ?? 0;
  const framed = media !== undefined || (pages ?? []).some((page) => page.media === true);
  const onPicture = media !== undefined || pages?.[index]?.media === true;

  /**
   * THE CARD'S SIZE, from the sheet: its inner box less the foot's row and the
   * screen's bottom room. The instruction is not part of the sum, so opening
   * it never resizes the card's content — it masks it.
   */
  React.useLayoutEffect(() => {
    if (!framed || root === null) return undefined;
    const update = () => {
      const style = getComputedStyle(root);
      const innerW = root.clientWidth - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight);
      const innerH = root.clientHeight - Number.parseFloat(style.paddingTop) - Number.parseFloat(style.paddingBottom);
      const gap = Number.parseFloat(style.rowGap) || 0;
      const actions = actionsRef.current?.offsetHeight ?? 0;
      const pad = padRef.current?.offsetHeight ?? 0;
      const room = Math.max(0, innerH - gap - actions - pad);
      const wide = typeof window.matchMedia === 'function' && window.matchMedia(WIDE).matches;
      const next = wide
        ? (() => { const width = Math.round(Math.min(innerW, (room * 16) / 9)); return { width, height: Math.round((width * 9) / 16) }; })()
        : { width: Math.round(Math.min(innerW, (room * 9) / 16)), height: Math.round(room) };
      setCard((was) => (was !== null && was.width === next.width && was.height === next.height ? was : next));
    };
    const observer = new ResizeObserver(update);
    observer.observe(root);
    if (actionsRef.current !== null) observer.observe(actionsRef.current);
    update();
    return () => observer.disconnect();
  }, [root, framed]);

  /* Reduced motion is asked at the moment of the scroll (see 10-layout.md). */
  const scrollBehavior = (): ScrollBehavior => (
    typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 'auto'
      : 'smooth'
  );

  /* Move the scroller when the index moves from outside — and only then; the
     guard stops a scroll → index → scroll loop. */
  React.useEffect(() => {
    const scroller = scrollerRef.current;
    if (scroller === null) return;
    if (nearestPage(scroller) === index) return;
    scroller.scrollTo({ top: index * scroller.clientHeight, behavior: scrollBehavior() });
  }, [index, open]);

  /* A RESIZE KEEPS THE PAGE. The scroller's pages are as tall as the
     scroller, so a new height — a card that grew because the foot row
     changed, a phone turned — leaves `scrollTop` between two pages, and a
     sliver of the one above shows. Put it back on the current one, at once. */
  const indexRef = React.useRef(index);
  indexRef.current = index;
  React.useEffect(() => {
    const scroller = scrollerRef.current;
    if (scroller === null) return undefined;
    let height = scroller.clientHeight;
    const observer = new ResizeObserver(() => {
      if (scroller.clientHeight === height) return;
      height = scroller.clientHeight;
      scroller.scrollTo({ top: indexRef.current * height, behavior: 'auto' });
    });
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [root, paged]);

  /* The settle: `scrollend` where it exists, a timeout where it does not
     (iOS below 18 is in this product's audience). */
  const settle = React.useRef<number | undefined>(undefined);
  const report = React.useCallback(() => {
    const scroller = scrollerRef.current;
    if (scroller === null) return;
    const landed = nearestPage(scroller);
    if (landed !== index && landed >= 0 && landed < total) onIndexChange?.(landed);
  }, [index, onIndexChange, total]);

  const onScroll = React.useCallback(() => {
    const native = typeof (window as { onscrollend?: unknown }).onscrollend !== 'undefined';
    if (native) return;
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(report, 120);
  }, [report]);

  React.useEffect(() => () => window.clearTimeout(settle.current), []);

  const move = (to: number) => {
    if (to < 0 || to >= total) return;
    onIndexChange?.(to);
  };

  /* Keys, because a snapping scroller is not keyboard-operable on its own. */
  const onKeyDown = (event: React.KeyboardEvent<HTMLOListElement>) => {
    const keys: Record<string, number | undefined> = {
      ArrowDown: index + 1, PageDown: index + 1,
      ArrowUp: index - 1, PageUp: index - 1,
      Home: 0, End: total - 1,
    };
    const to = keys[event.key];
    if (to === undefined) return;
    event.preventDefault();
    move(to);
  };

  /* THE PAGING CONTROLS ARE THERE FROM THE FIRST PAGE — Ben, 2026-11-30
     („Die Buttons für weiter und zurück sind direkt sichtbar“). They used to
     appear once the first page was behind you, when that page was words with
     one wide way in; the card walk opens on its first card now. Previous is
     disabled on the first page — there is nothing before it — and enabled
     from the second (Ben, 2026-10-13). */
  const paging = paged && total > 1;

  /* The forward chevron is primary until the sheet's own way on lights up
     (§7.8 Carousel's rule); previous is always one rung below it. */
  const stepsAside = foot !== undefined && foot !== null && foot !== false;
  const nextVariant = stepsAside ? 'secondary' : 'primary';
  const previousVariant = stepsAside ? 'ghost' : 'secondary';

  const tone: DotsTone = onPicture ? 'onMedia' : 'default';

  const style = framed && card !== null
    ? ({ '--musy-sheet-card-w': `${card.width}px`, '--musy-sheet-card-h': `${card.height}px` } as React.CSSProperties)
    : undefined;

  const hasLead = lead !== undefined && lead !== null && lead !== false;

  return (
    <Lightbox
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      titleHidden
      closeLabel={closeLabel}
      hideClose
      surface="immersive"
      origin={origin}
      className="musy-sheet-host"
    >
      <div
        ref={setRoot}
        className={['musy-sheet', className ?? ''].filter(Boolean).join(' ')}
        data-frame={framed ? 'card' : 'full'}
        data-media={onPicture ? 'true' : undefined}
        data-stage={stage !== undefined ? 'true' : undefined}
        data-progress={progress !== undefined ? 'true' : undefined}
        style={style}
      >
        {stage !== undefined && <div className="musy-sheet__stage">{stage}</div>}

        <div className="musy-sheet__room">
          <div className="musy-sheet__frame">
            {media !== undefined && <div className="musy-sheet__layer">{media.layer}</div>}
            {media?.overlay !== undefined && (
              <div className="musy-sheet__overlay" data-theme="dark">{media.overlay}</div>
            )}

            {/* NOT DRAWN OVER A PICTURE WITH NOTHING TO SAY: an empty box over
                the layer would take every touch meant for what plays on it. */}
            {(media === undefined || header !== undefined || paged) && (
            <div className="musy-sheet__content">
              {header !== undefined && <div className="musy-sheet__header">{header}</div>}
              {!paged ? (
                media === undefined && (
                  <div className="musy-sheet__body" data-align={contentAlign === 'top' ? 'top' : undefined}>
                    {children}
                  </div>
                )
              ) : (
                <ol
                  ref={scrollerRef}
                  className="musy-sheet__pages"
                  /* Focusable, so the keys above have somewhere to land. */
                  tabIndex={0}
                  onScroll={onScroll}
                  onScrollEnd={report}
                  onKeyDown={onKeyDown}
                >
                  {(pages ?? []).map((page, i) => (
                    <li
                      key={page.id}
                      className="musy-sheet__page"
                      data-media={page.media === true ? 'true' : undefined}
                      aria-label={dotLabel?.(i + 1, total)}
                    >
                      {page.content}
                    </li>
                  ))}
                </ol>
              )}
            </div>
            )}

            {paged && total > 1 && dotLabel !== undefined && (
              <Dots
                className="musy-sheet__dots"
                total={total}
                index={index}
                label={dotLabel}
                onSelect={move}
                tone={tone}
              />
            )}

            {/* THE HEAD, after the content in the DOM so tab order runs from
                what the sheet is for to how you leave it. */}
            <div
              ref={(element) => setRef(headRef, element)}
              className="musy-sheet__head"
              data-theme={onPicture ? 'dark' : undefined}
            >
              {progress !== undefined && (
                <ProgressBar
                  className="musy-sheet__progress"
                  label={progress.label}
                  read={progress.read}
                  tone={onPicture ? 'onMedia' : 'default'}
                />
              )}
              <IconButton
                className="musy-sheet__close"
                glyph={X}
                label={closeLabel}
                tooltip={false}
                disabled={closeDisabled}
                onClick={() => onOpenChange(false)}
              />
            </div>
          </div>
        </div>

        <div className="musy-sheet__foot">
          <div
            ref={(element) => { actionsRef.current = element; setRef(footRef, element); }}
            className="musy-sheet__actions"
          >
            {hasLead && <div className="musy-sheet__lead">{lead}</div>}
            <div className="musy-sheet__end">
              {foot}
              {paging && (
                <div className="musy-sheet__paging">
                  <IconButton
                    variant={previousVariant}
                    glyph={ChevronUp}
                    label={previousLabel ?? ''}
                    disabled={index === 0}
                    onClick={() => move(index - 1)}
                  />
                  <IconButton
                    variant={nextVariant}
                    glyph={ChevronDown}
                    label={nextLabel ?? ''}
                    disabled={index === total - 1}
                    onClick={() => move(index + 1)}
                  />
                </div>
              )}
            </div>
          </div>
          {instruction !== undefined && (
            /* Always here, so it can slide both ways; shut, it is inert. */
            <div
              className="musy-sheet__instruction"
              data-open={instruction.open ? 'true' : 'false'}
              inert={!instruction.open}
            >
              <div className="musy-sheet__instruction-clip">
                <div className="musy-sheet__instruction-body">
                  <div className="musy-sheet__instruction-text">{instruction.text}</div>
                  {instruction.action}
                </div>
              </div>
            </div>
          )}
          {/* The screen's bottom room — the shut instruction hangs through it. */}
          <div ref={padRef} className="musy-sheet__pad" />
        </div>
      </div>
    </Lightbox>
  );
}

/** A card sheet's picture: fills the card, cropped (cover). */
export function SheetPicture({ src, alt }: { src: string; alt: string }) {
  return <img className="musy-sheet__picture" src={src} alt={alt} draggable={false} />;
}
