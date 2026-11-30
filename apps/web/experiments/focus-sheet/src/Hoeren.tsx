/**
 * THE NEW LISTENING VIEW — Figma „Achtsame Pause · Hören · digitale Karte ·
 * Anweisung an“ (Layer 1 file, page 30), with Ben's comments and annotations,
 * 2026-11-27. Quick and dirty, to be tried on a phone; it replaces the
 * immersive Sheet in this experiment only.
 *
 *   · The card fills what the layout leaves it, cropped (cover), corners 32 px.
 *     Progress bar and X lie over its top edge at Figma's exact insets
 *     („consider spacing here“, „consider the exact gap“): 10 px from the top,
 *     22 px from the left, 11 px from the right — so the bar starts 22 px in
 *     and the X's glyph ends 23 px in.
 *   · „ONLY dark palette inside image“: everything laid on the picture — X,
 *     pen, reset, and the menu that replaces the picture — sits under
 *     `data-theme="dark"`, so every token it reads is the dark one.
 *   · The track is „bg with opacity“: rgb(199 204 192 / 0.7).
 *   · „this is sticky to the bottom of the screen“: the action row — and the
 *     instruction under it, when open — sit at the bottom edge.
 *   · „Image mask: if the panel on the bottom is open, the image gets masked“.
 *   · Pause is an icon button.
 *
 * ── THE PICTURE CAN BE PLAYED WITH ───────────────────────────────────────
 * Over the card lies one of four effects from „Mit dem Bild spielen“ in an
 * iframe. The card `<img>` stays underneath and shows until the effect draws.
 *
 * CHOOSING THE EFFECT (Ben, 2026-11-30): „Where we currently see the reset
 * icon button, we display (always) an edit pen icon button. Clicking it opens
 * a context menu where the user can choose between the visualisation options.
 * The reset icon button is displayed above it. The context (label & radio
 * group) menu replaces the image.“ So the pen is always bottom right; it
 * toggles a panel that covers the picture with a legend and a radio group;
 * choosing a row switches the effect and closes the panel. The effect under
 * the panel keeps running, so closing without a choice returns to exactly
 * what was played.
 *
 * THE RESET (annotation: „a reset button to reset the image. Only appears
 * when the user has manipulated the image“) now stands ABOVE the pen. The
 * effect page reports each touch and release by `postMessage`; the button
 * shows on the first touch and goes on reset — or by itself once an effect
 * that heals on its own has had time to (`Effect.settleMs`). Marmorieren
 * never heals, so there it stays. Hidden while the menu covers the picture.
 *
 * THE MASK IS A MASK. Card and effect sit in a LAYER as tall as the card is
 * with the instruction closed; opening the instruction shortens the box and
 * the layer is cut off at the bottom — nothing rescales, so the effect keeps
 * what was played.
 */
import * as React from 'react';
import { Info, Pause, Pencil, Play, RotateCcw, X } from 'lucide-react';
import { Button, IconButton, RadioGroupText } from '@musie/design-system';
import { EFFECTS, effectById, effectUrl } from './effect';
import type { Effect } from './effect';
import type { Player } from './player';

export interface HoerenProps {
  imageSrc: string;
  imageAlt: string;
  /** The effect over the card. */
  effect: Effect;
  /** The person chose another in the menu. */
  onEffectChange: (effect: Effect) => void;
  instruction: string;
  /** 0–1: the share of the minimum time listened. */
  progress: number;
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

export function Hoeren({
  imageSrc, imageAlt, effect, onEffectChange, instruction, progress, player, onClose,
}: HoerenProps) {
  const [showInstruction, setShowInstruction] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [touched, setTouched] = React.useState(false);
  /* The layer's height: what the card's box is with the instruction CLOSED.
     Null until measured, and then the layer simply fills the box. */
  const [layerHeight, setLayerHeight] = React.useState<number | null>(null);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const actionsRef = React.useRef<HTMLDivElement>(null);
  const frameRef = React.useRef<HTMLIFrameElement>(null);

  /* COMPUTED FROM THE VIEW, NOT FROM THE BOX: the view's inner height minus
     the gap and the action row. So the instruction opening and closing does
     not move it by even a pixel — a pixel would restart the effect. Again
     only when the view itself resizes. */
  React.useEffect(() => {
    const root = rootRef.current;
    if (root === null) return undefined;
    const update = () => {
      const style = getComputedStyle(root);
      const inner = root.clientHeight - Number.parseFloat(style.paddingTop) - Number.parseFloat(style.paddingBottom);
      const gap = Number.parseFloat(style.rowGap) || 0;
      const actions = actionsRef.current?.getBoundingClientRect().height ?? 0;
      setLayerHeight(Math.round(inner - gap - actions));
    };
    const observer = new ResizeObserver(update);
    observer.observe(root);
    update();
    return () => observer.disconnect();
  }, []);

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

  const percent = Math.round(Math.min(1, Math.max(0, progress)) * 100);

  return (
    <div ref={rootRef} className="musie-hoeren" role="dialog" aria-modal="true" aria-label="Hören">
      <div className="musie-hoeren__media">
        <div
          className="musie-hoeren__layer"
          style={layerHeight === null ? undefined : { blockSize: `${layerHeight}px` }}
        >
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
            <div className="musie-hoeren__fill" style={{ inlineSize: `${percent}%` }} />
          </div>
          {/* „ONLY dark palette inside image“ */}
          <div className="musie-hoeren__on-image" data-theme="dark">
            <IconButton glyph={X} label="Hören beenden" tooltip={false} onClick={onClose} />
          </div>
        </div>
        {/* Bottom right: the reset above the pen; the pen always there. */}
        <div className="musie-hoeren__corner musie-hoeren__on-image" data-theme="dark">
          {touched && !menuOpen && (
            <IconButton glyph={RotateCcw} label="Bild zurücksetzen" tooltip={false} onClick={reset} />
          )}
          <IconButton
            glyph={Pencil}
            label="Mit dem Bild spielen: auswählen"
            tooltip={false}
            aria-expanded={menuOpen}
            aria-controls={menuOpen ? MENU_ID : undefined}
            onClick={() => setMenuOpen((open) => !open)}
          />
        </div>
      </div>
      <div className="musie-hoeren__foot">
        <div ref={actionsRef} className="musie-hoeren__actions">
          <IconButton
            glyph={transport.icon}
            label={transport.label}
            tooltip={false}
            disabled={!player.ready}
            onClick={transport.onClick}
          />
          <Button
            variant="ghost"
            size="min"
            leadingIcon={Info}
            aria-expanded={showInstruction}
            onClick={() => setShowInstruction((open) => !open)}
          >
            {showInstruction ? 'Anweisung ausblenden' : 'Was sollte ich machen?'}
          </Button>
        </div>
        {showInstruction && <p className="musie-hoeren__instruction">{instruction}</p>}
      </div>
    </div>
  );
}
