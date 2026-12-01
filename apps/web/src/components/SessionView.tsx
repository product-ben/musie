/**
 * Step 2a · Ansehen — the card you were dealt, before you listen to it.
 *
 * ── THE STEP WHERE NOTHING IS CHOSEN ──────────────────────────────────────
 * Ben, 2026-10-14: *"das ist die Variante, wenn man sich nichts entscheiden
 * muss und vor dem Hören einfach nur ein Visual oder eine Information bekommt,
 * die man sich ansehen soll."* Freie Bahn's whole instruction on paper is
 * *ziehe eine zufällige Karte* — you do not pick it, and the exercise is about
 * letting what you were given work on you. So this step asks a question about
 * the picture and gets out of the way.
 *
 * It was a shape inside `scan` until today, reached by a label override and two
 * derivations. It is a step now, with its own route and its own row in
 * `sessions.step`.
 *
 * ── THE STEP DRAWS THE CARD, AND THAT IS THE PART THAT MOVED ──────────────
 * Ben, same message: *"Der Step sollte die Karte ziehen, der Button im
 * /intro?digitalcards Schritt hat nur das Label bekommen aber macht nichts
 * weiter, als den User weiterbringen."*
 *
 * So Einsteigen's forward action is a plain navigation with a descriptive
 * label, and the write — `card_id` and `track_id`, one update — happens on
 * ARRIVAL here. `onDraw` is called once, from an effect, when the row has no
 * card yet; the parent owns the write because the parent owns every other
 * write in this session.
 *
 * WHY AN EFFECT AND NOT A LOADER: the card has to exist before this screen
 * means anything, and a route loader would put the draw before the step rather
 * than in it — which is where it was, and what Ben moved. The screen draws
 * itself; `busy` is what it shows while it does.
 *
 * ── BACK DOES NOT RE-DRAW ─────────────────────────────────────────────────
 * The row has a card, so the effect does nothing and the same card is shown.
 * Re-drawing on every arrival would make Back a shuffle — the mistake
 * `clearScan` is written up for on the scan step, where drawing again had to
 * become a deliberate act rather than a side effect of navigation.
 */
import * as React from 'react';
import { Message, PictureCard, useViewportFill } from '@musie/design-system';
import { Markdown } from './Markdown';
import { useT } from '../i18n/localeContext';
import { contentImageUrl } from '../lib/assets';
import type { Block } from '../lib/markdown';
import type { Card } from '../lib/content';

export interface SessionViewProps {
  /** The card this session was dealt, or null until the effect below writes. */
  card: Card | null;
  /** The hand — one card, derived from the session id. */
  hand: readonly Card[];
  /** Busy while the draw is in flight. */
  drawing: boolean;
  /** Why the draw did not land, already translated — or null. */
  error: string | null;
  /** Write the one card. Called once, on arrival, when there is none. */
  onDraw: () => void;
}

export function SessionView({
  card, drawing, error, onDraw,
}: SessionViewProps) {
  const t = useT();
  /* The card takes the room down to the bottom of the window (less the
     step's row): `useViewportFill` measures where it starts. */
  const fillRef = useViewportFill<HTMLElement>();

  /* ONCE, AND ONLY WHILE THERE IS NOTHING. `drawing` is in the test rather
     than only in the dependency list: an effect that re-fires while its own
     request is in flight writes the card twice. */
  const asked = React.useRef(false);
  React.useEffect(() => {
    if (card !== null || drawing || asked.current) return;
    asked.current = true;
    onDraw();
  }, [card, drawing, onDraw]);

  return (
    <>
      {/* The step's two lines, both chrome: the exercise's own `scan_md`
          heading is *Wähle eine Karte aus*, which belongs to the exercise that
          actually chooses. Passed through `arrange` rather than as a markdown
          string so a `*` in the copy cannot arrive as emphasis. */}
      <Markdown
        md=""
        arrange={(): Block[] => [
          { kind: 'heading', level: 2, spans: [{ text: t('session.view.headline') }] },
          { kind: 'paragraph', spans: [{ text: t('session.view.lead') }] },
        ]}
      />

      {error !== null && <Message variant="error" headline={error} live="assertive" />}

      {/* ── THE CARD, IN THE SHAPE OF THE ROOM IT HAS — Ben, 2026-11-30 ─────
          (second round): „nimmt auch je nach available space das Hoch- oder
          Querformat-Bild, der Expand-Button auf dem Bild verschwindet“. The
          focus sheet's card rule, applied to the room under the step's words:
          taller than wide, the whole height at most 9:16; wider than tall,
          16:9 — cropped (cover), --radius-media corners. With nothing to
          expand there is no sheet on this step any more. The card is the
          design system's `PictureCard` (2026-12-01); the figure is the room
          this screen gives it. */}
      {card !== null && (
        <figure ref={fillRef} className="musie-cardshow">
          <PictureCard
            src={contentImageUrl(card.imageUrl ?? '')}
            alt={card.imageAlt ?? t('session.cards.fallbackAlt', { code: card.code })}
          />
        </figure>
      )}
    </>
  );
}
