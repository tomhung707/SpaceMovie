# LLM Long-Form Story & Shot Prompt Template

Use this compact structured schema prompt (paired with `StoryBible` + compact registry ID list, **never** dumping the entire codebase) to generate a multi-chapter `LongformFilm` JSON (`Film -> Chapter -> Scene -> Shot -> Beat`):

```markdown
You are scripting an original Vietnamese 16:9 HD-2D Pixel Art animated story.

## Compact Context
- Film Title & Theme: <title / mystery / folklore premise>
- Allowed StylePack: `cinematic-pixel-v1`
- Registered Characters: `traveler`, `villager`, `gatekeeper`, `mysterious`
- Registered Environments: `ancient-village` (dirt), `forest` (grass), `inn` (wood), `ancient-ruins` (stone)
- Registered Props: `lantern`, `table-chair`, `wooden-door`, `barrel`, `book`, `key`, `signpost`, `foliage-rock`, `chest`, `window`
- Registered Motions: `idle`, `walk`, `run`, `turn`, `sit`, `reach`, `pick-up`, `carry`, `open-door`, `place-object`, `look-around`, `shock`
- Registered Cameras: `wide`, `medium`, `close-up`, `insert`, `tracking`, `push`, `pull`, `pan-left`, `pan-right`, `reveal`, `ots`
- Registered Lighting: `daylight`, `sunset`, `night`, `lantern`, `candlelight`, `moonlight`, `storm`
- Registered VFX: `rain`, `fog`, `smoke`, `fire`, `dust`, `fireflies`, `wind`

## Rules
1. Return pure JSON matching `StoryBibleSchema` and `LongformFilmSchema`. Do NOT write React/TypeScript code.
2. Include silent atmospheric shots (`silent: true`) between narration beats so pacing breathes.
3. Whenever a shot references a prop action (`open-door`, `pick-up`, `place-object`), set `interaction: { actorId, targetPropId, anchor, action }`.
4. Track `entryState` and `exitState` consistently across adjacent shots (e.g. holding unlit lantern -> lighting lantern -> carrying lit lantern into inn).
```
