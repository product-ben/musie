/**
 * THE NEW LISTENING VIEW — Figma „Achtsame Pause · Hören · digitale Karte ·
 * Anweisung an“ (Layer 1 file, page 30), with Ben's comments and annotations.
 * Quick and dirty, to be tried on a phone; it replaces the immersive Sheet in
 * this experiment only.
 *
 *   · The card, cropped (cover), corners 32 px. Progress bar and X lie over its
 *     top edge at Figma's exact insets: 10 px from the top, 22 px from the
 *     left, 11 px from the right.
 *   · „ONLY dark palette inside image“: everything laid on the picture — X,
 *     pen, reset, and the menu that replaces the picture — sits under
 *     `data-theme="dark"`.
 *   · The track is „bg with opacity“: rgb(199 204 192 / 0.7).
 *   · The action row — and the instruction under it, when open — sit at the
 *     bottom edge; opening the instruction masks the picture.
 *
 * ── THE CARD'S SHAPE FOLLOWS THE WINDOW (Ben, 2026-11-30) ────────────────
 * „When the viewport is higher than wide, display the 9:16 version, and when
 * it is wider than high, display 16:9.“ This replaced a 1280 px breakpoint
 * the same day, which gave a phone held sideways a 169 px sliver. Ben
 * accepted both consequences: a tablet held sideways gets the landscape
 * card, and a near-square desktop window jumps between the two when dragged
 * across square.
 *
 *   · Taller than wide (and square — CSS's own `orientation: portrait`): the
 *     card fills the height and is at most 9 wide for 16 tall, centred. A
 *     phone's card is narrower than 9:16 and keeps filling the height.
 *   · Wider than tall: 16 wide for 9 tall, as large as fits.
 *
 * Measured on the WINDOW, not on the room left for the card — the simpler of
 * the two, and they differ only for near-square windows. The action row and
 * instruction take the card's width.
 *
 * ── THE PROGRESS BAR IS DRAWN EVERY FRAME (2026-11-30) ───────────────────
 * Ben: „sollte durchgängig Fortschritt zeigen, aktuell sieht es laggy aus“.
 * It followed `timeupdate`, which fires a few times a second (less on iOS),
 * with a 250 ms transition between — steps. Now an animation frame reads the
 * element's own clock and sets the width directly, without React.
 *
 * ── THE PICTURE CAN BE PLAYED WITH ───────────────────────────────────────
 * One of four effects from „Mit dem Bild spielen“ lies over the card in an
 * iframe. The pen (bottom right, always) opens a menu that replaces the
 * picture — a legend and a radio group; while it is open the pen is a
 * checkmark (Ben, 2026-11-30). The reset stands above the pen once the
 * picture was touched, until it is pressed or the effect has healed.
 *
 * ── REFLECT FROM HERE (Figma 375:9175, Ben's comments) ───────────────────
 *   · While the timer runs, the open instruction carries „Bereit zum
 *     Reflektieren?“ as a SECONDARY button under its text.
 *   · „Sobald der Timer fertig ist, wird der Info-Button zum Icon-Button
 *     links, stattdessen kommt rechts der Reflect-Button“ — PRIMARY, with an
 *     arrow.
 */
import * as React from 'react';
import { ArrowRight, Check, Info, Pause, Pencil, Play, RotateCcw, X } from 'lucide-react';
import { Button, IconButton, RadioGroupText } from '@musie/design-system';
import { EFFECTS, effectById, effectUrl } from './effect';
import type { Effect } from './effect';
import type { Player } from './player';
import { REFLECT_LABEL } from './reflect';

