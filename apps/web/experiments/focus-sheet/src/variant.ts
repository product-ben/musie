/**
 * THREE VARIANTS OF ONE FOCUS SHEET (Ben, 2026-11-30), each at its own path
 * in the version folder:
 *
 *   …/261130-1149/        bild   Freie Bahn: the card, an effect to play with
 *   …/261130-1149/harfe/  harfe  the harp, full width behind the controls
 *   …/261130-1149/text/   text   Bodyscan: the instruction where the card was
 *
 * Read from the path's last segment, so the dev server's /harfe/ and the
 * built /experiments/focus-sheet/261130-1149/harfe/ agree. vite.config.ts
 * copies the built page into the two folders.
 */
export type Variant = 'bild' | 'harfe' | 'text';

export const SUBPAGES = ['harfe', 'text'] as const;

function fromPath(): Variant {
  if (typeof window === 'undefined') return 'bild';
  const last = window.location.pathname.split('/').filter(Boolean).pop() ?? '';
  return (SUBPAGES as readonly string[]).includes(last) ? (last as Variant) : 'bild';
}

export const VARIANT: Variant = fromPath();
