/**
 * ── AN INSTRUMENT KEEPS ITS LEFT EDGE — D8, Ben 2026-11-30 ────────────────
 *
 * On an iPhone a touch that starts at the left edge and moves right is
 * Safari's Back. On the harp that is a strum: two Reflexion testers went Back
 * by plucking the leftmost string („Bildschirm geht zurück wenn man an linker
 * Saite zupft“). L16 made that cheap — it closes only the sheet — and Ben
 * asked whether it can be switched off on the instruments altogether.
 *
 * Safari has no switch for it. This is the known workaround: a NON-passive
 * `touchstart` that calls `preventDefault()` when the touch begins within
 * `width` px of the left edge. Reports differ on which iOS versions honour
 * it, so it was MEASURED, not argued: tried on the harp alone first („V1“),
 * on Ben's iPhone in Safari, 2026-11-30 — „klappt super bei der Harfe“ — and
 * then put on all three instruments. If a later iOS stops honouring it, the
 * fallback is D8's other way: keep everything playable clear of the edge.
 *
 * WHILE THE SHEET IS UP, AND ONLY THEN. `SessionPlay` starts it when the
 * focus sheet opens and stops it when it closes; everywhere else in the app
 * the edge swipe is Back, as L16 wants. Safari's own back ARROW is untouched:
 * pressing it is meant, and it closes the sheet.
 *
 * WHAT IT DOES NOT TAKE FROM THE HARP. The instrument listens to POINTER
 * events, which are dispatched whatever happens to the touch's default, so a
 * string plucked from the edge still sounds. And a control at the edge keeps
 * its tap: a touch that lands on a button or link is let through, because
 * cancelling `touchstart` also cancels the click it would have become.
 *
 * Android's back is the system's, not the browser's, and nothing here
 * reaches it.
 */

/** Where Safari's edge swipe begins, with a margin — the left 24 px. */
export const EDGE_GUARD_PX = 24;

const CONTROL = 'button, a, input, select, textarea, label, [role="button"], [role="link"]';

/** Starts guarding the left edge of the page; the return value stops it. */
export function guardLeftEdge(width: number = EDGE_GUARD_PX): () => void {
  const onTouchStart = (event: TouchEvent) => {
    const starting = Array.from(event.changedTouches);
    if (!starting.some((touch) => touch.clientX <= width)) return;
    const target = event.target;
    if (target instanceof Element && target.closest(CONTROL) !== null) return;
    if (event.cancelable) event.preventDefault();
  };
  document.addEventListener('touchstart', onTouchStart, { passive: false, capture: true });
  return () => document.removeEventListener('touchstart', onTouchStart, { capture: true });
}
