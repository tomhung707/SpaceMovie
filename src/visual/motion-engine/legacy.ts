// ORIGINAL-INTERNAL adapter for existing cosmic briefs.
import type { CosmicBodySpec } from '../../../contracts/brief.schema.ts';
import { MotionSceneSpecSchema, type MotionObjectKind, type MotionSceneSpec } from '../../../contracts/motion.schema.ts';
import type { CompiledShot } from '../../../contracts/timeline.schema.ts';
import { cameraScale, cameraTransform } from '../motions/pose.ts';

const legacyKinds: Record<CosmicBodySpec['kind'], MotionObjectKind> = {
  star: 'sun', planet: 'earth', 'ringed-planet': 'saturn', moon: 'moon', comet: 'asteroid',
  probe: 'guide-probe-v1', 'black-hole': 'black-hole', 'orbit-ring': 'orbit-ring',
};

export function legacyMotionScene(shot: CompiledShot, width: number, height: number): MotionSceneSpec {
  const scene = shot.cosmicScene;
  const bodies = scene?.bodies?.length ? scene.bodies : [
    { id: 'earth', label: 'Trái Đất', kind: 'planet', color: '#2F84C5', radiusPct: 23 },
  ] satisfies CosmicBodySpec[];
  const portrait = height > width;
  const endFrame = Math.max(1, shot.localDurationFrames - 1);
  const center = { x: width / 2, y: height / 2 };
  const fit = Math.min(width, height);
  const spread = Math.min(bodies.length - 1, 5);
  const objects: unknown[] = bodies.map((body, index) => {
    const fraction = (index - spread / 2) / Math.max(1, spread);
    const kind = body.kind === 'planet' && (body.id === 'venus' || body.id === 'mercury' || body.id === 'marble')
      ? body.id : legacyKinds[body.kind];
    const baseRadius = Math.min(body.radiusPct / 100, bodies.length > 3 ? .116 : .27) * fit;
    return {
      id: body.id, kind, label: body.label.slice(0, 60), color: body.color, secondaryColor: body.secondaryColor,
      baseRadius,
      position: {
        x: center.x + (portrait ? fraction * fit * .42 : fraction * width * .61),
        y: center.y + (portrait ? fraction * height * .32 - height * .025 : height * .055),
      },
      ...(body.orbitPct && {
        orbit: {
          centerObjectId: bodies.find(({ kind }) => kind === 'star')?.id,
          center, radiusX: body.orbitPct * fit / 120, radiusY: body.orbitPct * fit / 230,
          startDeg: body.phaseDeg ?? -26, angularSpeedDegPerSec: 14, trailLength: 14,
        },
      }),
    };
  });
  if (scene?.showGuideProbe && !bodies.some((body) => body.kind === 'probe')) objects.push({
    id: 'legacy-guide', kind: 'guide-probe-v1', layerId: 'foreground',
    position: { x: width * .22, y: height * (portrait ? .64 : .72) }, baseRadius: fit * .048,
    probeStates: [{ frame: 0, pose: 'inspect', lookAtObjectId: bodies[0].id }],
  });
  const lastCamera = cameraTransform(shot.camera, endFrame, shot.localDurationFrames, shot.seed);
  return MotionSceneSpecSchema.parse({
    objects,
    cameraTrack: [
      { frame: 0, ...center, zoom: cameraScale(shot.camera, 0, shot.localDurationFrames) },
      { frame: endFrame, x: center.x - lastCamera.translateX, y: center.y - lastCamera.translateY,
        zoom: lastCamera.scale },
    ],
    notToScaleLabel: scene?.notToScaleLabel?.slice(0, 60),
    textCues: [
      ...(scene?.headline ? [{
        id: 'legacy-title', text: scene.headline, subtext: scene.sublabel, role: 'title',
        x: center.x, y: height * .16, fontSize: portrait ? 57 : 68, startFrame: 0, endFrame: shot.localDurationFrames,
      }] : []),
      ...(scene?.metricValue ? [{
        id: 'legacy-metric', text: [scene.metricValue, scene.metricUnit].filter(Boolean).join(' '), role: 'metric',
        x: center.x, y: height * (portrait ? .65 : .78), fontSize: 51, startFrame: 0, endFrame: shot.localDurationFrames,
      }] : []),
    ],
  });
}
