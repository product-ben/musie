/**
 * Sheet — the full-screen surface you page through downwards.
 *
 * Docs text below is taken from the component's own header comment and from
 * `DIGITAL-CARDS.md` §10.1, which is where it was asked for. Nothing is
 * invented.
 *
 * Every story uses `singlePane`: the sheet is portaled to the document root,
 * so two theme panes would fight over one surface. See CONVENTIONS §6.
 *
 * The index is held by a wrapper in each story rather than by `args`, because
 * the component is controlled on purpose — a sheet holding its own index could
 * not express "the way on appears once the last page has been reached", which
 * is the one thing the first consumer needs.
 *
 * THE STORIES MIRROR THE APP (2026-12-01): each focus story is composed the
 * way its screen composes the Sheet — `CardSheet.tsx` for the walk,
 * `SessionListen.tsx` for the picture and the words, `SessionPlay.tsx` for
 * the instruments — with the app's English copy, so what Storybook shows is
 * what a person sees. The state the screens hold (which effect, whether the
 * words are up, play or pause) is held here the same way, for the same
 * reason as the index above.
 */
import * as React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Sheet, SheetPicture } from '../src/Sheet';
import type { SheetPage } from '../src/Sheet';
import { PicturePlay, PicturePlayMenu } from '../src/PicturePlay';
import type { PictureEffectChoice } from '../src/PicturePlay';
import { ArrowRight, Info, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { Button } from '../src/Button';
import { IconButton } from '../src/IconButton';
import { Switch } from '../src/Switch';
import { asset, singlePane } from './_decorators';

/* The five pictures the first consumer walks, as blocks of colour: the real
   ones are the Mindfulness deck's artwork, which does not ship with the
   package. What matters to the component is that a page is full-bleed. */
const SWATCHES = ['#1b4f72', '#117a65', '#7d6608', '#6c3483', '#922b21'];

/* The focus sheet's picture: the package's own illustration of the card
   exercise, so the effects have real lines to move. Same origin, so WebGL may
   read it. */
const PICTURE_SRC = asset('assets/web/exercises/mindfulness-cards.webp');
const PICTURE_ALT = 'Five cards fanned out, and one held in a hand';

/* The app's heading steps for the words, written inline: a story may not
   reach into apps/web's stylesheet. heading-md is the instruction's (and the
   card walk's) step; heading-lg the words in a frame with no picture. */
const typeStep = (step: 'heading-md' | 'heading-lg' | 'body-lg'): React.CSSProperties => ({
  margin: 0,
  fontFamily: `var(--type-${step}-family)`,
  fontSize: `var(--type-${step}-size)`,
  fontWeight: `var(--type-${step}-weight)` as React.CSSProperties['fontWeight'],
  lineHeight: `var(--type-${step}-line)`,
  letterSpacing: `var(--type-${step}-tracking)`,
});

function picture(colour: string, caption: string): React.ReactNode {
  return (
    <div
      style={{
        blockSize: '100%',
        display: 'grid',
        placeItems: 'center',
        background: colour,
        color: 'white',
        fontSize: 'var(--type-heading-md-size, 1.5rem)',
      }}
    >
      {caption}
    </div>
  );
}

/* ONE PAGE PER CARD (2026-11-30, second round): the words that were the
   walk's first page are its instruction now, up when the sheet opens. */
const PAGES: SheetPage[] = SWATCHES.map((colour, i) => ({
  id: `card-${i + 1}`,
  /* A picture page: the frame becomes a card, the dots take their white tone. */
  media: true,
  content: picture(colour, `Card ${i + 1}`),
}));

const WALK_WORDS = 'Look at the five cards and breathe in and out once with each of them.';

const LABELS = {
  title: 'Your cards',
  closeLabel: 'Close the cards',
  nextLabel: 'Next image',
  previousLabel: 'Previous image',
  dotLabel: (position: number, total: number) => `Image ${position} of ${total}`,
};

const meta = {
  title: 'Components/Sheet',
  component: Sheet,
  decorators: [singlePane],
  parameters: {
    docs: {
      description: {
        component: [
          'Composes `Lightbox surface="immersive"`. APG: Modal Dialog, by way of that',
          'component — focus moved in and restored, the background made inert, the scroll',
          'locked, Escape, and the portal are all base-ui’s and none of it is',
          're-implemented here.',
          '',
          '**What this owns is the paging**, and that is why it is a component rather than',
          'a pattern in a screen: the scroll container inside an immersive Lightbox is',
          '`.musy-lightbox__body`, which belongs to Lightbox, so a screen setting',
          '`scroll-snap-type` on it would be reaching into another component’s geometry',
          '(rule 1, 10-layout.md L7). `useScrollSnap` cannot help either — it owns the',
          'mode on `<html>`, for sections in normal document flow where the document is',
          'the scroller.',
          '',
          '**One gesture is one page.** `scroll-snap-type: y mandatory` plus',
          '`scroll-snap-stop: always`, which is Ben’s decision of 2026-09-22 for both',
          'carousels: `mandatory` alone promises only that a scroll lands on a snap point',
          'and never which one.',
          '',
          '**The consumer owns the index**, the same split Carousel and Music Player make.',
          '',
          '**The foot is computed by the consumer from the index** — the card walk shows',
          'nothing there until its last card, then the way on. That is a decision about a',
          'flow, not about sheets. It hugs its label and wraps before it overflows, so a',
          'long German label at phone width arrives full width and on two lines without a',
          'breakpoint saying so.',
          '',
          '**The paging chevrons are this component’s** and are there from the first page,',
          'previous disabled on it (Ben, 2026-11-30, second round: „Die Buttons für weiter',
          'und zurück sind direkt sichtbar“). They follow §7.8 Carousel’s emphasis rule:',
          'forward is `primary` while going on is the only thing to do, and steps down the',
          'moment the sheet’s own CTA lights up. Back is derived one rung below forward and',
          'is never louder.',
          '',
          '**A page marked `media` makes the frame a card** in the window’s shape — taller',
          'than wide: the whole height, at most 9:16; wider: 16:9 — with `--radius-media`',
          'corners (Ben, 2026-11-30). While a picture is the current page the dots take',
          'their white tone and the head (bar and X) the dark palette. An open instruction',
          'MASKS the card from below; its pages keep the card’s full height.',
          '',
          '**What plays on a picture is `PicturePlay`** (its own page): the canvas in',
          '`media.layer` over `SheetPicture`, the pen and its menu in `media.overlay`. See',
          '*Focus Picture* below.',
          '',
          '**The focus-sheet layout, for every sheet** (Ben, 2026-11-30): a head row over',
          'the frame’s top edge (`progress`, then the X), and a foot row at the bottom —',
          '`lead` at the start, `foot` and the paging at the end — with the `instruction`',
          'sliding up under it from below the screen.',
          '',
          '**Three rows, two of them promises.** `header` is pinned to the top and `foot`',
          'to the bottom in EVERY variant — paged or single, with a picture or without —',
          'because that is a promise one component can keep and two screens cannot. The',
          'listen step’s own full-screen view was an app-level column until it moved here',
          'for exactly that reason.',
          '',
          '**Omit `pages` and the sheet draws `children` as one body**, centred between the',
          'same two rows: no dots, no chevrons, nothing else moves.',
          '',
          '**Not a horizontal mode.** `Carousel` is the sideways one, and its whole design',
          '— the peek, the nudge, the grab cursor, the scale — exists to say *there are',
          'more of these, sideways*. The two share `Dots` and one declaration.',
        ].join('\n'),
      },
    },
  },
  /* The required props live here so every story inherits a complete set —
     the house pattern (CardDeck, ContentBox). The stories below drive `open`
     and `index` from their own state, because the component is controlled on
     purpose and a static arg cannot show a walk. */
  args: {
    ...LABELS,
    open: true,
    onOpenChange: () => {},
    pages: PAGES,
    index: 0,
    onIndexChange: () => {},
  },
} satisfies Meta<typeof Sheet>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The card walk, as `CardSheet.tsx` composes it: it opens on the first card
 * with the words already up, the toggle for them at the start of the row.
 */
function Walk({ startAt = 0 }: { startAt?: number }) {
  const [open, setOpen] = React.useState(true);
  const [index, setIndex] = React.useState(startAt);
  const [instructionOpen, setInstructionOpen] = React.useState(true);
  const last = index === PAGES.length - 1;

  return (
    <>
      {!open && (
        <Button
          onClick={() => {
            setIndex(0);
            setInstructionOpen(true);
            setOpen(true);
          }}
        >
          Draw 5 cards
        </Button>
      )}
      <Sheet
        {...LABELS}
        open={open}
        onOpenChange={setOpen}
        pages={PAGES}
        index={index}
        onIndexChange={setIndex}
        lead={(
          <Button
            variant="ghost"
            size="min"
            wrap
            leadingIcon={Info}
            aria-expanded={instructionOpen}
            onClick={() => setInstructionOpen((shown) => !shown)}
          >
            {instructionOpen ? 'Hide the instructions' : 'What should I do?'}
          </Button>
        )}
        instruction={{
          open: instructionOpen,
          text: <p style={{ ...typeStep('heading-md'), maxInlineSize: 'var(--measure-body)' }}>{WALK_WORDS}</p>,
        }}
        foot={last ? <Button onClick={() => setOpen(false)}>Continue</Button> : undefined}
      />
    </>
  );
}

/**
 * The whole walk (2026-11-30, second round). It opens on the first card with
 * the words slid up — „Anweisung ausblenden“ puts them away, and the card is
 * masked, not squeezed. The chevrons are there from the first card, previous
 * disabled on it; „Weiter“ joins them on the last.
 */
export const Default: Story = { render: () => <Walk /> };

/** The second card — where *previous* is enabled rather than disabled, which
 *  is the one place the first consumer's brief was read against (and asked
 *  about before it was). */
export const SecondPage: Story = { render: () => <Walk startAt={1} /> };

/** The last card: the way on takes `primary` and the forward chevron, which
 *  has nowhere left to go, steps down beside it. */
export const LastPage: Story = { render: () => <Walk startAt={PAGES.length - 1} /> };

/**
 * **A header over a walk.** The question stays at the top while the pictures
 * move under it, and the foot stays where it is — which is the whole point of
 * the three rows.
 */
export const WithHeader: Story = {
  render: function Headed() {
    const [index, setIndex] = React.useState(1);
    return (
      <Sheet
        {...LABELS}
        open
        onOpenChange={() => {}}
        header={<h2 style={{ margin: 0 }}>What picture forms in your mind’s eye?</h2>}
        pages={PAGES}
        index={index}
        onIndexChange={setIndex}
        foot={index === PAGES.length - 1
          ? <Button onClick={() => {}}>Continue</Button>
          : undefined}
      />
    );
  },
};

/**
 * **No pages at all** — one body under the header. This is the goal sheet's
 * shape: the question pinned at the top, the choices centred in the room
 * below it. Compare the header's corner with `WithHeader` above: it does not
 * move.
 */
export const SingleBody: Story = {
  render: () => (
    <Sheet
      {...LABELS}
      open
      onOpenChange={() => {}}
      header={<h2 style={{ margin: 0 }}>What do you need right now?</h2>}
    >
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(10rem, 1fr))', gap: 'var(--space-gap-group)' }}>
        {SWATCHES.slice(0, 3).map((colour) => (
          <div key={colour} style={{ aspectRatio: '1.41', background: colour, borderRadius: 'var(--radius-md)' }} />
        ))}
      </div>
    </Sheet>
  ),
};

