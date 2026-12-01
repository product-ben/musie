/**
 * PicturePlay — matches stories/CONVENTIONS.md.
 *
 * Docs text below is taken from the component's own header comment
 * (`src/PicturePlay.tsx`). Nothing is invented.
 *
 * ONE PANE, not two: the canvas draws a picture, not the theme, and every
 * pane would hold a WebGL context of its own — a docs page of four stories in
 * two panes is eight, half of a browser's budget, for nothing to compare.
 *
 * The pen and its menu (`PicturePlayMenu`) are drawn for the Sheet's overlay
 * and read the Sheet's own corner; they are shown where they live, in
 * Sheet › Focus Picture.
 */
import type { Meta, StoryObj } from '@storybook/react-vite';
import { PicturePlay, PicturePlayMenu } from '../src/PicturePlay';
import { SheetPicture } from '../src/Sheet';
import { asset, singlePane } from './_decorators';

const SRC = asset('assets/web/exercises/mindfulness-cards.webp');

const meta = {
  title: 'Components/PicturePlay',
  component: PicturePlay,
  subcomponents: { PicturePlayMenu },
  decorators: [singlePane],
  parameters: {
    docs: {
      description: {
        component: [
          'The picture, played with: one canvas over a card’s picture running one of four',
          'effects under a finger — Wasser, Morphen, Verrühren, Marmorieren — and the pen in',
          'the card’s corner that chooses among them. Ben chose the four from the experiment',
          '„Mit dem Bild spielen“ for the focus sheet; built in the app on 2026-11-30 and',
          'moved here on 2026-12-01. The shaders and numbers are the experiment’s, unchanged.',
          '',
          '**Two parts, for the Sheet’s two slots.** `PicturePlay` is the canvas and goes',
          'in `SheetMedia.layer` over `SheetPicture`, at the card’s full height, so an',
          'opening instruction masks it instead of resizing it (a resize starts an effect',
          'over). `PicturePlayMenu` — the pen in the bottom corner, the reset above it, and',
          'the menu that covers the picture while it is open — goes in `SheetMedia.overlay`,',
          'mirroring the Sheet’s X.',
          '',
          '**The consumer owns the state**: which effect, whether the menu is open, whether',
          'the picture has been touched, and the reset signal. How an effect is chosen for',
          'a person (the app draws one per browser tab) is a product decision.',
          '',
          '**A new canvas per mount**, made by the component rather than rendered by React: a',
          'WebGL context, once lost, is the one `getContext` hands back for that canvas. Key',
          'it by effect. Where WebGL 2 is missing it reports `onUnsupported` and draws',
          'nothing; the picture underneath stays.',
          '',
          '**Healing.** Wasser and Morphen are back after about 4 s, Verrühren after 18 s;',
          'Marmorieren keeps what was done to it. `onSettle` says when.',
        ].join('\n'),
      },
    },
  },
  argTypes: {
    effect: {
      description: 'Which of the four effects runs.',
      control: 'inline-radio',
      options: ['water', 'morph', 'stir', 'marble'],
    },
    src: { description: 'The same picture `SheetPicture` shows under it; cropped the same way (cover).', control: 'text' },
    label: { description: 'The canvas’s accessible name. Rule 7: passed.', control: 'text' },
    resetSignal: { description: 'Incremented to reset the picture.', control: 'number' },
    onTouch: { description: 'A finger came down on the picture.', action: 'onTouch' },
    onSettle: { description: 'The picture has healed by itself since the last finger lifted.', action: 'onSettle' },
    onUnsupported: { description: 'No WebGL 2, or the picture could not be read.', action: 'onUnsupported' },
  },
  args: {
    effect: 'water',
    src: SRC,
    label: 'Play with the picture: Water',
    resetSignal: 0,
  },
  /* A portrait card, the phone's shape, with the picture under the canvas as
     in the Sheet. Keyed by effect: a new effect is a new canvas. */
  render: (args) => (
    <div
      style={{
        position: 'relative',
        overflow: 'hidden',
        inlineSize: 'min(100%, 22rem)',
        aspectRatio: '9 / 16',
        borderRadius: 'var(--radius-media)',
        backgroundColor: 'var(--surface-inverse)',
      }}
    >
      <SheetPicture src={args.src} alt="" />
      <PicturePlay key={args.effect} {...args} />
    </div>
  ),
} satisfies Meta<typeof PicturePlay>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Wasser — a touch throws ripples that bend the picture beneath and die away. */
export const Default: Story = {};

/** Morphen — the picture gives like a soft material and finds its own shape again. */
export const Morph: Story = { args: { effect: 'morph', label: 'Play with the picture: Morph' } };

/** Farbe verrühren — the picture is a liquid: a finger stirs, the colours swirl
 *  and settle, and over time the picture flows back into its shape. */
export const Stir: Story = { args: { effect: 'stir', label: 'Play with the picture: Stir the colours' } };

/** Marmorieren, like Ebru — a stroke draws the colour bands into arcs, a stroke
 *  back turns them into feathers; a tap drops colour that pushes its
 *  surroundings outward in a ring. Nothing springs back. */
export const Marble: Story = { args: { effect: 'marble', label: 'Play with the picture: Marble' } };
