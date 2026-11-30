/**
 * Button — Layer 2
 * base-ui: Button (`@base-ui/react/button`).
 * APG pattern: Button.
 *
 * base-ui's Button keeps a disabled button FOCUSABLE (aria-disabled rather than
 * the native attribute where appropriate), which is the accessible behaviour a
 * native <button disabled> loses: a keyboard user can still reach the control
 * and find out why it is unavailable.
 *
 * Default target --target-primary (44px, brief §5.4). --target-guided (64px)
 * and --target-comfort (56px) are size variants (Decision 4) — they raise the
 * TARGET, not the type step.
 *
 * `size="min"` is the small rung, at --target-min (24px), and it carries a
 * condition. Layer 1 §5.4 permits 24px for inline controls in prose and card
 * controls on a fine pointer, and NEVER for a primary action — which is what a
 * CTA usually is. It exists for the case where a LABELLED button is the inline
 * control: a "change" beside a value, a dismiss inside a line of text. The
 * stylesheet bakes in the --sp-2 margin that earns 2.5.8's spacing exception,
 * the same way §7.2's min rung does, so the target cannot be made illegal by
 * placing it. Named `min` rather than `small` so the rung has the same name
 * on this component and on Icon Button.
 *
 * THE LADDERS ARE NOT IDENTICAL, ON PURPOSE (Ben, 2026-11-11, A8). Icon
 * Button has `sm` (40px, --target-sm, gap G6) and this component does not:
 * the --sp-2 block padding draws `min` about 40px tall already, so a second
 * name for that height would be a rung nobody could choose between.
 * IconButton.tsx's size note has the whole of it. Do not add `sm` here.
 *
 * ── THERE ARE NO ACCENT CTAs ANY MORE (Ben, 2026-10-05) ───────────────────
 * `accent` (then ocher) and `accent-alt` (purple) were variants of this
 * component and are deleted: "CTAs in primary, secondary and ghost — not the
 * yellow one any more". They had two call sites in the app between them and
 * `accent-alt` had none anywhere.
 *
 * That last observation generalised (2026-10-10): `accent-alt` had no call
 * sites on ANY component either, so when the purple scale was dropped the
 * variant went with it system-wide. A CTA is green now; `accent` is terracotta
 * and opt-in.
 *
 * It closes conflict B12 / open question 7 FOR THIS COMPONENT by removing the
 * subject rather than by answering it. That pair asked which accent a screen
 * should reach for, and the system never said; a button is now the way on
 * (`primary`) or it is quiet (`secondary`, `outline`, `ghost`), which is the
 * rule that was already written down in the stories — one primary per unit,
 * and it is the way on.
 *
 * The accent FAMILIES are untouched by THIS component's decision: the ones
 * that take an `accent` prop still offer both of the two that remain, and
 * TrackButton and RecordButton keep their own accent variants. Neither of
 * those is a CTA.
 */
import * as React from 'react';
import { Button as BaseButton } from '@base-ui/react/button';
import { Icon } from './Icon';
import { useMusyText } from './locale';
import type { LucideIcon } from 'lucide-react';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  /**
   * The border and the label, and nothing behind them.
   *
   * NOT THE SAME AS `secondary`, which is the one to reach for first: that
   * rung paints `--surface-raised` and sits ON the page. This one is
   * transparent, so whatever is behind it shows through — which is the point
   * when it sits on a tinted panel, over an image, or beside a card whose own
   * surface it must not be mistaken for. On a plain `--surface` page the two
   * are nearly indistinguishable and `secondary` is the better-trodden path.
   *
   * THE RESTING FILL IS THE WHOLE DIFFERENCE (Ben, 2026-10-07). The two hover
   * identically — one rule in the stylesheet carries both — so what separates
   * them is whether the control is painted when nobody is pointing at it, and
   * nothing else.
   */
  | 'outline'
  | 'ghost';

