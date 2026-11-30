/**
 * THE WAYS TO PLAY WITH THE PICTURE — four effects and „Gar nicht“, as Ben
 * chose them in the focus-sheet experiment (2026-11-27 / 30; logged in
 * apps/web/OPEN-QUESTIONS.md).
 *
 *   · A new tab draws one of the four at random — never „Gar nicht“.
 *   · A choice in the pen's menu holds for the rest of the tab.
 *   · `sessionStorage` is exactly that lifetime: a reload keeps it, a closed
 *     tab forgets it, and the next tab draws again.
 *
 * `settleMs`: how long after the finger lifts the effect has healed by
 * itself, so the reset button can go again — read off each effect's own
 * constants, not tuned. Wasser: DAMP 0.986 per 1/60 s leaves ~3 % after 4 s.
 * Morphen: RELAX_FREE 1.2 s leaves ~4 % after 4 s. Verrühren: RETURN_TAU 6 s,
 * all but back after 3·TAU. Marmorieren never springs back.
 */
import type { MessageKey } from '../i18n';

export type EffectId = 'water' | 'morph' | 'stir' | 'marble' | 'none';
export type PlayableEffectId = Exclude<EffectId, 'none'>;

export interface EffectEntry {
  id: EffectId;
  /** The menu's label. */
  labelKey: MessageKey;
  settleMs: number | null;
}

/** In menu order; „Gar nicht“ is the last row (Ben, 2026-11-30). */
export const EFFECTS: readonly EffectEntry[] = [
  { id: 'water', labelKey: 'session.picture.effect.water', settleMs: 4000 },
  { id: 'morph', labelKey: 'session.picture.effect.morph', settleMs: 4000 },
  { id: 'stir', labelKey: 'session.picture.effect.stir', settleMs: 18000 },
  { id: 'marble', labelKey: 'session.picture.effect.marble', settleMs: null },
  { id: 'none', labelKey: 'session.picture.effect.none', settleMs: null },
];

const DRAWN: readonly PlayableEffectId[] = ['water', 'morph', 'stir', 'marble'];

export const EFFECT_STORAGE_KEY = 'musie-picture-effect';

export function isEffectId(value: unknown): value is EffectId {
  return typeof value === 'string' && EFFECTS.some((entry) => entry.id === value);
}

export function isPlayable(id: EffectId): id is PlayableEffectId {
  return id !== 'none';
}

export function effectEntry(id: EffectId): EffectEntry {
  return EFFECTS.find((entry) => entry.id === id) ?? EFFECTS[0];
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function tabStorage(): StorageLike | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * This tab's effect: the one it already holds, else a fresh draw among the
 * four, stored. `random` and `storage` are parameters for the tests.
 */
export function tabEffect(random: () => number = Math.random, storage: StorageLike | null = tabStorage()): EffectId {
  let stored: string | null = null;
  try {
    stored = storage?.getItem(EFFECT_STORAGE_KEY) ?? null;
  } catch {
    /* no storage: a new draw for this page */
  }
  if (isEffectId(stored)) return stored;
  const drawn = DRAWN[Math.min(DRAWN.length - 1, Math.floor(random() * DRAWN.length))];
  rememberEffect(drawn, storage);
  return drawn;
}

/** The person chose: it holds for the rest of the tab. */
export function rememberEffect(id: EffectId, storage: StorageLike | null = tabStorage()): void {
  try {
    storage?.setItem(EFFECT_STORAGE_KEY, id);
  } catch {
    /* the choice still holds for this page */
  }
}
