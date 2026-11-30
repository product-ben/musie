/**
 * ── BACK IS ONE STEP — L16, Ben 2026-11-30 ────────────────────────────────
 *
 * Inside an exercise every layer a person can see is ONE history entry: a
 * step, a sheet over it, a level inside a sheet, a dialog. Opening one pushes;
 * closing one — by its ×, Escape, the scrim, a choice that ends it, its own
 * *Fertig* — goes BACK. So the browser's Back, the iPhone's edge swipe and
 * Android's system back always do exactly what the layer's own close does:
 * one layer, never more and never less. `packages/design-system/docs/
 * 10-layout.md` L16 is the rule; this module is the only place it is coded.
 *
 * ── WHY CLOSING MUST NOT REPLACE ──────────────────────────────────────────
 * Until today the reflect sheets and the card sheet closed by REPLACING their
 * entry with the step. That left two entries showing the same screen, so the
 * next Back did visibly nothing — and every feeling picked added another.
 * People pressed again, and again, and each extra press landed one layer
 * further back than they meant: into the previous step's sheet, the step
 * before, the library. That is "Back throws people out of the exercise",
 * measured on `main` (f8138b6) in `docs/plans/back-gesture.md`.
 *
 * ── HOW FAR BACK IS STILL OURS: `layers` IN THE ENTRY ─────────────────────
 * Every entry pushed to open a layer carries `{ layers: n }` — how many
 * entries above the screen underneath it were pushed to get here. Closing `k`
 * layers goes back `k` entries when `layers >= k`. When it is not, nothing of
 * ours is that far back — a cold deep link, a tab opened on a sheet — and the
 * entry is REPLACED with the screen underneath instead, which is the case
 * `useCloseOverlay` covers with `location.key === 'default'` for one level.
 * A count rather than that key test, because the drill-down closes several
 * levels at once and the key only answers for one.
 *
 * In the ENTRY and not in the address: it is a fact about how we got here,
 * not about where we are. A reload keeps it (it is `history.state`), a hand
 * typed or shared address does not carry it, and that is exactly right — an
 * address somebody typed has nothing of ours behind it.
 *
 * Route overlays (/menu, /diary/:id) keep `useCloseOverlay`: they are reached
 * by plain links, which carry no state.
 */
import { useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router';
import type { To } from 'react-router';

/** What an entry pushed to open a layer carries. */
export interface LayerState {
  /** Entries above the screen underneath, this one included. */
  layers: number;
  /** A path inside the layer, root first — the feelings drill-down's levels. */
  drill?: readonly string[];
  /** A dialog over the step, named. Dialogs are layers too. */
  dialog?: string;
}

const NONE: readonly string[] = [];

/** How many layers deep this entry is; 0 for anything we did not push. */
export function layersOf(state: unknown): number {
  if (typeof state !== 'object' || state === null) return 0;
  const n = (state as { layers?: unknown }).layers;
  return typeof n === 'number' && Number.isInteger(n) && n > 0 ? n : 0;
}

/** The drill-down path this entry holds; empty when it holds none. */
export function drillOf(state: unknown): readonly string[] {
  if (typeof state !== 'object' || state === null) return NONE;
  const drill = (state as { drill?: unknown }).drill;
  return Array.isArray(drill) && drill.every((id) => typeof id === 'string') ? drill : NONE;
}

/** The dialog this entry has open, or null. */
export function dialogOf(state: unknown): string | null {
  if (typeof state !== 'object' || state === null) return null;
  const dialog = (state as { dialog?: unknown }).dialog;
  return typeof dialog === 'string' ? dialog : null;
}

/** The state for an entry one layer above `below`. */
export function layerAbove(below: unknown, extra: Omit<LayerState, 'layers'> = {}): LayerState {
  return { layers: layersOf(below) + 1, ...extra };
}

/**
 * How to close `levels` layers from this entry: the delta for `navigate`,
 * or `null` when nothing of ours is that far back and the entry has to be
 * replaced instead.
 */
export function closeDelta(state: unknown, levels: number): number | null {
  if (levels < 1) return 0;
  return layersOf(state) >= levels ? -levels : null;
}

export interface Layers {
  /** Push a layer over the screen on show. */
  open: (to: To, extra?: Omit<LayerState, 'layers'>) => void;
  /**
   * Put one layer IN PLACE of the one on show — a dialog that hands over to a
   * sheet. Back from the new one then lands where it would have from the old.
   */
  swap: (to: To, extra?: Omit<LayerState, 'layers'>) => void;
  /**
   * Close `levels` layers (one by default). `fallback` is the screen
   * underneath, used only when nothing of ours is that far back;
   * `fallbackState` is what that replaced entry should carry.
   */
  close: (fallback: To, levels?: number, fallbackState?: LayerState) => void;
}

export function useLayers(): Layers {
  const navigate = useNavigate();
  const { state } = useLocation();

  const open = useCallback((to: To, extra?: Omit<LayerState, 'layers'>) => {
    void navigate(to, { state: layerAbove(state, extra) });
  }, [navigate, state]);

  const swap = useCallback((to: To, extra: Omit<LayerState, 'layers'> = {}) => {
    void navigate(to, { replace: true, state: { layers: layersOf(state), ...extra } });
  }, [navigate, state]);

  const close = useCallback((fallback: To, levels = 1, fallbackState?: LayerState) => {
    const delta = closeDelta(state, levels);
    if (delta === 0) return;
    if (delta === null) void navigate(fallback, { replace: true, state: fallbackState });
    else void navigate(delta);
  }, [navigate, state]);

  return useMemo(() => ({ open, swap, close }), [open, swap, close]);
}
