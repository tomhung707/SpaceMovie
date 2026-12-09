// ORIGINAL-INTERNAL deterministic SVG renderer for Cosmic Motion.
import React, { useId } from 'react';
import type { ContinuousTransition, MotionObjectKind, MotionTheme, MotionVec2 } from '../../../contracts/motion.schema.ts';
import type { VisualStageProps } from '../../../contracts/visual.types.ts';
import { artworkSeed, MorphArtwork, OriginalAssetSpecimenSvg } from './artwork.tsx';
import { applyAffine, layerTransform, svgMatrix, worldToScreen } from './camera.ts';
import { legacyMotionScene } from './legacy.ts';
import { lerp, mulberry32, segmentProgress } from './math.ts';
import { activeProbeState, evaluateMotionScene, worldToObject, type EvaluatedMotionScene, type EvaluatedObject } from './scene-graph.ts';
import { MotionTransition, transitionSceneState } from './transitions.tsx';
import { KineticText } from './typography.tsx';

export { OriginalAssetSpecimenSvg };

type SceneObject = EvaluatedObject & { next?: EvaluatedObject; transitionMix?: number };
type StageProps = VisualStageProps & { width: number; height: number };
type FrameScene = { shot: StageProps['shot']; local: number; state: EvaluatedMotionScene };
const massKinds = new Set<MotionObjectKind>(['earth', 'sun', 'saturn', 'venus', 'mercury', 'black-hole', 'moon', 'marble', 'asteroid']);

function resolveTheme(state: EvaluatedMotionScene, style: StageProps['stylePack']): MotionTheme {
  const { ink, paper, ground, secondary, accent, muted } = style.palette;
  return {
    backgroundTop: ink, backgroundBottom: ground, nebulaTint: paper, primary: secondary, accent,
    coral: '#F3978F', mint: '#79DBBA', ink: style.captionDefaults.color, muted,
    ...state.theme,
  };
}

function Atmosphere({ state, theme, id, seed }: { state: EvaluatedMotionScene; theme: MotionTheme; id: string; seed: number }) {
  const { width, height } = state.viewport;
  const starLayer = state.layers.find(({ id }) => id === 'stars');
  const nebulaLayer = state.layers.find(({ id }) => id === 'nebula');
  const random = mulberry32(seed);
  const href = (suffix: string) => `url(#${id}-${suffix})`;
  return <g aria-hidden="true">
    <defs>
      <linearGradient id={`${id}-sky`} x1="0" x2=".87" y1="0" y2="1">
        <stop stopColor={theme.backgroundTop} /><stop offset=".67" stopColor={theme.backgroundBottom} />
        <stop offset="1" stopColor={theme.backgroundTop} />
      </linearGradient>
      <radialGradient id={`${id}-haze`}>
        <stop stopColor={theme.nebulaTint} stopOpacity=".89" />
        <stop offset=".46" stopColor={theme.nebulaTint} stopOpacity=".48" /><stop offset="1" stopColor={theme.nebulaTint} stopOpacity="0" />
      </radialGradient>
      <radialGradient id={`${id}-dusk`}>
        <stop stopColor={theme.accent} stopOpacity=".17" />
        <stop offset="1" stopColor={theme.accent} stopOpacity="0" />
      </radialGradient>
      <radialGradient id={`${id}-vignette`} r=".71">
        <stop offset=".49" stopColor={theme.backgroundTop} stopOpacity="0" />
        <stop offset="1" stopColor={theme.backgroundTop} stopOpacity=".58" />
      </radialGradient>
    </defs>
    <rect width={width} height={height} fill={href('sky')} />
    <g transform={svgMatrix(layerTransform(state.camera, nebulaLayer?.depth ?? .42, width, height))} opacity={nebulaLayer?.opacity ?? .9}
      style={{ mixBlendMode: nebulaLayer?.blendMode === 'lighter' ? 'plus-lighter' : nebulaLayer?.blendMode }}>
      <ellipse cx={width * .57} cy={height * .49} rx={width * .88} ry={height * .49} fill={href('haze')}
        transform={`rotate(-28 ${width * .57} ${height * .49})`} />
      <ellipse cx={width * .22} cy={height * .39} rx={width * .60} ry={height * .53} fill={href('dusk')} />
      {[0, 1, 2, 3, 4].map((index) => <path key={index} fill="none" stroke={theme.primary} strokeWidth={height * (.009 + index * .006)}
        opacity={.035 - index * .004}
        d={`M${-width * .3} ${height * (.82 - index * .026)}C${width * .29} ${height * (.44 - index * .03)} ${width * .56} ${height * (.73 - index * .04)} ${width * 1.27} ${height * (.21 - index * .05)}`} />)}
    </g>
    <g transform={svgMatrix(layerTransform(state.camera, starLayer?.depth ?? .16, width, height))} opacity={starLayer?.opacity ?? 1}
      style={{ mixBlendMode: starLayer?.blendMode === 'lighter' ? 'plus-lighter' : starLayer?.blendMode }}>
      {Array.from({ length: 275 }, (_, i) => {
        const x = (random() * 2.12 - .56) * width;
        const y = (random() * 2.12 - .56) * height;
        const radius = .65 + random() * 1.65;
        const light = i % 17 === 0;
        const color = i % 7 === 0 ? theme.accent : i % 4 === 0 ? theme.primary : theme.ink;
        const opacity = .18 + random() * .54;
        return light ? <g key={i} transform={`translate(${x} ${y})`} stroke={color} fill={color} opacity={opacity}>
          <path d="M-7 0H7M0 -7V7" strokeWidth=".8" /><circle r={radius * 1.26} />
        </g> : <circle key={i} cx={x} cy={y} r={radius} fill={color} opacity={opacity} />;
      })}
    </g>
    <rect width={width} height={height} fill={href('vignette')} />
  </g>;
}

