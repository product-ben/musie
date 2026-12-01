/**
 * ProgressBar — matches stories/CONVENTIONS.md.
 *
 * Docs text below is taken from the component's own header comment. Nothing is
 * invented. The bar reads its value every animation frame, so each story
 * passes a clock rather than a number.
 */
import type { Meta, StoryObj } from '@storybook/react-vite';
import { ProgressBar } from '../src/ProgressBar';
import { bothThemes, Stack } from './_decorators';

const start = typeof performance === 'undefined' ? 0 : performance.now();

/** Ninety seconds of minimum time, looping. */
function ninety() {
  const seconds = ((performance.now() - start) / 1000) % 90;
  const left = Math.ceil(90 - seconds);
  return { share: seconds / 90, text: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} left` };
}

const meta = {
  title: 'Components/ProgressBar',
  component: ProgressBar,
  decorators: [bothThemes],
  parameters: {
    docs: {
      description: {
        component: [
          'A thin bar that fills as something runs — the minimum time of an exercise, in',
          'the focus sheet’s head (Ben, 2026-11-30). Not a control: it cannot be dragged.',
          'Hover it with a mouse, or tap it, and the value shows in words in a pill under',
          'the end of the fill — the Slider’s value pill (`.musy-value-pill`).',
          '',
          '**Drawn every frame, without React.** `read()` is asked once per animation',
          'frame; a bar fed four times a second stepped visibly.',
          '',
          '**Two tones.** `default`: `--progress-fill` on `--progress-track`, 3:1 against',
          'the track and the page (WCAG 1.4.11). `onMedia`: Figma’s pair over a picture.',
        ].join('\n'),
      },
    },
  },
  args: { label: 'Minimum time', read: ninety },
} satisfies Meta<typeof ProgressBar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Hover the bar (or tap it on a touch screen) to see the time left. */
export const Default: Story = {
  render: (args) => (
    <Stack>
      <ProgressBar {...args} />
    </Stack>
  ),
};

/** Over a picture: Figma's pair, the pill in the dark palette. */
export const OnMedia: Story = {
  render: (args) => (
    <div style={{ padding: 'var(--sp-5)', borderRadius: 'var(--radius-media)', background: 'linear-gradient(160deg, #1b4f72, #117a65)' }}>
      <ProgressBar {...args} tone="onMedia" />
    </div>
  ),
};
