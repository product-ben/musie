/**
 * PictureCard — Layer 2
 *
 * A picture as a card in the shape of the room it is given: taller than
 * wide, the room's whole height at most 9:16; wider than tall, 16:9. Cropped
 * (cover), `--radius-media` corners, centred at the top of the room.
 *
 * ── WHERE IT CAME FROM ─────────────────────────────────────────────────────
 * Ben, 2026-11-30 (second round), for Freie Bahn's view step: „nimmt auch je
 * nach available space das Hoch- oder Querformat-Bild, der Expand-Button auf
 * dem Bild verschwindet“. It was built in the app as `.musie-cardshow` around
 * `SheetPicture` and logged as a component request (L14.3); it is the
 * system's since 2026-12-01.
 *
 * ── THE SHEET'S CARD RULE, ASKED OF THE ROOM ───────────────────────────────
 * `Sheet` sizes its card from the WINDOW's orientation and measures it in
 * script, because the card has to be known before the foot row is laid out.
 * This asks its own box instead — a size container, and `@container
 * (orientation: …)` — because a card on a page has only the room the page
 * gives it, and that room can be landscape in a portrait window.
 *
 * ── THE ROOM IS THE CONSUMER'S ─────────────────────────────────────────────
 * The card fills its parent: give the parent a block size (how much of the
 * screen the card may take is a fact about the screen) and the card decides
 * its shape inside it. Unlike `Image`, whose box follows the picture, this
 * box follows the room, so the picture is fitted to it.
 */
export interface PictureCardProps {
  src: string;
  /** Rule 7: passed. What the picture shows. */
  alt: string;
  className?: string;
}

export function PictureCard({ src, alt, className }: PictureCardProps) {
  return (
    <div className={['musy-picture-card', className ?? ''].filter(Boolean).join(' ')}>
      <div className="musy-picture-card__frame">
        <img className="musy-picture-card__picture" src={src} alt={alt} draggable={false} />
      </div>
    </div>
  );
}