function ObjectDrawing({ object, state, id, fps, opacity = 1 }: {
  object: SceneObject; state: EvaluatedMotionScene; id: string; fps: number; opacity?: number;
}) {
  const { width, height } = state.viewport;
  const { spec, layer, matrix, depth, trail, next } = object;
  if (object.opacity * layer.opacity * opacity <= 0) return null;
  const cameraMatrix = layerTransform(state.camera, depth, width, height);
  const artScale = spec.baseRadius / 100;
  const toArt = (point: MotionVec2) => {
    const local = worldToObject(matrix, worldToObject(cameraMatrix, point));
    return { x: local.x / artScale, y: local.y / artScale };
  };
  const targetPoint = (target: EvaluatedObject, offset: MotionVec2 = { x: 0, y: 0 }) =>
    toArt(worldToScreen(state.camera, applyAffine(target.matrix, offset), target.depth, width, height));
  const probe = activeProbeState(spec, object.frame);
  const targetId = probe?.lookAtObjectId ?? spec.targetObjectId;
  const target = targetId ? state.objectsMap.get(targetId) : undefined;
  const masses = spec.kind === 'gravity-grid' ? Array.from(state.objectsMap.values()).filter(({ spec }) => massKinds.has(spec.kind))
    .map((mass) => ({
      center: targetPoint(mass),
      radius: mass.spec.baseRadius * Math.hypot(mass.matrix[0], mass.matrix[1]) * state.camera.zoom ** mass.depth
        / Math.max(.001, artScale * Math.hypot(matrix[0], matrix[1]) * state.camera.zoom ** depth),
    })) : undefined;
  const nextMix = object.transitionMix ?? 0;
  const crossKind = next && next.spec.kind !== spec.kind;
  // The same object ID seeds geometry across all shots and renderer instances.
  const seed = artworkSeed(spec.id);
  const attrs = {
    kind: spec.kind, spec, seconds: object.seconds, frame: object.frame, fps, seed,
    emitProgress: object.emitProgress, masses, target: target ? targetPoint(target, probe?.lookOffset) : undefined,
  };
  const artChanged = next && (next.spec.color !== spec.color || next.spec.secondaryColor !== spec.secondaryColor
    || next.spec.accentColor !== spec.accentColor || next.spec.variant !== spec.variant
    || JSON.stringify(next.spec.metadata) !== JSON.stringify(spec.metadata)
    || spec.kind === 'guide-probe-v1' && JSON.stringify(next.spec.probeStates) !== JSON.stringify(spec.probeStates));
  const smoothTarget = trail.length && next?.trail.length
    ? trail.map((p, index) => next.trail[index] ? {
      x: lerp(p.x, next.trail[index].x, nextMix), y: lerp(p.y, next.trail[index].y, nextMix),
    } : p)
    : trail;
  const points = [object.position, ...smoothTarget];
  return <g data-motion-object={spec.id} data-motion-kind={spec.kind}
    transform={svgMatrix(cameraMatrix)} opacity={object.opacity * layer.opacity * opacity}
    style={{ mixBlendMode: layer.blendMode === 'lighter' ? 'plus-lighter' : layer.blendMode }}>
    {points.slice(1).map((point, index) => <line key={index} x1={point.x} y1={point.y}
      x2={points[index].x} y2={points[index].y} opacity={.68 * (1 - index / points.length)}
      stroke={spec.accentColor ?? spec.color ?? '#A6F9EB'} strokeWidth={Math.max(1, spec.baseRadius * .03 * (1 - index / points.length))}
      strokeLinecap="round" />)}
    <g transform={svgMatrix(matrix)}>
      <g transform={`scale(${artScale})`}>
        {crossKind
          ? <MorphArtwork id={id} {...attrs} targetKind={next.spec.kind} targetSpec={next.spec} progress={nextMix} />
          : <>
            <g opacity={artChanged ? 1 - nextMix : undefined}>
              <MorphArtwork id={id} {...attrs} targetKind={spec.morphTargetKind} progress={object.morphProgress} />
            </g>
            {artChanged && <g opacity={nextMix}>
              <MorphArtwork id={`${id}-new`} {...attrs} spec={next.spec} frame={next.frame}
                targetKind={next.spec.morphTargetKind} progress={next.morphProgress} />
            </g>}
          </>}
      </g>
    </g>
  </g>;
}

