/**
 * Musy design system — Layer 2 components.
 *
 * Built on base-ui (@base-ui/react ^1.7). Per base-ui's setup guidance the app
 * root needs `isolation: isolate` on its wrapper element so portaled popups
 * (Tooltip here; Dialog and Drawer in Pass 3) always land above page content,
 * and `body { position: relative }` for iOS 26+ Safari backdrops.
 *
 * Wrap the app in <MusyTooltipProvider> once, so moving between neighbouring
 * icon buttons does not re-run the open delay. Lightbox portals its popup, so
 * `isolation: isolate` on the root is what keeps it above page content.
 *
 * Wrap it in <MusyLocaleProvider locale={…}> once as well, driven from whatever
 * locale the app already resolved. That is where every component's default
 * user-visible string comes from — including the ones that have no prop, like
 * Badge's and Message's screen-reader status word. Without it the set speaks
 * German. See src/locale.ts.
 *
 * Import the stylesheets once, in this order, at the app root:
 *   import 'tokens/musy-foundations.css';
 *   import 'tokens/musy-foundations-amendments.css';   // token gaps G1–G5
 *   import 'components/musy-components.css';
 */
export {
  MusyLocaleProvider, useMusyText,
  musyTextDe, musyTextEn, DEFAULT_MUSY_LOCALE,
} from './locale';
export type {
  MusyLocale, MusyLocaleProviderProps, MusyTextCatalogue, MusyStatusKey,
} from './locale';

/* The wizard's reachability rule, as one pure function. InteractiveWizard
   consumes it; the app's session reducer can import it instead of writing the
   same rule a second time. */
export { wizardStepState, isWizardStepReachable } from './wizardSteps';

export { Icon } from './Icon';
export type { IconProps, IconSize, IconTone } from './Icon';

export { CardDeck } from './CardDeck';
/* `CardDeckCard` is already public: it is the argument `CardDeckItem.content`
   is handed when a face places the deck's own accept itself, so a consumer
   cannot type that function without it. Missing from this list until
   2026-10-05, which broke `tsc` in apps/web rather than in here. */
export type { CardDeckProps, CardDeckItem, CardDeckCard } from './CardDeck';
export { Dots } from './Dots';
export type { DotsProps } from './Dots';
export { IconButton, MusyTooltipProvider } from './IconButton';
export type { IconButtonProps, IconButtonVariant, IconButtonSize } from './IconButton';

export { Button } from './Button';
export type { ButtonProps, ButtonVariant, ButtonSize, ButtonAlign } from './Button';

export { Switch } from './Switch';
export type { SwitchProps, SwitchAccent, SwitchSize } from './Switch';

export { RadioGroupText } from './RadioGroupText';
export type { RadioGroupTextProps, RadioOption, RadioAccent } from './RadioGroupText';

export { RadioGroupImage } from './RadioGroupImage';
export type { RadioGroupImageProps, RadioCardOption } from './RadioGroupImage';

export { RadioCards, RadioCardLegend } from './RadioCards';
export type {
  RadioCardsProps, RadioCardOptionRich, RadioCardFact,
  RadioCardLegendProps, RadioCardLegendItem,
} from './RadioCards';

/* §7.8 PROCESS VISUALISATION IS RETIRED — B.1, answered 2026-09-19. Its CSS
   section said RETIRED while the export and the docs said live; the export,
   the component, its story and the `8b` CSS block are all gone, and Carousel
   below is what replaces it. The three defects logged against it — a German
   `ordinalPrefix`, a hardcoded <h3>, dividers carrying only aria-hidden — died
   with it and needed no fix. */
export { Carousel } from './Carousel';
export type { CarouselProps, CarouselSlide } from './Carousel';

export { Hint } from './Hint';
export type { HintProps } from './Hint';

export { ButtonGroup } from './ButtonGroup';
export type { ButtonGroupProps, ButtonGroupStacked, ButtonGroupPurpose } from './ButtonGroup';

export { ContentBox } from './ContentBox';
export type { ContentBoxProps, TypeStep, BoxOutline, HeadingLevel } from './ContentBox';

export { Badge, BadgeRow } from './Badge';
export type { BadgeProps, BadgeVariant } from './Badge';

