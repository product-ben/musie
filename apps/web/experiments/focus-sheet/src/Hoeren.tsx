/**
 * THE NEW FOCUS SHEET — Figma „Achtsame Pause · Hören · digitale Karte ·
 * Anweisung an“ (Layer 1 file, page 30), with Ben's comments and annotations.
 * Quick and dirty, to be tried on a phone; it replaces the app's immersive
 * Sheet in this experiment only.
 *
 * ── ONE SHEET, THREE SURFACES (Ben, 2026-11-30) ──────────────────────────
 *   · picture  the card, cropped (cover), 32 px corners, with an effect to
 *              play with, the pen and the reset (variant „bild“)
 *   · text     the same card, holding the exercise's instruction in large
 *              type instead of a picture (variant „text“, Bodyscan)
 *   · stage    the instrument full width BEHIND everything, as in the app's
 *              play sheet today; bar and X on top, buttons at the bottom
 *              (variant „harfe“)
 *
 * The card (picture, text) is portrait when the window is taller than wide,
 * at most 9:16 and filling the height; 16:9 when wider (Ben, 2026-11-30).
 * Its bar and X lie over its top edge at Figma's insets — 10 / 22 / 11 px —
 * and use only the dark palette („ONLY dark palette inside image“). Over the
 * instrument they keep the light one: there the background is the harp's.
 *
 * ── THE BAR ──────────────────────────────────────────────────────────────
 * Drawn every animation frame from `progress()`, without React — a bar that
 * followed `timeupdate` stepped (Ben: „sieht laggy aus“).
 *
 * ITS REMAINING TIME (Ben, 2026-11-30): hovering the bar with a mouse, or
 * tapping it, shows the time left of the minimum in a pill under the end of
 * the fill — the new Slider's value pill (label-md, --sp-1 / --sp-2,
 * --surface-sunken, fully round). A tap shows it for 3 s, or until the next
 * tap. The bar's hit area is the head's 44 px row, not its 4 px line.
 *
 * ITS COLOURS outside the picture (harp, text) are the subtlest pair that
 * still meets WCAG AA 1.4.11 (3:1 for a graphic needed to understand it):
 * track --surface-sunken, fill green-8 — 3.10:1 against the track, 3.45:1
 * against the page, 3.39:1 against the harp's ground; every lighter fill
 * from the scales falls below 3:1. On the picture they stay Figma's.
 *
 * ── THE ROW AND THE INSTRUCTION ──────────────────────────────────────────
 * Ben's comments on Figma 375:9175:
 *   · while the minimum runs: Pause left, „Was sollte ich machen?“ right; the
 *     open instruction carries „Bereit zum Reflektieren?“ as SECONDARY;
 *   · once it is met: the instruction toggle becomes an info icon beside
 *     Pause, and a PRIMARY „Bereit zum Reflektieren?“ takes the right.
 * Where there is no instruction to toggle (the text card already shows it),
 * the secondary reflect button stands in the row itself.
 *
 * THE INSTRUCTION SLIDES (Ben, 2026-11-30: „eine Animation zum Öffnen und
 * Schließen …, bei dem das hoch bzw. runter fährt“): its height animates from
 * 0 to its content (grid rows 0fr → 1fr), and since it takes its room from
 * the card above, the card's bottom edge travels with it. Closed, it stays in
 * the DOM and is `inert`. No motion under `prefers-reduced-motion` — the
 * design system's motion tokens drop to 1 ms there.
 *
 * ── THE MASK IS A MASK ───────────────────────────────────────────────────
 * Card and effect sit in a layer as tall as the card is with the instruction
 * closed; the open instruction cuts it off at the bottom — nothing rescales,
 * so an effect keeps what was played.
 */
import * as React from 'react';
import type { LucideIcon } from 'lucide-react';
import { ArrowRight, Check, Info, Pencil, RotateCcw, X } from 'lucide-react';
import { Button, IconButton, RadioGroupText } from '@musie/design-system';
import { EFFECTS, effectById, effectUrl, isPlayable } from './effect';
import type { Effect } from './effect';
import { REFLECT_LABEL } from './reflect';

export interface StageInsets {
  top: React.RefObject<HTMLDivElement | null>;
  bottom: React.RefObject<HTMLDivElement | null>;
}

export type HoerenSurface =
  | { kind: 'picture'; imageSrc: string; imageAlt: string; effect: Effect; onEffectChange: (effect: Effect) => void }
  | { kind: 'text'; heading: string; body: string }
  | { kind: 'stage'; render: (insets: StageInsets) => React.ReactNode };

export interface Transport {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  disabled?: boolean;
}

