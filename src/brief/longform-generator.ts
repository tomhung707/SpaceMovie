import { BriefSchema, type Brief } from '../../contracts/brief.schema.ts';
import {
  LongformFilmSchema,
  type LongformFilm,
} from '../../contracts/longform.schema.ts';
import {
  StoryBibleSchema,
  type StoryBible,
} from '../../contracts/story-bible.schema.ts';

/**
 * Deterministically lowers a hierarchical StoryBible + LongformFilm (Film -> Chapter ->
 * Scene -> Shot -> Beat) into a standard Brief v2.0 compatible with the Timeline Compiler.
 * Does NOT ask LLMs to write per-shot React code.
 */
export function lowerLongformToBrief(
  rawFilm: LongformFilm,
  rawBible: StoryBible,
): Brief {
  const film = LongformFilmSchema.parse(rawFilm);
  const bible = StoryBibleSchema.parse(rawBible);

  const locationMap = new Map(bible.locations.map((loc) => [loc.id, loc]));
  const charMap = new Map(bible.characterIdentities.map((c) => [c.id, c]));

  const shots: Brief['shots'] = [];
  let isFirst = true;

  for (const chapter of film.chapters) {
    for (const scene of chapter.scenes) {
      const location = locationMap.get(scene.locationId);
      if (!location) {
        throw new Error(
          `Scene "${scene.id}" references location "${scene.locationId}" missing from StoryBible "${bible.filmId}".`,
        );
      }

      for (const s of scene.shots) {
        const primaryChar = charMap.get(s.character);
        const voiceId = s.voiceId ?? primaryChar?.voiceId ?? bible.audioMotifs.narratorVoiceId;
        const transitionIn = isFirst
          ? { type: 'cut' as const, overlapFrames: 0 }
          : s.transitionIn;

        const targetFrames =
          s.durationConstraints.targetFrames ??
          s.durationConstraints.minFrames ??
          90;

        const smartEditing = Boolean(s.editing?.trimVoSilence);
        const keepMinFrames =
          s.durationConstraints.minFrames && (!smartEditing || s.editing?.intentionalHoldReason);

        shots.push({
          id: s.id,
          chapterId: chapter.id,
          chapterTitle: chapter.title,
          sceneId: scene.id,
          narrativePurpose: s.narrativePurpose,
          ...(s.silent || !s.dialogueText?.trim() || film.timingSource === 'synthetic'
            ? { durationFrames: targetFrames }
            : {}),
          ...(keepMinFrames
            ? { minDurationFrames: s.durationConstraints.minFrames }
            : {}),
          durationConstraints: s.durationConstraints,
          padStartFrames: s.padStartFrames,
          padEndFrames: s.padEndFrames,
          silent: s.silent,
          ...(s.editing ? { editing: s.editing } : {}),
          background: s.background || location.backgroundId,
          character: s.character,
          motion: s.motion,
          expression: s.expression,
          ...(s.characters ? { characters: s.characters } : {}),
          ...(s.props ? { props: s.props } : {}),
          ...(s.interaction ? { interaction: s.interaction } : {}),
          lighting: s.lighting,
          vfx: s.vfx,
          audioCues: {
            ...(s.audioCues ?? {}),
            ...(s.audioCues?.ambience ? {} : location.ambienceId ? { ambience: location.ambienceId } : {}),
          },
          entryState: s.entryState,
          exitState: s.exitState,
          camera: s.camera,
          transitionIn,
          ...(s.dialogueText ? { dialogueText: s.dialogueText } : {}),
          ...(voiceId ? { voiceId } : {}),
          ...(s.speakerId ? { speakerId: s.speakerId } : {}),
          ...(s.role ? { role: s.role } : {}),
          caption: [],
          events: [],
        });

        isFirst = false;
      }
    }
  }

  return BriefSchema.parse({
    schemaVersion: '2.0',
    id: film.id,
    title: film.title,
    width: film.width,
    height: film.height,
    fps: film.fps,
    seed: film.seed,
    style: film.style,
    timingSource: film.timingSource,
    caption: film.caption,
    captionMode: film.captionMode,
    qualityProfile: film.qualityProfile,
    showProgressBar: false,
    showTitleBanner: false,
    shots,
  });
}
