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
 */
import * as React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Sheet } from '../src/Sheet';
import type { SheetPage } from '../src/Sheet';
import { Info, Pause } from 'lucide-react';
import { Button } from '../src/Button';
import { IconButton } from '../src/IconButton';
import { singlePane } from './_decorators';

/* The five pictures the first consumer walks, as blocks of colour: the real
   ones are the Mindfulness deck's artwork, which does not ship with the
   package. What matters to the component is that a page is full-bleed. */
const SWATCHES = ['#1b4f72', '#117a65', '#7d6608', '#6c3483', '#922b21'];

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

const LEAD = (
  <div style={{ padding: 'var(--space-inset-sheet)', maxInlineSize: 'var(--measure-body)' }}>
    <h2 style={{ marginBlockStart: 0 }}>
      If you are on your phone, turn it to landscape. Then look at the five cards and
      breathe in and out once with each of them.
    </h2>
  </div>
);

const PAGES: SheetPage[] = [
  { id: 'lead', content: LEAD },
  ...SWATCHES.map((colour, i) => ({
    id: `card-${i + 1}`,
    /* Full-bleed, so the position row switches to its white tone. */
    media: true,
    content: picture(colour, `Card ${i + 1}`),
  })),
];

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
          '**The foot is computed by the consumer from the index** — a way in on the',
          'first page, nothing in the middle, a way on at the end. That is a decision',
          'about a flow, not about sheets. It hugs its label and wraps before it',
          'overflows, so a long German label at phone width arrives full width and on two',
          'lines without a breakpoint saying so.',
          '',
          '**The paging chevrons are this component’s**, appear once the first page is',
          'behind you, and follow §7.8 Carousel’s emphasis rule: forward is `primary`',
          'while going on is the only thing to do, and steps down the moment the sheet’s',
          'own CTA lights up. Back is derived one rung below forward and is never louder.',
          '',
          '**A page marked `media` makes the frame a card** in the window’s shape — taller',
          'than wide: the whole height, at most 9:16; wider: 16:9 — with `--radius-media`',
          'corners (Ben, 2026-11-30). While a picture is the current page the dots take',
          'their white tone and the head (bar and X) the dark palette.',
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

/** Opens on the instruction, with the one thing the first page offers. */
function Walk({ startAt = 0 }: { startAt?: number }) {
  const [open, setOpen] = React.useState(true);
  const [index, setIndex] = React.useState(startAt);
  const last = index === PAGES.length - 1;

  return (
    <>
      {!open && <Button onClick={() => setOpen(true)}>Draw 5 cards</Button>}
      <Sheet
        {...LABELS}
        open={open}
        onOpenChange={setOpen}
        pages={PAGES}
        index={index}
        onIndexChange={setIndex}
        foot={
          index === 0 ? (
            <Button onClick={() => setIndex(1)}>Look at the first image</Button>
          ) : last ? (
            <Button onClick={() => setOpen(false)}>Continue</Button>
          ) : undefined
        }
      />
    </>
  );
}

/**
 * The whole walk. Page 1 is the instruction and offers one wide action; pages
 * 2–6 are full-bleed and carry the chevrons; the last one adds the way on.
 */
export const Default: Story = { render: () => <Walk /> };

/** The second page — where *previous* is enabled rather than disabled, which
 *  is the one place the first consumer's brief was read against (and asked
 *  about before it was). */
export const SecondPage: Story = { render: () => <Walk startAt={1} /> };

/** The last page: the way on takes `primary` and the forward chevron, which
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
 * **No pages at all** — one body between the same header and foot. This is the
 * listen step's own sheet: a question above, a picture and a countdown beside
 * each other, and the way on at the bottom right. Compare the two corners with
 * `WithHeader` above: they do not move.
 */
export const SingleBody: Story = {
  render: () => (
    <Sheet
      {...LABELS}
      open
      onOpenChange={() => {}}
      header={
        <>
          <h2 style={{ margin: 0 }}>What picture forms in your mind’s eye?</h2>
          <Button variant="secondary" size="min" onClick={() => {}}>Please help me</Button>
        </>
      }
      foot={<Button onClick={() => {}}>Ready? Start reflecting</Button>}
    >
      <div style={{ display: 'grid', gap: 'var(--space-gap-group)', justifyItems: 'start' }}>
        <div style={{ inlineSize: '20rem', aspectRatio: '1.41', background: SWATCHES[0], borderRadius: 'var(--radius-md)' }} />
        <p style={{ margin: 0, fontSize: 'var(--type-display-sm-size, 2.5rem)' }}>01:29</p>
      </div>
    </Sheet>
  ),
};

