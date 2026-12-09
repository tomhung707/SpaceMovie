import type { RemotionCaption, VoManifest } from '../../contracts/audio.schema.ts';
import { BriefSchema, type Brief } from '../../contracts/brief.schema.ts';
import {
  StoryboardSchema,
  type Storyboard,
  type StoryboardShot,
} from '../../contracts/storyboard.schema.ts';
import { durationMsToFrames, frameToMs } from '../../contracts/timebase.ts';

function pickOptionalFields(shot: Brief['shots'][number]) {
  return {
    ...(shot.chapterId ? { chapterId: shot.chapterId } : {}),
    ...(shot.chapterTitle ? { chapterTitle: shot.chapterTitle } : {}),
    ...(shot.sceneId ? { sceneId: shot.sceneId } : {}),
    ...(shot.narrativePurpose ? { narrativePurpose: shot.narrativePurpose } : {}),
    ...(shot.durationConstraints ? { durationConstraints: shot.durationConstraints } : {}),
    ...(shot.silent !== undefined ? { silent: shot.silent } : {}),
    ...(shot.characters ? { characters: shot.characters } : {}),
    ...(shot.props ? { props: shot.props } : {}),
    ...(shot.interaction ? { interaction: shot.interaction } : {}),
    ...(shot.lighting ? { lighting: shot.lighting } : {}),
    ...(shot.vfx ? { vfx: shot.vfx } : {}),
    ...(shot.audioCues ? { audioCues: shot.audioCues } : {}),
    ...(shot.entryState ? { entryState: shot.entryState } : {}),
    ...(shot.exitState ? { exitState: shot.exitState } : {}),
    ...(shot.speakerId ? { speakerId: shot.speakerId } : {}),
    ...(shot.role ? { role: shot.role } : {}),
  };
}

/**
 * Converts Brief JSON (and optional authoritative VoManifest) into a Storyboard.
 *
 * Audio time is strictly authoritative when `voManifest` is provided and
 * `brief.timingSource === 'aligned-vo'` for spoken shots. Silent/non-dialogue shots
 * use explicit brief duration constraints cleanly without fabricating VO captions.
 */
export function buildStoryboard(rawBrief: Brief, voManifest?: VoManifest): Storyboard {
  const brief = BriefSchema.parse(rawBrief);

  if (brief.timingSource === 'aligned-vo' && !voManifest) {
    throw new Error(
      `Brief "${brief.id}" declares timingSource="aligned-vo" but no VoManifest was provided.`,
    );
  }

  if (voManifest && voManifest.briefId !== brief.id) {
    throw new Error(
      `VoManifest briefId "${voManifest.briefId}" does not match Brief id "${brief.id}".`,
    );
  }

  const utteranceByShot = new Map(
    (voManifest?.utterances ?? []).map((u) => [u.shotId, u]),
  );

  const shots: StoryboardShot[] = brief.shots.map((shot, index) => {
    const fps = brief.fps;
    const padStartFrames = shot.padStartFrames ?? 0;
    const padEndFrames = shot.padEndFrames ?? 0;
    const extra = pickOptionalFields(shot);

    if (brief.timingSource === 'aligned-vo') {
      const utterance = utteranceByShot.get(shot.id);
      const isSilentShot = Boolean(shot.silent) || !shot.dialogueText?.trim();

      if (!utterance) {
        if (!isSilentShot) {
          throw new Error(
            `Missing VoUtterance for spoken shot "${shot.id}" while timingSource="aligned-vo".`,
          );
        }

        const durationFrames =
          shot.durationFrames ??
          shot.durationConstraints?.targetFrames ??
          shot.minDurationFrames;

        if (!durationFrames) {
          throw new Error(
            `Silent shot "${shot.id}" missing durationFrames / durationConstraints.targetFrames / minDurationFrames.`,
          );
        }

        return {
          id: shot.id,
          index,
          ...extra,
          durationFrames,
          durationSource: 'brief-manual',
          padStartFrames,
          padEndFrames,
          background: shot.background,
          character: shot.character,
          motion: shot.motion,
          expression: shot.expression,
          camera: shot.camera,
          transitionIn: shot.transitionIn,
          dialogueText: shot.dialogueText,
          voiceId: shot.voiceId,
          captions: [],
          manualEvents: shot.events,
        };
      }

      const voFrames = durationMsToFrames(utterance.durationMs, fps);
      const rawTotal = voFrames + padStartFrames + padEndFrames;
      const minConstraint = shot.durationConstraints?.minFrames ?? shot.minDurationFrames ?? 1;
      const maxConstraint = shot.durationConstraints?.maxFrames;
      const bounded = maxConstraint ? Math.min(maxConstraint, Math.max(minConstraint, rawTotal)) : Math.max(minConstraint, rawTotal);
      const durationFrames = bounded;

      const padStartMs = frameToMs(padStartFrames, fps);
      const captions: RemotionCaption[] = utterance.captions.map((c) => ({
        ...c,
        startMs: c.startMs + padStartMs,
        endMs: c.endMs + padStartMs,
        timestampMs: c.timestampMs !== null ? c.timestampMs + padStartMs : null,
      }));

      return {
        id: shot.id,
        index,
        ...extra,
        durationFrames,
        durationSource: 'audio-vo',
        padStartFrames,
        padEndFrames,
        background: shot.background,
        character: shot.character,
        motion: shot.motion,
        expression: shot.expression,
        camera: shot.camera,
        transitionIn: shot.transitionIn,
        dialogueText: shot.dialogueText ?? utterance.text,
        voiceId: shot.voiceId ?? utterance.voiceId,
        speakerId: shot.speakerId ?? utterance.speakerId,
        role: shot.role ?? utterance.role,
        voPath: utterance.audioPath,
        captions,
        manualEvents: shot.events,
      };
    }

    // Synthetic timing path (must never claim aligned-vo)
    const durationFrames = shot.durationFrames!;
    const captions: RemotionCaption[] = shot.caption.map((w) => {
      const startMs = frameToMs(w.startFrame, fps);
      const endMs = Math.max(startMs + 1, frameToMs(w.endFrame, fps));
      return {
        text: w.text,
        startMs,
        endMs,
        timestampMs: startMs,
        confidence: null,
      };
    });

    return {
      id: shot.id,
      index,
      ...extra,
      durationFrames,
      durationSource: 'brief-manual',
      padStartFrames,
      padEndFrames,
      background: shot.background,
      character: shot.character,
      motion: shot.motion,
      expression: shot.expression,
      camera: shot.camera,
      transitionIn: shot.transitionIn,
      dialogueText: shot.dialogueText,
      voiceId: shot.voiceId,
      captions,
      manualEvents: shot.events,
    };
  });

  return StoryboardSchema.parse({
    schemaVersion: '2.0',
    briefId: brief.id,
    title: brief.title,
    width: brief.width,
    height: brief.height,
    fps: brief.fps,
    seed: brief.seed,
    style: brief.style,
    timingSource: brief.timingSource,
    captionStyle: brief.caption,
    ...(brief.captionMode ? { captionMode: brief.captionMode } : {}),
    ...(brief.qualityProfile ? { qualityProfile: brief.qualityProfile } : {}),
    ...(brief.showProgressBar !== undefined ? { showProgressBar: brief.showProgressBar } : {}),
    ...(brief.showTitleBanner !== undefined ? { showTitleBanner: brief.showTitleBanner } : {}),
    shots,
  });
}
