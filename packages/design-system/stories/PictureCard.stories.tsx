/**
 * PictureCard — matches stories/CONVENTIONS.md.
 *
 * Docs text below is taken from the component's own header comment
 * (`src/PictureCard.tsx`). Nothing is invented.
 *
 * ONE PANE: the card answers to the ROOM it is given (a size container), and
 * the room's shape is what each story is about — two panes side by side
 * would halve the width the landscape and the resizable rooms need. Each
 * story draws its room with a dashed edge, so the room and the card can be
 * told apart.
 */
import type * as React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { PictureCard } from '../src/PictureCard';
import { asset, singlePane } from './_decorators';

/** The room: its outline dashed, so the card inside it can be read against it. */
const room = (style: React.CSSProperties): React.CSSProperties => ({
  outline: 'var(--border-width-hairline) dashed var(--border-strong)',
  outlineOffset: 'var(--sp-1)',
  ...style,
});

const meta = {
  title: 'Components/PictureCard',
  component: PictureCard,
  decorators: [singlePane],
  parameters: {
    docs: {
      description: {
        component: [
          'A picture as a card in the shape of the room it is given: taller than wide, the',
          'room’s whole height at most 9:16; wider than tall, 16:9. Cropped (cover),',
          '`--radius-media` corners, centred at the top of the room.',
          '',
          'Ben, 2026-11-30 (second round), for Freie Bahn’s view step: „nimmt auch je nach',
          'available space das Hoch- oder Querformat-Bild, der Expand-Button auf dem Bild',
          'verschwindet“. Built in the app around `SheetPicture` and logged as a component',
          'request (L14.3); the system’s since 2026-12-01.',
          '',
          '**The Sheet’s card rule, asked of the room.** `Sheet` sizes its card from the',
          'window’s orientation; this asks its own box — a size container — because a card',
          'on a page has only the room the page gives it, and that room can be landscape in',
          'a portrait window.',
          '',
          '**The room is the consumer’s.** The card fills its parent: give the parent a',
          'block size and the card decides its shape inside it. Unlike `Image`, whose box',
          'follows the picture, this box follows the room.',
        ].join('\n'),
      },
    },
  },
  argTypes: {
    src: { description: 'The picture.', control: 'text' },
    alt: { description: 'Rule 7: passed. What the picture shows.', control: 'text' },
    className: { control: false },
  },
  args: {
    src: asset('assets/web/exercises/mindfulness-cards.webp'),
    alt: 'Five cards fanned out, and one held in a hand',
  },
} satisfies Meta<typeof PictureCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A phone's room — taller than wide: the card takes the whole height, at most 9:16. */
export const Default: Story = {
  render: (args) => (
    <div style={room({ inlineSize: '22rem', blockSize: '34rem' })}>
      <PictureCard {...args} />
    </div>
  ),
};

/** A wide room — wider than tall: 16:9, as wide as the room allows. */
export const Landscape: Story = {
  render: (args) => (
    <div style={room({ inlineSize: 'min(100%, 48rem)', aspectRatio: '2 / 1' })}>
      <PictureCard {...args} />
    </div>
  ),
};

/** Drag the room's bottom-right corner: the card turns from portrait to 16:9
 *  the moment the room is wider than tall. */
export const Resizable: Story = {
  render: (args) => (
    <div
      style={room({
        inlineSize: '28rem',
        blockSize: '24rem',
        minInlineSize: '8rem',
        minBlockSize: '8rem',
        maxInlineSize: '100%',
        resize: 'both',
        overflow: 'hidden',
      })}
    >
      <PictureCard {...args} />
    </div>
  ),
};