function sceneLayers(frameScene: FrameScene, stylePack: StageProps['stylePack'], id: string, fps: number, seed: number) {
  const { state, shot, local } = frameScene;
  const theme = resolveTheme(state, stylePack);
  const { width, height } = state.viewport;
  const scaleLabel = shot.motionScene?.notToScaleLabel;
  return {
    background: <Atmosphere state={state} theme={theme} id={id} seed={seed} />,
    world: state.objectsOrdered.map((object, i) => <ObjectDrawing key={object.spec.id} object={object} state={state} id={`${id}-object-${i}`} fps={fps} />),
    text: <g>
      {(shot.motionScene?.textCues ?? []).map((cue, i) => <KineticText key={cue.id} id={`${id}-text-${i}`}
        cue={cue} frame={local} fps={fps} scene={state} color={theme.ink} accent={theme.accent}
        fontFamily={stylePack.captionDefaults.fontFamily}
        outline={{ color: stylePack.captionDefaults.outline, width: stylePack.captionDefaults.outlineWidth }} />)}
      {scaleLabel && <text x={width * (height > width ? .075 : .06)} y={height * (height > width ? .715 : .845)}
        fill={theme.muted} stroke={stylePack.captionDefaults.outline} strokeWidth="3" strokeLinejoin="round" paintOrder="stroke fill"
        fontFamily={stylePack.captionDefaults.fontFamily} fontSize={Math.min(width, height) * .022}>{scaleLabel}</text>}
    </g>,
  };
}

