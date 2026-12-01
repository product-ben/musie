/**
 * The cards, full screen — the walk both digital second steps open.
 *
 * ── ONE SHEET, TWO STEPS, AND THAT IS WHY IT IS A FILE ────────────────────
 * `view` shows the one card that was dealt; `select` shows the five you are
 * about to choose between. The same surface, the same gestures, the same
 * labels — only the pages differ, and the difference is a count.
 *
 * It was mounted by `Session.tsx` until 2026-10-14, which is how the sheet
 * came to need a derived `sheetStep` constant answering "which step do I
 * belong to". Two steps asking for it by name is the answer that constant was
 * standing in for.
 *
 * ── THE LEAD PAGE IS A COUNT, NOT A FLAG ──────────────────────────────────
 * More than one card gets an instruction page in front of them: turn the phone
 * to landscape, look at each and breathe. One card gets no such page, because
 * there is nothing to pace and the step itself has already said what to do.
 * So `cards.length` decides it, like everything else about the shape of this
 * feature.
 *
 * ── WHAT IT DOES NOT OWN ──────────────────────────────────────────────────
 * Whether it is open. That is `?focus` in the address, read and written by the
 * STEP — `view` offers it behind a control on the picture, `select` opens it on
 * arrival. A sheet that owned its own open state could not be either.
 */
import * as React from 'react';
import { Button, Sheet, SheetPicture } from '@musie/design-system';
import { Info } from 'lucide-react';
import type { LightboxOrigin, SheetPage } from '@musie/design-system';
import { useT } from '../i18n/localeContext';
import { contentImageUrl } from '../lib/assets';
import type { Card } from '../lib/content';

export interface CardSheetProps {
  /** The hand, in deck order. One card or five. */
  cards: readonly Card[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The rect it grows out of, measured at the press that opened it. */
  origin: LightboxOrigin | null;
  /**
   * The way on, pressed on the last page. The step decides what that means:
   * `select` collapses the sheet onto its grid, `view` simply closes.
   */
  onDone: () => void;
}

export function CardSheet({ cards, open, onOpenChange, origin, onDone }: CardSheetProps) {
  const t = useT();
  const [index, setIndex] = React.useState(0);

  /* THE WALK STARTS AT THE TOP EVERY TIME IT OPENS. Without this, closing on
     the fifth card and opening again lands on the fifth card — which is right
     for a document and wrong for a sequence you are meant to move through. */
  React.useEffect(() => {
    if (open) setIndex(0);
  }, [open]);

  /* ── IT OPENS ON THE FIRST CARD, WITH THE WORDS ALREADY UP — Ben,
     2026-11-30 (second round): „Initialer Zustand ist wie bei #1, aber der
     Variante mit Expanded Text.“ The words that were the walk's first page
     are the sheet's instruction now, open when the sheet opens and closed by
     the toggle in the row, as on the listen sheet. A one-card hand has no
     walk to explain. */
  const walked = cards.length > 1;
  const [instructionOpen, setInstructionOpen] = React.useState(true);
  React.useEffect(() => {
    if (open) setInstructionOpen(true);
  }, [open]);

  const pages: SheetPage[] = [
    ...cards.map((one) => ({
      id: one.id,
      /* A PICTURE PAGE, so the sheet's frame is a card in the window's shape
         — taller than wide: the whole height, at most 9:16; wider: 16:9 — and
         the picture fills it, cropped (Ben, 2026-11-30: „genau wie im
         Experiment die Bilder entweder in hochkant oder landscape … je nach
         Viewport-Größe“). That overturns „never `cover`“ for this walk, and
         is logged in apps/web/OPEN-QUESTIONS.md. */
      media: true,
      content: (
        <SheetPicture
          src={contentImageUrl(one.imageUrl ?? '')}
          alt={one.imageAlt ?? t('session.cards.fallbackAlt', { code: one.code })}
        />
      ),
    } satisfies SheetPage)),
  ];

  const last = pages.length - 1;

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={t('session.cards.title')}
      closeLabel={t('session.cards.close')}
      origin={origin}
      index={index}
      onIndexChange={setIndex}
      dotLabel={(position, total) => t('session.cards.dot', {
        position: String(position), total: String(total),
      })}
      nextLabel={t('session.cards.next')}
      previousLabel={t('session.cards.previous')}
      pages={pages}
      lead={walked ? (
        <Button
          variant="ghost"
          size="min"
          wrap
          leadingIcon={Info}
          aria-expanded={instructionOpen}
          onClick={() => setInstructionOpen((shown) => !shown)}
        >
          {instructionOpen ? t('session.focus.instructionHide') : t('session.focus.instructionShow')}
        </Button>
      ) : undefined}
      instruction={walked ? {
        open: instructionOpen,
        text: <p className="musie-cards__lead">{t('session.cards.lead')}</p>,
      } : undefined}
      /* THE FOOT: the chevrons carry the walk from the first card, and the
         way on joins them on the last (Ben, 2026-11-30: „beim letzten kommt
         das Weiter“). */
      foot={index === last ? <Button onClick={onDone}>{t('common.continue')}</Button> : undefined}
    />
  );
}
