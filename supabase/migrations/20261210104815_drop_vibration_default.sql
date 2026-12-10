-- ═══ „INSTRUMENT SPÜREN“ IS NO CHOICE ANY MORE: THE COLUMN GOES ════════════
-- Ben, 2026-12-08: the switch „Instrument spüren“ „muss immer an sein, und
-- sollte nicht mehr auswählbar sein“, and then „bitte aufräumen“. The app
-- tells the engine `true` and no longer reads this column
-- (`apps/web/src/lib/content.ts`), and the exercise config no longer has a
-- `vibrationDefault` or a `vibration_switch` feature. The column described a
-- switch that no longer exists. It was `true` for all three instruments,
-- locally and on hosted.
--
-- ── SHIPPED IN THE SAME PULL REQUEST AS THE APP, ON PURPOSE ───────────────
-- `db-push.yml` applies this about 30 seconds after the merge, most likely
-- before Cloudflare serves the new bundle. Until it does, the OLD bundle's
-- exercise query embeds `exercise_instruments(…, vibration_default)`, and
-- PostgREST answers a missing column with an error, so loading exercises
-- fails in that window and in any tab left open from before, until it is
-- reloaded. Ben weighed that against a second pull request and chose one
-- (2026-12-10, „B passt“). `exercise_tracks` and `exercises.needs_cards`
-- went the other way: reads gone 2026-11-20, dropped 2026-11-23.
--
-- ── ACCESS: NOTHING TO GRANT ──────────────────────────────────────────────
-- `exercise_instruments` is granted TABLE-WIDE (`20261109100000`): select to
-- authenticated, the four verbs to service_role. No column grant names this
-- column, no view or function reads it, so the drop takes nothing else with it.

alter table public.exercise_instruments drop column vibration_default;

comment on table public.exercise_instruments is
  'Which instrument an instruments exercise is played on, and what Zusammenspiel '
  'starts at. One row per exercise of kind instruments. Vibration is no setting: '
  'always on since 2026-12-08.';
