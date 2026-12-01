/**
 * THE WAYS TO PLAY WITH THE PICTURE — the product's half. The four effects
 * and „Gar nicht“, as Ben chose them in the focus-sheet experiment
 * (2026-11-27 / 30; logged in apps/web/OPEN-QUESTIONS.md), are the design
 * system's `PicturePlay` since 2026-12-01 — the canvas, the pen and its menu,
 * and how long each effect takes to heal. What stays here is what the
 * PRODUCT decides:
 *
 *   · the words for each, from the catalogue (rule 7);
 *   · a new tab draws one of the four at random — never „Gar nicht“;
 *   · a choice in the pen's menu holds for the rest of the tab.
 *     `sessionStorage` is exactly that lifetime: a reload keeps it, a closed
 *     tab forgets it, and the next tab draws again.
 */
import { PICTURE_EFFECTS, isPictureEffectChoice } from '@musie/design-system';
import type { PictureEffect, PictureEffectChoice } from '@musie/design-system';
import type { MessageKey } from '../i18n';

export type EffectId = PictureEffectChoice;
export type PlayableEffectId = PictureEffect;

/** Each choice's words in the menu, and in the canvas's name. */
export const EFFECT_LABEL_KEYS: Readonly<Record<EffectId, MessageKey>> = {
  water: 'session.picture.effect.water',
  morph: 'session.picture.effect.morph',
  stir: 'session.picture.effect.stir',
  marble: 'session.picture.effect.marble',
  none: 'session.picture.effect.none',
};

/** In menu order, „Gar nicht“ last — the design system's order. */
export const EFFECTS: readonly EffectId[] = PICTURE_EFFECTS;

const DRAWN: readonly PlayableEffectId[] = ['water', 'morph', 'stir', 'marble'];

export const EFFECT_STORAGE_KEY = 'musie-picture-effect';

export const isEffectId = isPictureEffectChoice;

export function isPlayable(id: EffectId): id is PlayableEffectId {
  return id !== 'none';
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