export { Message } from './Message';
export type { MessageProps, MessageVariant, MessageLive } from './Message';

export { ContentList } from './ContentList';
export type { ContentListProps, ContentListItem } from './ContentList';

/* A word the person put there, with a way to take it back out. NOT a control
   — only its × is — which is why it is neither Badge nor FilterChips. */
export { Chip, ChipRow } from './Chip';
export type { ChipProps, ChipRowProps } from './Chip';

/* A tree narrowed one level at a time. It draws no rows of its own — the
   level is a slot — so it exports its option and level shapes for whatever
   selection component a consumer puts in there. */
export { DrillDown } from './DrillDown';
export type {
  DrillDownProps, DrillDownNode, DrillDownOption, DrillDownLevel,
} from './DrillDown';

export { DraggableList, itemTypeStep } from './DraggableList';
export type {
  DraggableListProps, DraggableItem, DropMode, CombineOrder, DropHints,
} from './DraggableList';

/* L5's pointer split, as a hook rather than a media query: the size has to
   reach React, because it also sizes §7.24's float spacer. */
export { useCoarsePointer, useToolSize } from './useCoarsePointer';
export { useViewportFill } from './useViewportFill';
/* The other half of the one above — see its header. Fills the viewport;
   this stops a thumb running past what was filled. */
export { useScrollSnap } from './useScrollSnap';
export type { ScrollSnapControls } from './useScrollSnap';
export type { ToolSize } from './useCoarsePointer';

export { Toast } from './Toast';
export type { ToastProps, ToastAction, ToastLive, ToastTone, ToastPlacement } from './Toast';

export { SegmentedControl } from './SegmentedControl';
export type { SegmentedSize, SegmentedLabels, SegmentedLegendStep, SegmentedControlProps, SegmentedOption } from './SegmentedControl';

/* One value on a range — how long an exercise runs (2026-11-26). Drawn from
   §15's primitives, not §21's rail; Slider.tsx's header says why. */
export { Slider } from './Slider';
export type { SliderProps, SliderLabelStep, SliderAccent } from './Slider';

/* Two levels, and §15's build-up with none of its semantics — a CheckboxGroup
   per dimension rather than one RadioGroup, scrolled rather than divided. The
   header of FilterChips.tsx is where the two are told apart. */
export { FilterChips } from './FilterChips';
export type {
  FilterChipsProps, FilterChipsSize, FilterChipDimension, FilterChipValue,
  FilterChipSelection,
} from './FilterChips';

export { Lightbox } from './Lightbox';
export type { LightboxProps, LightboxOrigin } from './Lightbox';

export { Image } from './Image';
export type { ImageProps } from './Image';

export { RadioImage } from './RadioImage';
export type { RadioImageProps, RadioImageOption } from './RadioImage';

export { Sheet, SheetPicture } from './Sheet';
export type { SheetProps, SheetPage, SheetContentAlign, SheetMedia, SheetProgress, SheetInstruction } from './Sheet';
export { ProgressBar } from './ProgressBar';
export type { ProgressBarProps, ProgressBarReading, ProgressBarTone } from './ProgressBar';
/* The picture, played with (2026-12-01, from the app): four WebGL effects
   for a card sheet's layer, and the pen and menu for its overlay. The
   effects' engine under ./picturePlay/ is not exported. */
export {
  PicturePlay, PicturePlayMenu, PICTURE_EFFECTS, PICTURE_EFFECT_SETTLE_MS,
  isPictureEffect, isPictureEffectChoice,
} from './PicturePlay';
export type {
  PicturePlayProps, PicturePlayMenuProps, PictureEffect, PictureEffectChoice,
} from './PicturePlay';
/* A picture as a card in the shape of the room it is given (2026-12-01, from
   the app's `.musie-cardshow`). */
export { PictureCard } from './PictureCard';
export type { PictureCardProps } from './PictureCard';

export { Logo } from './Logo';
export type { LogoProps, LogoSize, LogoVariant } from './Logo';

export { Field, FieldItem, FieldGroup } from './Field';
export type {
  FieldProps, FieldItemProps, FieldGroupProps, FieldType, FieldAutoComplete,
} from './Field';