export interface HoerenProps {
  /** The sheet's accessible name. */
  title: string;
  surface: HoerenSurface;
  transport: Transport;
  /** 0–1, read every animation frame: the share of the minimum done. */
  progress: () => number;
  /** Seconds of the minimum left, read every frame while the pill shows. */
  remaining: () => number;
  /** 0–100, for the bar's `aria-valuenow` — coarse is fine. */
  percent: number;
  /** What „Was sollte ich machen?“ opens; null where there is nothing to open. */
  instruction: string | null;
  /** The minimum is reached: reflecting becomes the way on. */
  gateMet: boolean;
  onReflect: () => void;
  onClose: () => void;
}

/** What the embedded effect page says (see `effects/embed.js`). */
interface EffectMessage {
  source: 'focus-sheet-effect';
  type: 'touch' | 'release';
}

function isEffectMessage(data: unknown): data is EffectMessage {
  return typeof data === 'object' && data !== null
    && (data as { source?: unknown }).source === 'focus-sheet-effect';
}

const MENU_ID = 'musie-hoeren-effects';
const OPTIONS = EFFECTS.map((effect) => ({ value: effect.id, label: effect.name }));

/** A window wider than tall gets the 16:9 card. */
const WIDE = '(orientation: landscape)';

interface CardSize {
  width: number;
  /** As tall as the card is with the instruction CLOSED; the open instruction masks it. */
  height: number;
}

/** The picture, its effect, the pen and the reset — the „bild“ variant's card. */
function PictureCard({
  surface, menuOpen, onMenu,
}: {
  surface: Extract<HoerenSurface, { kind: 'picture' }>;
  menuOpen: boolean;
  onMenu: (open: boolean) => void;
}) {
  const { effect, onEffectChange, imageSrc, imageAlt } = surface;
  const [touched, setTouched] = React.useState(false);
  const frameRef = React.useRef<HTMLIFrameElement>(null);

  /* The effect page's touches: show the reset on a touch, and — for an effect
     that heals by itself — hide it again once it has had time to. A new
     effect starts untouched. */
  React.useEffect(() => {
    setTouched(false);
    let settle: number | undefined;
    function onMessage(event: MessageEvent) {
      if (event.source !== frameRef.current?.contentWindow || !isEffectMessage(event.data)) return;
      window.clearTimeout(settle);
      if (event.data.type === 'touch') setTouched(true);
      else if (effect.settleMs !== null) settle = window.setTimeout(() => setTouched(false), effect.settleMs);
    }
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      window.clearTimeout(settle);
    };
  }, [effect]);

  const reset = () => {
    frameRef.current?.contentWindow?.postMessage({ source: 'focus-sheet', type: 'reset' }, window.location.origin);
    setTouched(false);
  };

  const choose = (id: string) => {
    const next = effectById(id);
    if (next !== null && next.id !== effect.id) onEffectChange(next);
  };

  return (
    <>
      <div className="musie-hoeren__layer">
        <img src={imageSrc} alt={imageAlt} />
        {/* „Gar nicht“: no effect page at all — the picture, untouchable. */}
        {isPlayable(effect) && (
          <iframe
            /* A new effect is a new page: keyed, so it starts from the card. */
            key={effect.id}
            ref={frameRef}
            className="musie-hoeren__effect"
            src={effectUrl(effect, imageSrc)}
            title={`Mit dem Bild spielen: ${effect.name}`}
          />
        )}
      </div>
      {/* „The context (label & radio group) menu replaces the image.“ */}
      {menuOpen && (
        <div id={MENU_ID} className="musie-hoeren__menu" data-theme="dark">
          <RadioGroupText
            name="effekt"
            legend="Wie möchtest du mit dem Bild spielen?"
            options={OPTIONS}
            value={effect.id}
            onValueChange={choose}
            onOptionActivate={() => onMenu(false)}
            emptyLabel="Keine Möglichkeiten"
          />
        </div>
      )}
      {/* Bottom right: the reset above the pen; the pen always there, a
          checkmark while its menu is open. */}
      <div className="musie-hoeren__corner musie-hoeren__on-image" data-theme="dark">
        {touched && !menuOpen && (
          <IconButton glyph={RotateCcw} label="Bild zurücksetzen" tooltip={false} onClick={reset} />
        )}
        <IconButton
          glyph={menuOpen ? Check : Pencil}
          label={menuOpen ? 'Auswahl schließen' : 'Mit dem Bild spielen: auswählen'}
          tooltip={false}
          aria-expanded={menuOpen}
          aria-controls={menuOpen ? MENU_ID : undefined}
          onClick={() => onMenu(!menuOpen)}
        />
      </div>
    </>
  );
}