export function CosmicMotionStage(props: StageProps) {
  const { timeline, shot, localFrame, fps, width, height, stylePack } = props;
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const globalFrame = props.globalFrame ?? shot.globalStartFrame + localFrame;
  const adapted = (source: StageProps['shot']) => source.motionScene ? source
    : { ...source, motionScene: legacyMotionScene(source, width, height) };
  const incomingShot = adapted(shot);
  const previous = props.prevShot ?? timeline?.shots[shot.index - 1];
  const authored = shot.motionScene?.transition;
  const transitionType = shot.transitionIn.type;
  const type = transitionType === 'cut' ? 'none' : transitionType === 'fade' ? 'match-cut'
    : transitionType === 'slide' || transitionType === 'wipe' ? 'layer-occlusion' : transitionType;
  const transition: ContinuousTransition = authored ?? { type, overlapFrames: shot.transitionIn.overlapFrames };
  const available = previous ? Math.max(0, previous.globalEndFrame - shot.globalStartFrame) : 0;
  const overlap = Math.min(available || transition.overlapFrames, transition.overlapFrames || available);
  const external = props.prevShot && props.transitionProgress !== undefined;
  const progress = external ? props.transitionProgress! : overlap > 0 ? segmentProgress(localFrame + 1, 0, overlap + 1) : 1;
  const isOverlap = !!previous && transition.type !== 'none' && progress < 1 && (external || (localFrame >= 0 && localFrame < overlap));
  const frameScene = (source: StageProps['shot'], local: number): FrameScene => ({
    shot: source, local,
    state: evaluateMotionScene(timeline, source, local, globalFrame, fps, width, height, { blendCameraOverlap: false }),
  });
  const incoming = frameScene(incomingShot, localFrame);
  const backgroundSeed = artworkSeed(timeline?.briefId ?? 'cosmic-motion');
  if (!isOverlap || !previous) {
    const layers = sceneLayers(incoming, stylePack, id, fps, backgroundSeed);
    return <g data-cosmic-motion="1">{layers.background}{layers.world}{layers.text}</g>;
  }
  const outgoing = frameScene(adapted(previous), props.prevShot && props.prevLocalFrame !== undefined
    ? props.prevLocalFrame : Math.max(0, Math.min(previous.localDurationFrames - 1, globalFrame - previous.globalStartFrame)));
  if (progress <= 0) {
    const layers = sceneLayers(outgoing, stylePack, id, fps, backgroundSeed);
    return <g data-cosmic-motion="1">{layers.background}{layers.world}{layers.text}</g>;
  }
  const mixed = transitionSceneState(outgoing.state, incoming.state, transition, progress);
  const anchors = transition.portalObjectId;
  const from = anchors ? outgoing.state.objectsMap.get(anchors) : undefined;
  const to = anchors ? incoming.state.objectsMap.get(anchors) : undefined;
  const a = from && worldToScreen(outgoing.state.camera, from.position, from.depth, width, height);
  const b = to && worldToScreen(incoming.state.camera, to.position, to.depth, width, height);
  const center = a && b ? { x: lerp(a.x, b.x, mixed.progress), y: lerp(a.y, b.y, mixed.progress) }
    : a ?? b ?? transition.portalTargetCenter ?? { x: width / 2, y: height / 2 };
  const outgoingLayers = sceneLayers({ ...outgoing, state: mixed.outgoing }, stylePack, `${id}-before`, fps, backgroundSeed);
  const incomingLayers = sceneLayers({ ...incoming, state: mixed.incoming }, stylePack, `${id}-after`, fps, backgroundSeed);
  const allLayers = new Map([...mixed.outgoing.layers, ...mixed.incoming.layers].map((layer, index) => [layer.id, index]));
  const world = [
    ...mixed.outgoing.objectsOrdered.map((object) => ({ object, state: mixed.outgoing, opacity: 1 - mixed.progress, group: 'before' })),
    ...mixed.incoming.objectsOrdered.map((object) => ({ object, state: mixed.incoming, opacity: mixed.progress, group: 'after' })),
    ...mixed.persistent.objectsOrdered.map((object) => ({ object, state: mixed.persistent, opacity: 1, group: 'persistent' })),
  ].sort((a, b) => (allLayers.get(a.object.layer.id) ?? allLayers.size) - (allLayers.get(b.object.layer.id) ?? allLayers.size));
  const blendedWorld = world.map(({ object, state, opacity, group }, index) => <ObjectDrawing
    key={`${group}-${object.spec.id}`} object={object} state={state} id={`${id}-blended-${index}`} fps={fps} opacity={opacity} />);
  return <g data-cosmic-motion="1">
    <MotionTransition id={id} type={transition.type} progress={mixed.progress} width={width} height={height} center={center}
      color={transition.occluderColor ?? resolveTheme(incoming.state, stylePack).accent}
      outgoing={outgoingLayers} incoming={incomingLayers} blendedWorld={blendedWorld} />
  </g>;
}