/**
 * A single page — no dots, no chevrons, and the foot is whatever the screen
 * offers. It falls out of the page count rather than out of a prop. No screen
 * opens one today: the one-card step shows its card in place
 * (`PictureCard`, 2026-11-30, second round).
 */
export const OnePage: Story = {
  render: function OneCard() {
    const [open, setOpen] = React.useState(true);
    return (
      <>
        {!open && <Button onClick={() => setOpen(true)}>Draw your card</Button>}
        <Sheet
          {...LABELS}
          open={open}
          onOpenChange={setOpen}
          pages={[{ id: 'only', media: true, content: picture(SWATCHES[2], 'Your card') }]}
          index={0}
          onIndexChange={() => {}}
          foot={<Button onClick={() => setOpen(false)}>Continue</Button>}
        />
      </>
    );
  },
};


/**
 * `contentAlign="top"` — the single body directly under the headline, 2026-10-16.
 *
 * The default `distributed` centres the body in the room between the header
 * and the foot, which is right for a sheet of ONE SCREEN — a picture, a
 * countdown, four cards to compare. It is wrong for a body that is a LIST
 * somebody works down: measured on the reflect step, a drill-down of three
 * rows sat in the middle of a tall sheet with the question stranded at the
 * top and a hand's worth of nothing between them.
 *
 * IT ALSO SPENDS A DIFFERENT DISTANCE: `--space-section` between the headline
 * and the content, two rungs up from what a `distributed` sheet uses. The
 * relationship is different, so the rung is. Centred, the header and the body
 * are one composition and what sits between them is a gap inside a molecule;
 * top-aligned, the headline is a QUESTION and the body is the apparatus for
 * answering it — two sections, which is what L2 names that rung for.
 *
 * Scoped to this variant. The header's own padding is shared with the paged
 * sheets, where it floats over a full-bleed picture.
 */
