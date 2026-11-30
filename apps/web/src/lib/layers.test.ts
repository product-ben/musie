import { describe, expect, it } from 'vitest';
import { closeDelta, dialogOf, drillOf, layerAbove, layersOf } from './layers';

describe('layers — L16, back is one step', () => {
  it('counts only what we pushed', () => {
    expect(layersOf(null)).toBe(0);
    expect(layersOf(undefined)).toBe(0);
    expect(layersOf({ sessionSaved: true })).toBe(0);
    expect(layersOf({ layers: 2 })).toBe(2);
    expect(layersOf({ layers: -1 })).toBe(0);
    expect(layersOf({ layers: 1.5 })).toBe(0);
    expect(layersOf({ layers: '2' })).toBe(0);
  });

  it('stacks a layer on whatever is underneath', () => {
    expect(layerAbove(null)).toEqual({ layers: 1 });
    expect(layerAbove({ layers: 1 }, { drill: ['happy'] })).toEqual({ layers: 2, drill: ['happy'] });
  });

  it('goes back as far as it pushed, and no further', () => {
    expect(closeDelta({ layers: 1 }, 1)).toBe(-1);
    expect(closeDelta({ layers: 3 }, 3)).toBe(-3);
    expect(closeDelta({ layers: 3 }, 1)).toBe(-1);
    /* A sheet opened by a cold link has nothing of ours behind it: replace. */
    expect(closeDelta(null, 1)).toBeNull();
    /* Drilled two levels into a cold sheet: closing the whole sheet is three
       entries, and only two are ours. */
    expect(closeDelta({ layers: 2 }, 3)).toBeNull();
  });

  it('closes nothing when asked to close nothing', () => {
    expect(closeDelta({ layers: 2 }, 0)).toBe(0);
  });

  it('reads the drill path and the dialog defensively', () => {
    expect(drillOf({ drill: ['happy', 'optimistic'] })).toEqual(['happy', 'optimistic']);
    expect(drillOf({ drill: [1, 2] })).toEqual([]);
    expect(drillOf(null)).toEqual([]);
    expect(dialogOf({ dialog: 'close' })).toBe('close');
    expect(dialogOf({ dialog: 3 })).toBeNull();
    expect(dialogOf(null)).toBeNull();
  });
});
