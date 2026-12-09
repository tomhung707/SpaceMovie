---
name: sound-design
description: Design, catalogue, audition and mix reusable sound effects for Animation Studio and TomHưng HD-2D films. Use for prop signatures, surface foley, ambience beds, cue placement, media intake or commercial-use provenance.
---

# Sound design

1. Read the scene brief and search `assets/audio.registry.json` by `libraryGroup`, `tags` and `id`. Prefer the registered sound that best fits the action and preserve the meaning of existing IDs.
2. In the brief, use `audioCues.surface` for motion footsteps, `audioCues.ambience` for a bed and `audioCues.cinematicSfx` for an intentional one-shot. A one-shot entry needs the registered `id` and local `frame`. Add pan or distance when the perspective matters. Use aligned voice time for spoken timing.
3. Add new files only for a sound the scene needs. Prefer original procedural audio or CC0. Verify a commercial license on the specific recording or pack before reuse. Store the creator, source, license, credit, original filename, acquisition URL and source SHA-256 for imports. Keep samples with synchronization-only terms out of any redistributable library. Record the intended use in tags and notes.
4. Register each physical take under a stable ID and attach alternatives to the parent via `variantIds`. Keep the takes on the same surface and match their perceived level and attack. Cinematic mixing seeds the first take from the shot and rotates through alternatives. Choose a named `reverbPreset` on an SFX entry when it consistently needs the same acoustic space.
5. Build and audit with `scripts/audio/sound_library.py`. Check the reported decoded PCM hashes for duplicates and the spectrum, loop and level in context. Render a short cue comparison through the existing cinematic mixer and listen on headphones and speakers before locking the sound. Keep source copies, generated WAVs and previews outside Git.

For the TomHưng compass, use `tomhung-compass-click` for physical handling, `tomhung-compass-activate` when the needle settles on a meaningful direction, and `tomhung-compass-anomaly` when it detects a spatial anomaly. Select one state per beat. Align the initial brass tick to the prop, and reserve the shared D5–A5 motif for cues involving the compass.

See [the audio workflow](../../README.md#phase-6b-sound-library) for build commands and [the Phase 6B report](../../../../scripts/audio/PHASE6B_SOUND_LIBRARY_REPORT.md) for sources and benchmarks.