export const ContentTopAligned: Story = {
  args: {
    contentAlign: 'top',
    children: (
      <div style={{ display: 'grid', gap: 'var(--space-gap-stack)' }}>
        <p>Die erste Zeile steht direkt unter der Frage.</p>
        <p>Und die zweite darunter, statt in der Mitte zu schweben.</p>
      </div>
    ),
  },
};

/** Seven strings, as a striped stand-in for a canvas — paint only, so the story
 *  needs no instrument. */
function Strings() {
  return (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute', inset: 0,
        background: 'repeating-linear-gradient(90deg, transparent 0 calc(100% / 8 - 3px), var(--instrument-string) calc(100% / 8 - 3px) calc(100% / 8 + 3px), transparent calc(100% / 8 + 3px) calc(100% / 8))',
      }}
    />
  );
}

/** A clock for the stories' bars: ninety seconds, looping — or, once the
 *  minimum is met, full. */
function useDemoProgress(met = false) {
  const start = React.useRef(performance.now());
  return React.useCallback(() => {
    if (met) return { share: 1, text: '0:00 left' };
    const seconds = ((performance.now() - start.current) / 1000) % 90;
    const left = Math.ceil(90 - seconds);
    return { share: seconds / 90, text: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} left` };
  }, [met]);
}

/** Play and pause, the row's first control in every focus sheet. */
function Transport() {
  const [playing, setPlaying] = React.useState(true);
  return (
    <IconButton
      glyph={playing ? Pause : Play}
      label={playing ? 'Pause' : 'Play'}
      tooltip={false}
      onClick={() => setPlaying((was) => !was)}
    />
  );
}

/** „Bereit zum Reflektieren?“ while the minimum runs: a secondary. */
const REFLECT_EARLY = <Button variant="secondary" size="min" wrap onClick={() => {}}>Ready to reflect?</Button>;

/** Once the minimum is met: the row's primary, with an arrow. */
const REFLECT = (
  <Button variant="primary" size="min" wrap leadingIcon={ArrowRight} onClick={() => {}}>Ready to reflect?</Button>
);

const EFFECT_LABELS: Record<PictureEffectChoice, string> = {
  water: 'Water',
  morph: 'Morph',
  stir: 'Stir the colours',
  marble: 'Marble',
  none: 'Not at all',
};

/* Since 2026-11-30 (second round) the question IS the headline: one of three,
   drawn per session. This is the first. */
const QUESTION = 'As you listen, notice what picture forms in your mind’s eye. If you like, play with the picture.';

/**
 * The listen step with a card, as `SessionListen.tsx` composes it: the card's
 * picture with an effect on it, the pen in its corner, the question behind
 * „What should I do?“.
 */
function FocusPictureSheet({ met }: { met: boolean }) {
  const [instruction, setInstruction] = React.useState(false);
  const [effect, setEffect] = React.useState<PictureEffectChoice>('water');
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [touched, setTouched] = React.useState(false);
  const [resetSignal, setResetSignal] = React.useState(0);
  const [unsupported, setUnsupported] = React.useState(false);
  const read = useDemoProgress(met);
  const toggleLabel = instruction ? 'Hide the instructions' : 'What should I do?';
  const toggle = () => setInstruction((open) => !open);

  return (
    <Sheet
      title="Listening"
      closeLabel="End listening"
      open
      /* Escape closes the effect menu first; the X waits for it. */
      onOpenChange={(next) => { if (!next) setMenuOpen(false); }}
      closeDisabled={menuOpen}
      progress={{ label: 'Minimum time', read }}
      media={{
        layer: (
          <>
            <SheetPicture src={PICTURE_SRC} alt={PICTURE_ALT} />
            {effect !== 'none' && !unsupported && (
              <PicturePlay
                key={effect}
                effect={effect}
                src={PICTURE_SRC}
                label={`Play with the picture: ${EFFECT_LABELS[effect]}`}
                resetSignal={resetSignal}
                onTouch={() => setTouched(true)}
                onSettle={() => setTouched(false)}
                onUnsupported={() => setUnsupported(true)}
              />
            )}
          </>
        ),
        overlay: unsupported ? undefined : (
          <PicturePlayMenu
            open={menuOpen}
            onOpenChange={setMenuOpen}
            value={effect}
            onValueChange={(next) => {
              setEffect(next);
              setTouched(false);
            }}
            effectLabels={EFFECT_LABELS}
            legend="How would you like to play with the picture?"
            chooseLabel="Play with the picture: choose"
            chooseCloseLabel="Close the choice"
            resetLabel="Reset the picture"
            resettable={touched}
            onReset={() => {
              setResetSignal((n) => n + 1);
              setTouched(false);
            }}
          />
        ),
      }}
      lead={(
        <>
          <Transport />
          {met && (
            <IconButton glyph={Info} label={toggleLabel} tooltip={false} aria-expanded={instruction} onClick={toggle} />
          )}
        </>
      )}
      foot={met ? REFLECT : (
        <Button variant="ghost" size="min" wrap leadingIcon={Info} aria-expanded={instruction} onClick={toggle}>
          {toggleLabel}
        </Button>
      )}
      instruction={{
        open: instruction,
        text: <h2 style={typeStep('heading-md')}>{QUESTION}</h2>,
        action: met ? undefined : REFLECT_EARLY,
      }}
    />
  );
}

/**
 * THE FOCUS SHEET — a picture to play with. The frame is a card in the
 * window's shape (taller than wide: the whole height, at most 9:16; wider:
 * 16:9) with `--radius-media` corners; the bar and the X lie over its top
 * edge in the dark palette. **Drag over the picture** for the effect; the
 * reset shows above the pen and goes again once the picture has healed. **The
 * pen** opens the menu over the picture (the X waits for it). **„What should
 * I do?“** slides the question up and masks the card from below, with
 * „Ready to reflect?“ in it while the minimum runs. Shown in the analogue
 * run too, with the card that was scanned (second round).
 */
export const FocusPicture: Story = { render: () => <FocusPictureSheet met={false} /> };

/** After the minimum: „Ready to reflect?“ is the row's primary with an arrow,
 *  and the words' toggle is the info icon beside play. */
export const FocusPictureMet: Story = { render: () => <FocusPictureSheet met /> };

/**
 * Words in the frame instead of a picture — every listening exercise without
 * a card; this is the Bodyscan. Under the words, side by side where they fit
 * and stacked on a phone (second round): skip the intro, while it is still
 * ahead, and mute the sounds, where a voice-only cut exists.
 */
export const FocusText: Story = {
  render: function Bodyscan() {
    const read = useDemoProgress();
    const [skipped, setSkipped] = React.useState(false);
    const [muted, setMuted] = React.useState(false);
    return (
      <Sheet
        title="Listening"
        closeLabel="End listening"
        open
        onOpenChange={() => {}}
        progress={{ label: 'Minimum time', read }}
        lead={<Transport />}
        foot={REFLECT_EARLY}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 'var(--sp-4)' }}>
          <h2 style={typeStep('heading-lg')}>Let Musie guide you through your body</h2>
          <p style={typeStep('body-lg')}>
            Close your eyes and breathe calmly. When your attention wanders, bring it back. That is
            part of it, and it happens.
          </p>
          <div
            style={{
              display: 'flex', flexWrap: 'wrap', alignItems: 'center',
              columnGap: 'var(--space-gap-stack)', rowGap: 'var(--space-gap-related)',
              marginBlockStart: 'var(--sp-2)',
            }}
          >
            {!skipped && (
              <Button variant="outline" size="min" onClick={() => setSkipped(true)}>Skip the intro</Button>
            )}
            <Switch
              label="Mute the sounds"
              checked={muted}
              onCheckedChange={setMuted}
              onGlyph={VolumeX}
              offGlyph={Volume2}
            />
          </div>
        </div>
      </Sheet>
    );
  },
};

/**
 * An instrument behind everything, edge to edge (`stage`), as
 * `SessionPlay.tsx` composes it: no headline — the instrument has the whole
 * frame — the bar and the X over it, play and pause at the start of the row,
 * and how to play behind „What should I do?“. The head and the foot let a
 * press through except on their controls. Pause stops Musie too (second
 * round), which a story cannot show.
 */
export const FocusStage: Story = {
  render: function Instrument() {
    const read = useDemoProgress();
    const [instruction, setInstruction] = React.useState(false);
    return (
      <Sheet
        title="Harp"
        closeLabel="End playing"
        open
        onOpenChange={() => {}}
        progress={{ label: 'Minimum time', read }}
        stage={<Strings />}
        lead={<Transport />}
        foot={(
          <Button
            variant="ghost"
            size="min"
            wrap
            leadingIcon={Info}
            aria-expanded={instruction}
            onClick={() => setInstruction((open) => !open)}
          >
            {instruction ? 'Hide the instructions' : 'What should I do?'}
          </Button>
        )}
        instruction={{
          open: instruction,
          text: <p style={typeStep('heading-md')}>Stroke the strings, or touch them one at a time. Musie answers what you play.</p>,
          action: REFLECT_EARLY,
        }}
      />
    );
  },
};