/** 83 → „1:23“: m:ss, rounded up, as the app's clocks count. */
function clock(seconds: number): string {
  const whole = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

export function Hoeren({
  title, surface, transport, progress, remaining, percent, instruction, gateMet, onReflect, onClose,
}: HoerenProps) {
  const [showInstruction, setShowInstruction] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [card, setCard] = React.useState<CardSize | null>(null);
  const [pill, setPill] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const headRef = React.useRef<HTMLDivElement>(null);
  const footRef = React.useRef<HTMLDivElement>(null);
  const actionsRef = React.useRef<HTMLDivElement>(null);
  const fillRef = React.useRef<HTMLDivElement>(null);
  const barRef = React.useRef<HTMLDivElement>(null);
  const trackRef = React.useRef<HTMLDivElement>(null);
  const pillRef = React.useRef<HTMLSpanElement>(null);
  const probeRef = React.useRef<HTMLSpanElement>(null);
  const pillTimer = React.useRef<number | undefined>(undefined);
  const onStage = surface.kind === 'stage';
  /* Only the picture is „inside the image“ and takes the dark palette — and
     only the picture is a centred card (Ben, 2026-11-30: „das Layout mit
     diesem in der Mitte wollen wir nur bei der Bildoption“). Text and harp
     run the full width: X top right, play bottom left, the way on bottom
     right. */
  const onImage = surface.kind === 'picture';

  /* THE CARD'S SIZE, from the view: its inner box minus the action row is
     what the card may take with the instruction closed. The instruction is
     not part of the sum, so opening it never resizes the card's content — a
     pixel would restart an effect. */
  React.useEffect(() => {
    const root = rootRef.current;
    if (root === null || !onImage) return undefined;
    const update = () => {
      const style = getComputedStyle(root);
      const innerW = root.clientWidth - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight);
      const innerH = root.clientHeight - Number.parseFloat(style.paddingTop) - Number.parseFloat(style.paddingBottom);
      const gap = Number.parseFloat(style.rowGap) || 0;
      const actions = actionsRef.current?.getBoundingClientRect().height ?? 0;
      /* The screen's bottom room belongs to the foot now (the instruction
         rises from the edge), so it is subtracted here, not padding. */
      const bottom = probeRef.current?.offsetHeight ?? 0;
      const room = Math.max(0, innerH - gap - actions - bottom);
      if (window.matchMedia(WIDE).matches) {
        const width = Math.round(Math.min(innerW, (room * 16) / 9));
        setCard({ width, height: Math.round((width * 9) / 16) });
      } else {
        setCard({ width: Math.round(Math.min(innerW, (room * 9) / 16)), height: Math.round(room) });
      }
    };
    const observer = new ResizeObserver(update);
    observer.observe(root);
    update();
    return () => observer.disconnect();
  }, [onImage]);

  /* The bar, every frame — and, while it shows, the pill: its figure, and
     its place under the end of the fill, kept inside the bar. The bar's
     spoken value follows once a second. */
  React.useEffect(() => {
    let frame = 0;
    let said = '';
    const draw = () => {
      const share = Math.min(1, Math.max(0, progress()));
      const fill = fillRef.current;
      if (fill !== null) fill.style.inlineSize = `${share * 100}%`;
      const left = clock(remaining());
      if (left !== said) {
        said = left;
        trackRef.current?.setAttribute('aria-valuetext', `noch ${left}`);
      }
      const tag = pillRef.current;
      const bar = trackRef.current;
      if (tag !== null && bar !== null) {
        if (tag.textContent !== `noch ${left}`) tag.textContent = `noch ${left}`;
        const width = bar.clientWidth;
        const half = tag.offsetWidth / 2;
        const at = Math.min(Math.max(share * width, half), Math.max(half, width - half));
        tag.style.insetInlineStart = `${at}px`;
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [progress, remaining]);

  /* The pill: a mouse shows it while over the bar; a tap shows it for 3 s,
     and a second tap hides it. */
  const onBarEnter = (event: React.PointerEvent) => {
    if (event.pointerType === 'mouse') setPill(true);
  };
  const onBarLeave = (event: React.PointerEvent) => {
    if (event.pointerType === 'mouse') setPill(false);
  };
  const onBarTap = (event: React.PointerEvent) => {
    if (event.pointerType === 'mouse') return;
    window.clearTimeout(pillTimer.current);
    setPill((shown) => {
      if (shown) return false;
      pillTimer.current = window.setTimeout(() => setPill(false), 3000);
      return true;
    });
  };
  React.useEffect(() => () => window.clearTimeout(pillTimer.current), []);
  /* The pill's figure from its first frame, before the loop places it. */
  React.useLayoutEffect(() => {
    if (pill && pillRef.current !== null) pillRef.current.textContent = `noch ${clock(remaining())}`;
  }, [pill, remaining]);

  /* Escape closes the menu first, then the view, as the old sheet's did. */
  React.useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      if (menuOpen) setMenuOpen(false);
      else onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen, onClose]);

  /* The page behind does not scroll under a thumb while this is open. */
  React.useEffect(() => {
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => { root.style.overflow = before; };
  }, []);

  const toggleInstruction = () => setShowInstruction((open) => !open);
  const style = card === null || !onImage ? undefined : ({
    '--musie-card-w': `${card.width}px`,
    '--musie-card-h': `${card.height}px`,
  } as React.CSSProperties);

  /* The X: dark palette on the picture, the page's own elsewhere. Disabled
     while the effect menu covers the picture. */
  const close = (
    <div className="musie-hoeren__on-image" data-theme={onImage ? 'dark' : undefined}>
      <IconButton glyph={X} label={`${title} beenden`} tooltip={false} disabled={menuOpen} onClick={onClose} />
    </div>
  );

  return (
    <div
      ref={rootRef}
      className="musie-hoeren"
      data-surface={surface.kind}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      style={style}
    >
      <span ref={probeRef} className="musie-hoeren__probe" aria-hidden="true" />
      {onStage && <div className="musie-hoeren__backdrop">{surface.render({ top: headRef, bottom: footRef })}</div>}
      <div className="musie-hoeren__stage">
        <div className="musie-hoeren__media">
          {surface.kind === 'picture' && <PictureCard surface={surface} menuOpen={menuOpen} onMenu={setMenuOpen} />}
          {surface.kind === 'text' && (
            <div className="musie-hoeren__text">
              <h2>{surface.heading}</h2>
              {surface.body !== '' && <p>{surface.body}</p>}
            </div>
          )}
          <div ref={headRef} className="musie-hoeren__head">
            <div
              ref={barRef}
              className="musie-hoeren__bar"
              onPointerEnter={onBarEnter}
              onPointerLeave={onBarLeave}
              onPointerUp={onBarTap}
            >
              <div
                ref={trackRef}
                className="musie-hoeren__progress"
                role="progressbar"
                aria-label="Mindestzeit"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percent}
              >
                <div ref={fillRef} className="musie-hoeren__fill" />
              </div>
              {pill && (
                <span className="musie-hoeren__pill-row" data-theme={onImage ? 'dark' : undefined} aria-hidden="true">
                  <span ref={pillRef} className="musie-hoeren__pill" />
                </span>
              )}
            </div>
            {close}
          </div>
        </div>
      </div>
      <div ref={footRef} className="musie-hoeren__foot">
        <div ref={actionsRef} className="musie-hoeren__actions">
          <div className="musie-hoeren__lead">
            <IconButton
              glyph={transport.icon}
              label={transport.label}
              tooltip={false}
              disabled={transport.disabled}
              onClick={transport.onClick}
            />
            {gateMet && instruction !== null && (
              <IconButton
                glyph={Info}
                label={showInstruction ? 'Anweisung ausblenden' : 'Was sollte ich machen?'}
                tooltip={false}
                aria-expanded={showInstruction}
                onClick={toggleInstruction}
              />
            )}
          </div>
          {gateMet ? (
            <Button variant="primary" size="min" leadingIcon={ArrowRight} onClick={onReflect}>
              {REFLECT_LABEL}
            </Button>
          ) : instruction !== null ? (
            <Button
              variant="ghost"
              size="min"
              leadingIcon={Info}
              aria-expanded={showInstruction}
              onClick={toggleInstruction}
            >
              {showInstruction ? 'Anweisung ausblenden' : 'Was sollte ich machen?'}
            </Button>
          ) : (
            <Button variant="secondary" size="min" onClick={onReflect}>
              {REFLECT_LABEL}
            </Button>
          )}
        </div>
        {instruction !== null && (
          /* Always here, so it can slide both ways; closed it is inert. */
          <div className="musie-hoeren__instruction" data-open={showInstruction ? 'true' : 'false'} inert={!showInstruction}>
            <div className="musie-hoeren__instruction-clip">
              <div className="musie-hoeren__instruction-body">
                <p>{instruction}</p>
                {/* „So lange der Timer noch läuft, wird der Button in secondary
                    innerhalb der expandeten Section angezeigt.“ */}
                {!gateMet && (
                  <Button variant="secondary" size="min" onClick={onReflect}>
                    {REFLECT_LABEL}
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}
        {/* The screen's bottom room — the shut instruction hangs through it. */}
        <div className="musie-hoeren__foot-pad" />
      </div>
    </div>
  );
}