/**
 * A single page — no dots, no chevrons, and the foot is whatever the screen
 * offers. This is the shape a one-card exercise gets, and it falls out of the
 * page count rather than out of a prop.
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
          pages={[{ id: 'only', content: picture(SWATCHES[2], 'Your card') }]}
          index={0}
          onIndexChange={() => {}}
          foot={<Button variant="secondary" onClick={() => setOpen(false)}>Continue</Button>}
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

/**
 * `stage`: something to play under every slot, out to the screen's edges — the
 * harp's strings running the full height behind the headline and the clock, as
 * in its experiment (2026-11-09). The header and foot let a press through
 * except on their controls.
 */
export const WithStage: Story = {
  render: () => (
    <Sheet
      {...LABELS}
      open
      onOpenChange={() => {}}
      stage={<Strings />}
      header={<h2 style={{ margin: 0 }}>Breathe deeply in and out</h2>}
      foot={<Button onClick={() => {}}>Continue to reflection</Button>}
    />
  ),
};

/** A clock for the stories' bars: ninety seconds, looping. */
function useDemoProgress() {
  const start = React.useRef(performance.now());
  return React.useCallback(() => {
    const seconds = ((performance.now() - start.current) / 1000) % 90;
    const left = Math.ceil(90 - seconds);
    return { share: seconds / 90, text: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} left` };
  }, []);
}

const PICTURE = (
  <div
    aria-hidden="true"
    style={{ position: 'absolute', inset: 0, background: 'linear-gradient(160deg, #1b4f72, #117a65 55%, #7d6608)' }}
  />
);

/** The focus sheet's bottom row and instruction, shared by the three below. */
function FocusSheet({ variant }: { variant: 'picture' | 'text' | 'stage' }) {
  const [instruction, setInstruction] = React.useState(false);
  const read = useDemoProgress();
  const reflect = <Button variant="secondary" size="min" onClick={() => {}}>Ready to reflect?</Button>;
  return (
    <Sheet
      title="Listening"
      closeLabel="End listening"
      open
      onOpenChange={() => {}}
      progress={{ label: 'Minimum time', read }}
      media={variant === 'picture' ? { layer: PICTURE } : undefined}
      stage={variant === 'stage' ? <Strings /> : undefined}
      lead={<IconButton glyph={Pause} label="Pause" tooltip={false} onClick={() => {}} />}
      foot={variant === 'text' ? reflect : (
        <Button
          variant="ghost"
          size="min"
          leadingIcon={Info}
          aria-expanded={instruction}
          onClick={() => setInstruction((open) => !open)}
        >
          {instruction ? 'Hide the instructions' : 'What should I do?'}
        </Button>
      )}
      instruction={variant === 'text' ? undefined : {
        open: instruction,
        text: <p style={{ margin: 0 }}>As you listen, notice what picture forms in your mind’s eye.</p>,
        action: reflect,
      }}
    >
      {variant === 'text' && (
        <h2 style={{ margin: 0 }}>Bring your attention to your feet, and slowly upwards.</h2>
      )}
    </Sheet>
  );
}

/**
 * THE FOCUS SHEET, 2026-11-30 — a picture. The frame is a card in the
 * window's shape (taller than wide: the whole height, at most 9:16; wider:
 * 16:9) with `--radius-media` corners; the bar and the X lie over its top
 * edge in the dark palette. The instruction rises from below the screen and
 * masks the card from below.
 */
export const FocusPicture: Story = { render: () => <FocusSheet variant="picture" /> };

/** The same sheet with words in the frame instead of a picture: full width. */
export const FocusText: Story = { render: () => <FocusSheet variant="text" /> };

/** An instrument behind everything; the bar and the X over it. */
export const FocusStage: Story = { render: () => <FocusSheet variant="stage" /> };
