import { describe, expect, it } from 'vitest';
import { EFFECTS, EFFECT_STORAGE_KEY, isEffectId, isPlayable, rememberEffect, tabEffect } from './effects';

function memory(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, value); },
    dump: () => Object.fromEntries(store),
  };
}

describe('picture effects', () => {
  it('lists the four effects and „Gar nicht“ last', () => {
    expect(EFFECTS.map((entry) => entry.id)).toEqual(['water', 'morph', 'stir', 'marble', 'none']);
  });

  it('never draws „Gar nicht“ for a new tab', () => {
    const drawn = new Set<string>();
    for (let i = 0; i < 100; i++) drawn.add(tabEffect(() => i / 100, memory()));
    expect([...drawn].sort()).toEqual(['marble', 'morph', 'stir', 'water']);
  });

  it('keeps what the tab already holds, „Gar nicht“ included', () => {
    expect(tabEffect(() => 0, memory({ [EFFECT_STORAGE_KEY]: 'none' }))).toBe('none');
    expect(tabEffect(() => 0, memory({ [EFFECT_STORAGE_KEY]: 'marble' }))).toBe('marble');
  });

  it('stores a fresh draw and a choice for the rest of the tab', () => {
    const tab = memory();
    const first = tabEffect(() => 0.99, tab);
    expect(tab.dump()).toEqual({ [EFFECT_STORAGE_KEY]: first });
    rememberEffect('none', tab);
    expect(tabEffect(() => 0, tab)).toBe('none');
  });

  it('ignores a stored value that is no effect', () => {
    expect(isEffectId('fire')).toBe(false);
    expect(tabEffect(() => 0, memory({ [EFFECT_STORAGE_KEY]: 'fire' }))).toBe('water');
  });

  it('knows which can be played with', () => {
    expect(isPlayable('none')).toBe(false);
    expect(isPlayable('stir')).toBe(true);
  });

  it('works without storage', () => {
    expect(tabEffect(() => 0.5, null)).toBe('stir');
  });
});