/**
 * ── `comfort` HAS NO CALL SITE, AND IS KEPT ON PURPOSE ────────────────────
 * Checked on 2026-10-13 across `apps/web` and `features/voice`: zero uses, on
 * this component and on `IconButton`, `MusicPlayer` and `RecordButton` too.
 * `guided` has two, both through ternaries.
 *
 * `accent-alt` was deleted on 2026-10-10 for exactly that — no call sites
 * anywhere — so the precedent points at deleting this as well. Ben ruled the
 * other way, and the reason is a plan rather than sentiment: **`comfort` is the
 * rung for when Musie is optimised for elderly and for children.** 56px sits
 * between the 44px default and `guided`'s 64px, which is the size a shakier or
 * smaller hand wants without the whole interface going large.
 *
 * So this is a reserved rung, not dead weight. `VoiceNote` and
 * `RadioGroupImage` are exported-and-unused on the same footing, both named in
 * BUILD-PLAN for a phase that has not arrived.
 *
 * NOTE WHAT CANNOT GO WITH IT. `--target-comfort` the TOKEN is load-bearing
 * whatever happens to this variant: `guided`'s multi-line height is
 * `calc(var(--target-comfort) * 2)` — "two comfort rows, derived, not picked" —
 * and two further rules in `musy-components.css` use it directly. Deleting the
 * variant would be three CSS rules, never the token.
 *
 * ── `primary` AT `min`: ONE EXCEPTION — Ben, 2026-11-30 ──────────────────
 * A primary is a page's main way on and takes the primary rung. The one place
 * it may be `min` is beside an instrument or a picture — the focus sheet's
 * bottom row, where „Bereit zum Reflektieren?“ must not take room from what
 * is being played with or looked at.
 */
export type ButtonSize = 'min' | 'primary' | 'comfort' | 'guided';

/**
 * Where the label sits on the inline axis.
 *
 * `start`, not `left`: the system is built for German as well as English and
 * must mirror in RTL without a second rule, so this follows the same logical
 * axis as every other declaration in the stylesheet.
 */
export type ButtonAlign = 'center' | 'start';

export interface ButtonProps
  extends Omit<React.ComponentPropsWithoutRef<typeof BaseButton>, 'className'> {
  children: React.ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Leading icon only. A trailing icon means "this opens something else",
   *  which is a different component. */
  leadingIcon?: LucideIcon;
  loading?: boolean;
  /** Announced while loading. Defaults to the locale catalogue's word. */
  loadingLabel?: string;
  /** Fill the inline axis. A layout decision, so the consumer opts in. */
  block?: boolean;
  /**
   * Label alignment. `center` by default, which is what a CTA standing on its
   * own wants.
   *
   * `start` exists for a STACK of full-width buttons — a nav drawer's rows,
   * say — where five centred strings do not form a readable column. It is a
   * layout decision about the group, so like `block` the consumer opts in.
   *
   * Pairs with `block`: alignment only shows once the button is wider than its
   * label.
   */
  align?: ButtonAlign;
  /** Allow the label to wrap to two lines instead of overflowing. German
   *  compounds at 393px need this more often than English does. */
  wrap?: boolean;
  className?: string;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  function Button({
    children, variant = 'primary', size = 'primary', leadingIcon,
    loading = false, loadingLabel, block = false, wrap = false,
    align = 'center', disabled, className, ...rest
  }, ref) {
    const t = useMusyText();
    return (
      <BaseButton
        {...rest}
        ref={ref}
        className={[
          'musy-btn', `musy-btn--${variant}`,
          size !== 'primary' ? `musy-btn--${size}` : '',
          block ? 'musy-btn--block' : '',
          wrap ? 'musy-btn--wrap' : '',
          align !== 'center' ? `musy-btn--align-${align}` : '',
          className ?? '',
        ].filter(Boolean).join(' ')}
        aria-busy={loading || undefined}
        data-loading={loading ? '' : undefined}
        disabled={disabled || loading}
      >
        {leadingIcon && <Icon glyph={leadingIcon} size={size === 'min' ? 'sm' : 'md'} inline />}
        <span className="musy-btn__label">{children}</span>
        {loading && <span className="musy-spinner" aria-hidden="true" />}
        {loading && <span className="musy-sr-only" role="status">{loadingLabel ?? t.loading}</span>}
      </BaseButton>
    );
  }
);