export interface HoerenProps {
  imageSrc: string;
  imageAlt: string;
  /** The effect over the card. */
  effect: Effect;
  /** The person chose another in the menu. */
  onEffectChange: (effect: Effect) => void;
  instruction: string;
  /** The minimum, in seconds — what the bar fills towards. */
  gateSeconds: number;
  /** The minimum is reached: reflecting becomes the way on. */
  gateMet: boolean;
  onReflect: () => void;
  player: Player;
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

export function Hoeren({
  imageSrc, imageAlt, effect, onEffectChange, instruction, gateSeconds, gateMet, onReflect, player, onClose,
}: HoerenProps) {
  const [showInstruction, setShowInstruction] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [touched, setTouched] = React.useState(false);
  const [card, setCard] = React.useState<CardSize | null>(null);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const actionsRef = React.useRef<HTMLDivElement>(null);
  const frameRef = React.useRef<HTMLIFrameElement>(null);
  const fillRef = React.useRef<HTMLDivElement>(null);

  /* THE CARD'S SIZE, from the view: its inner box minus the gap and the
     action row is what the card may take with the instruction closed. The
     instruction opening does not move it by a pixel — a pixel would restart
     the effect — because it is not part of the sum. */
  React.useEffect(() => {
    const root = rootRef.current;
    if (root === null) return undefined;
    const update = () => {
      const style = getComputedStyle(root);
      const innerW = root.clientWidth - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight);
      const innerH = root.clientHeight - Number.parseFloat(style.paddingTop) - Number.parseFloat(style.paddingBottom);
      const gap = Number.parseFloat(style.rowGap) || 0;
      const actions = actionsRef.current?.getBoundingClientRect().height ?? 0;
      const room = Math.max(0, innerH - gap - actions);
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
  }, []);

  /* The bar, every frame, from the element's own clock. */
  const { time } = player;
  React.useEffect(() => {
    let frame = 0;
    const draw = () => {
      const fill = fillRef.current;
      if (fill !== null) {
        const share = gateSeconds > 0 ? Math.min(1, Math.max(0, time() / gateSeconds)) : 0;
        fill.style.inlineSize = `${share * 100}%`;
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [time, gateSeconds]);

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

  const reset = React.useCallback(() => {
    frameRef.current?.contentWindow?.postMessage({ source: 'focus-sheet', type: 'reset' }, window.location.origin);
    setTouched(false);
  }, []);

  const choose = React.useCallback((id: string) => {
    const next = effectById(id);
    if (next !== null && next.id !== effect.id) onEffectChange(next);
  }, [effect.id, onEffectChange]);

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

  let transport: { label: string; icon: typeof Pause; onClick: () => void };
  if (player.playing) transport = { label: 'Pause', icon: Pause, onClick: player.pause };
  else if (player.ended) transport = { label: 'Nochmal hören', icon: Play, onClick: player.play };
  else transport = { label: 'Abspielen', icon: Play, onClick: player.play };

  const percent = Math.round(Math.min(1, Math.max(0, player.position / gateSeconds)) * 100);
  const toggleInstruction = () => setShowInstruction((open) => !open);
  const cardStyle = card === null ? undefined : ({
    '--musie-card-w': `${card.width}px`,
    '--musie-card-h': `${card.height}px`,
  } as React.CSSProperties);

  return (
    <div ref={rootRef} className="musie-hoeren" role="dialog" aria-modal="true" aria-label="Hören" style={cardStyle}>
      <div className="musie-hoeren__stage">
        <div className="musie-hoeren__media">
          <div className="musie-hoeren__layer">
            <img src={imageSrc} alt={imageAlt} />
            <iframe
              /* A new effect is a new page: keyed, so it starts from the card. */
              key={effect.id}
              ref={frameRef}
              className="musie-hoeren__effect"
              src={effectUrl(effect, imageSrc)}
              title={`Mit dem Bild spielen: ${effect.name}`}
            />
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
                onOptionActivate={() => setMenuOpen(false)}
                emptyLabel="Keine Möglichkeiten"
              />
            </div>
          )}
          <div className="musie-hoeren__head">
            <div
              className="musie-hoeren__progress"
              role="progressbar"
              aria-label="Mindestzeit"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
            >
              <div ref={fillRef} className="musie-hoeren__fill" />
            </div>
            {/* „ONLY dark palette inside image“ */}
            {/* Disabled while the menu covers the picture (Ben, 2026-11-30):
                the checkmark is the way out of the menu, not the X. */}
            <div className="musie-hoeren__on-image" data-theme="dark">
              <IconButton glyph={X} label="Hören beenden" tooltip={false} disabled={menuOpen} onClick={onClose} />
            </div>
          </div>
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
              onClick={() => setMenuOpen((open) => !open)}
            />
          </div>
        </div>
      </div>
      <div className="musie-hoeren__foot">
        <div ref={actionsRef} className="musie-hoeren__actions">
          <div className="musie-hoeren__lead">
            <IconButton
              glyph={transport.icon}
              label={transport.label}
              tooltip={false}
              disabled={!player.ready}
              onClick={transport.onClick}
            />
            {gateMet && (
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
          ) : (
            <Button
              variant="ghost"
              size="min"
              leadingIcon={Info}
              aria-expanded={showInstruction}
              onClick={toggleInstruction}
            >
              {showInstruction ? 'Anweisung ausblenden' : 'Was sollte ich machen?'}
            </Button>
          )}
        </div>
        {showInstruction && (
          <div className="musie-hoeren__instruction">
            <p>{instruction}</p>
            {/* „So lange der Timer noch läuft, wird der Button in secondary
                innerhalb der expandeten Section angezeigt.“ */}
            {!gateMet && (
              <Button variant="secondary" size="min" onClick={onReflect}>
                {REFLECT_LABEL}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
