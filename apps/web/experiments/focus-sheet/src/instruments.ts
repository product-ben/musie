/**
 * The harp's definition, assembled the way Duett does it (its instruments.ts
 * says why): from `supabase/content/instruments/*.json`, which the app's
 * migration was generated from and `sources.test.ts` holds to the
 * experiments. The samples are the app's static files under /instruments/.
 */
import sharedAnswer from '../../../../../supabase/content/instruments/answer.json';
import harp from '../../../../../supabase/content/instruments/harp.json';
import samples from '../../../../../supabase/content/instruments/samples.json';
import type { AnswerConfig, InstrumentDefinition, InstrumentFamily, InstrumentId } from '../../../src/instruments/types';

interface InstrumentFile {
  id: string;
  family: string;
  sound: Record<string, unknown>;
  answer: Record<string, unknown>;
  demo: Record<string, unknown>;
}

function definitionOf(file: InstrumentFile): InstrumentDefinition {
  const { $comment: _comment, ...shared } = sharedAnswer as Record<string, unknown>;
  const id = file.id as InstrumentId;
  return {
    id,
    family: file.family as InstrumentFamily,
    sound: file.sound,
    answer: { ...shared, ...file.answer } as unknown as AnswerConfig,
    demo: file.demo,
    samples: samples.samples
      .filter((s) => s.instrument === id)
      .map(({ file: name, path, midi, layer, bytes, sha256 }) => ({ file: name, path, midi, layer, bytes, sha256 }))
      .sort((a, b) => a.path.localeCompare(b.path)),
  };
}

export const HARP_DEFINITION: InstrumentDefinition = definitionOf(harp as InstrumentFile);
