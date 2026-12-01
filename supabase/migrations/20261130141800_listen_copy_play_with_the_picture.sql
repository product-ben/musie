-- ═══════════════════════════════════════════════════════════════════════════
-- THE CARD EXERCISES' LISTEN COPY: LOOK INWARD, AND PLAY WITH THE PICTURE
--
-- The focus sheet now shows the card full size with an effect to play with
-- (Wasser, Morphen, Farbe verrühren, Marmorieren — or „Gar nicht“), as tried in
-- the experiment /experiments/focus-sheet/ and logged in
-- apps/web/OPEN-QUESTIONS.md. The listen step's instruction says so.
--
-- Ben's wording, 2026-11-30, in the plan „Fokus-Sheet: Plan für die Umsetzung
-- in der App“: „Achte beim Hören darauf, welches Bild vor deinem inneren Auge
-- entsteht. Wenn du magst, spiele dabei mit dem Bild.“ — for both card
-- exercises (Ben: „Auch für die zweite Kartenübung“).
--
-- ── THE OLD SECOND LINES GO ───────────────────────────────────────────────
-- Freie Bahn's „Lass dich von ihnen mitnehmen …“ pointed with „ihnen“ at the
-- Klänge of the old headline, which is gone. Achtsame Pause's „Welches Bild
-- entsteht vor deinem inneren Auge?“ is now inside the headline itself.
--
-- ── ENGLISH ───────────────────────────────────────────────────────────────
-- Written here to the same meaning (CLAUDE.md 6); `mind's eye` as the
-- earlier English of this step already said it.
--
-- ── STILL PROVISIONAL, LIKE ALL CONTENT ───────────────────────────────────
-- The Mindfulness Cards spreadsheet owns this copy and may overwrite it.
--
-- ── A NEW FILE, NOT AN EDIT ───────────────────────────────────────────────
-- Rule 4: `20261007120000_listen_copy_two_states.sql` is applied and pushed.
-- `exercise_i18n` is not edited at /maintenance (CLAUDE.md 4.1 names the four
-- tables that are), so exercise copy still travels by migration.
-- ═══════════════════════════════════════════════════════════════════════════

update public.exercise_i18n
set listen_md = '## Achte beim Hören darauf, welches Bild vor deinem inneren Auge entsteht. Wenn du magst, spiele dabei mit dem Bild.'
where exercise_id in ('free-rein', 'mindfulness-cards') and locale = 'de';

update public.exercise_i18n
set listen_md = '## As you listen, notice what picture forms in your mind’s eye. If you like, play with the picture.'
where exercise_id in ('free-rein', 'mindfulness-cards') and locale = 'en';