/* One box per digit — the access code (4) and the sign-in code (6). Beside
   Field because it is the same kind of thing wearing the same clothes, not
   because it shares an implementation: base-ui 1.7 has no part for this. */
export { CodeField } from './CodeField';
export type { CodeFieldProps } from './CodeField';

export { InteractiveWizard, WizardPanel, WizardIntro, WizardContent } from './InteractiveWizard';
export type {
  InteractiveWizardProps, WizardPanelProps, WizardStep, WizardStepState, WizardStateWords, WizardAccent } from './InteractiveWizard';

export { PhotoUpload } from './PhotoUpload';
export type { PhotoUploadProps, UploadedPhoto } from './PhotoUpload';

export { VoiceNote } from './VoiceNote';
export type { VoiceNoteProps, VoiceNoteState } from './VoiceNote';

export { TrackButton, MusicPlayer, trackClock } from './MusicPlayer';

export type {
  TrackButtonProps, MusicPlayerProps, MusicTransport, TrackGateState,
} from './MusicPlayer';

/* An ORDERED set of points, not a set of alternatives — which is what keeps it
   out of §15. FeelingsScale.tsx's header tells the two apart. */
export { FeelingsScale } from './FeelingsScale';
export type { FeelingsScaleProps, FeelingsScalePoint } from './FeelingsScale';

export { RecordButton, recordClock } from './RecordButton';
export type { RecordButtonProps, RecordButtonState } from './RecordButton';

export { LinkList } from './LinkList';
export type { LinkListProps, LinkListItem } from './LinkList';

/* The scan step's viewfinder. It draws the frame and holds no camera — the
   same split Record Button makes with the recorder. */
export { QrScanner } from './QrScanner';
export type { QrScannerProps, QrScannerMode } from './QrScanner';

export { Timeline } from './Timeline';
export type { TimelineProps, TimelineGroup } from './Timeline';

/* A value INSIDE a sentence or a heading that opens a choice, which is the one
   thing `Button` cannot be: it inherits its type from where it sits rather
   than declaring a step of its own. InlineButton.tsx's header tells the two
   apart. */
export { InlineButton } from './InlineButton';
export type { InlineButtonProps } from './InlineButton';

/* DEPRECATED (2026-11-11) — use InlineButton. Exported until its last caller
   moves, then deleted. */
export { InlineLink } from './InlineLink';
export type { InlineLinkProps, InlineLinkAction } from './InlineLink';

/* Instrument shadows (2026-11-09): the harp's multi-layer canvas shadow as a
   pure function of the `--instrument-shadow-*` tokens (amendments G5). Not a
   component — the instruments are drawn on a canvas, which takes layers, not
   a box-shadow. */
export {
  instrumentShadowLayers, instrumentShadowColor, instrumentShadowProfile,
  readInstrumentShadowParams, hslToRgb,
  INSTRUMENT_SHADOW_DEFAULT, INSTRUMENT_SHADOW_LEVELS,
} from './instrumentShadow';
export type { InstrumentShadowParams, InstrumentShadowLayer } from './instrumentShadow';

/* The instruments' timer (2026-11-09). `Countdown` is the minimum timer the
   listening focus sheet drew as app CSS around a TrackButton; it is the
   system's now (L14.3: a pattern that recurs is a component). */
export { Countdown } from './Countdown';
export type { CountdownProps, CountdownState, CountdownSize } from './Countdown';

/* The instruments' tap and cursor (2026-11-09), both maintained here with live
   controls in Storybook. The tap is the kalimba's soft dot, now every own
   note's on all three instruments, as a pure function of the
   `--instrument-tap-*` tokens (amendments G5) plus a painter for a canvas.
   The cursor is the harp's green dot standing in for mouse and pen. */
export {
  instrumentTapAt, paintInstrumentTap, readInstrumentTapParams, instrumentTapTokenLines,
  INSTRUMENT_TAP_DEFAULT, INSTRUMENT_TAP_STOPS, INSTRUMENT_TAP_TOKENS,
} from './instrumentTap';
export type { InstrumentTapParams, InstrumentTapFrame, InstrumentTapRgb } from './instrumentTap';
export { InstrumentCursor } from './InstrumentCursor';
export type { InstrumentCursorProps } from './InstrumentCursor';
