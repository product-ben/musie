/**
 * REFLECT, REACHABLE FROM LISTEN — Figma „Make reflect accessible“ (Layer 1
 * file, page 30, 375:9175), Ben's comments of 2026-11-30:
 *
 *   · Overview, once the timer is done: the primary „Bereit zum
 *     Reflektieren?“ shows and the listen button becomes secondary — that is
 *     what `SessionListen` already does when `met`; only the label changes.
 *   · „Wenn der User (z. B. über das X) aus dem Fokus-Sheet in die Übung
 *     zurückwechselt, ist dort der ‚Bereit zum Reflektieren‘-Button als
 *     secondary Button“ — while the timer still runs. `SessionListen` draws
 *     that button DISABLED until `met`, so this is the one place the
 *     overview needs to change.
 *
 * `apps/web/src` is not edited for an experiment, so vite.config.ts patches
 * that one button in `SessionListen.tsx` at build time (plugin
 * `focus-sheet-reflect-early`) to read this module. The page sets the flag
 * while it renders, before the step does.
 */

export const REFLECT_LABEL = 'Bereit zum Reflektieren?';

let early = false;

/** The person has been in the focus sheet and come back: reflecting is offered early. */
export function setReflectEarly(value: boolean): void {
  early = value;
}

export function reflectEarly(): boolean {
  return early;
}
