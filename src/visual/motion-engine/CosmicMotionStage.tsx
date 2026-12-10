// ORIGINAL-INTERNAL deterministic SVG renderer for Cosmic Motion.
import React, { createContext, useContext, useId } from 'react';
import type { ContinuousTransition, ExplorerDebugOverlay, KineticTextCue, MotionObjectKind, MotionTheme, MotionTimelineSpec, MotionVec2 } from '../../../contracts/motion.schema.ts';
import type { VisualStageProps } from '../../../contracts/visual.types.ts';
import {
  DEFAULT_PRODUCTION_VISIBILITY_POLICY, classifyTextCueLayer,
  resolveTypographyHierarchyLevel, shouldRenderNotToScaleLabel, type ProductionVisibilityPolicy,
} from '../../../contracts/visibility.ts';
import { artworkSeed, earthSpinPhase, earthSurfaceMarker, MorphArtwork, OriginalAssetSpecimenSvg, tomHungCanHold } from './artwork.tsx';
import { applyAffine, layerTransform, svgMatrix, worldToScreen } from './camera.ts';
import { motionSafeArea } from './compositions.ts';
import { legacyMotionScene } from './legacy.ts';
import { clamp, lerp, mulberry32, segmentProgress } from './math.ts';
import { activeProbeState, activeTomHungAttachment, evaluateMotionScene, worldToObject, type EvaluatedMotionScene, type EvaluatedObject } from './scene-graph.ts';
import { materializeMotionShot } from './scene-recipes.ts';
import { MotionTransition, transitionSceneState } from './transitions.tsx';
import { isolateKineticTextGroups, KineticText, visibleKineticText } from './typography.tsx';
import { tomHungStateInterval } from './tomhung-rig.ts';

// Film stays shared with production. Explorer provides inspection flags around its Player.
export const MotionExplorerDebugContext = createContext<ExplorerDebugOverlay | undefined>(undefined);

export { OriginalAssetSpecimenSvg };

type SceneObject = EvaluatedObject & { next?: EvaluatedObject; transitionMix?: number };
type StageProps = Omit<VisualStageProps, 'visualRegistry'> & { width: number; height: number; visualRegistry?: VisualStageProps['visualRegistry'] };
type FrameScene = { shot: StageProps['shot']; local: number; state: EvaluatedMotionScene };
const massKinds = new Set<MotionObjectKind>(['earth', 'sun', 'saturn', 'venus', 'mercury', 'black-hole', 'moon', 'marble', 'asteroid', 'galaxy', 'comet',
  'neutron-star', 'white-dwarf', 'red-giant', 'elliptical-galaxy', 'star-cluster']);
const phaseDrivenKinds = new Set<MotionObjectKind>([
  'earth', 'sun', 'saturn', 'black-hole', 'moon', 'asteroid', 'galaxy', 'comet', 'nebula-flow', 'diagram-graph',
  'neutron-star', 'white-dwarf', 'red-giant', 'elliptical-galaxy', 'star-cluster',
]);

function resolveTheme(state: EvaluatedMotionScene, style: StageProps['stylePack']): MotionTheme {
  const { ink, paper, ground, secondary, accent, muted } = style.palette;
  return {
    backgroundTop: ink, backgroundBottom: ground, nebulaTint: paper, primary: secondary, accent,
    coral: '#F3978F', mint: '#79DBBA', ink: style.captionDefaults.color, muted,
    ...state.theme,
  };
}

function Atmosphere({ state, theme, id, seed, edgeShade = false }: {
  state: EvaluatedMotionScene; theme: MotionTheme; id: string; seed: number; edgeShade?: boolean;
}) {
  const { width, height } = state.viewport;
  if (edgeShade) {
    if (theme.edgeShadeOpacity === undefined) return null;
    const opacity = theme.edgeShadeOpacity;
    return <g aria-hidden="true" pointerEvents="none" data-atmosphere-edge-shade="">
      <defs><linearGradient id={`${id}-edge-shade`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#050A13" stopOpacity={opacity} />
        <stop offset=".12" stopColor="#050A13" stopOpacity={opacity} />
        <stop offset=".31" stopColor="#050A13" stopOpacity="0" />
        <stop offset=".62" stopColor="#050A13" stopOpacity="0" />
        <stop offset=".86" stopColor="#050A13" stopOpacity={opacity} />
        <stop offset="1" stopColor="#050A13" stopOpacity={opacity} />
      </linearGradient></defs>
      <rect width={width} height={height} fill={`url(#${id}-edge-shade)`} />
    </g>;
  }
  const starLayer = state.layers.find(({ id }) => id === 'stars');
  const nebulaLayer = state.layers.find(({ id }) => id === 'nebula');
  const random = mulberry32(seed);
  const href = (suffix: string) => `url(#${id}-${suffix})`;
  const twinkleIntensity = state.objectsOrdered.find(({ spec }) => spec.metadata?.starTwinkleIntensity !== undefined)
    ?.spec.metadata?.starTwinkleIntensity ?? .42;
  const twinkleLayer = state.objectsOrdered.find(({ spec }) => spec.motionLayers?.some(({ presetId, enabled }) =>
    enabled && presetId === 'starfield-twinkle'));
  const twinkle = (twinkleLayer?.visualChannels.glow ?? .5) * twinkleIntensity;
  const drift = state.seconds * .16;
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
    <g transform={svgMatrix(layerTransform(state.camera, nebulaLayer?.depth ?? .42, width, height))}
      opacity={(nebulaLayer?.opacity ?? .9) * (theme.nebulaOpacity ?? 1)}
      style={{ mixBlendMode: nebulaLayer?.blendMode === 'lighter' ? 'plus-lighter' : nebulaLayer?.blendMode }}>
      <g transform={`translate(${Math.sin(drift) * width * .075} ${Math.sin(drift * .63) * height * .039})`}>
        <ellipse cx={width * .57} cy={height * .49} rx={width * .88} ry={height * .49} fill={href('haze')}
          transform={`rotate(-28 ${width * .57} ${height * .49})`} />
        <ellipse cx={width * .22} cy={height * .39} rx={width * .60} ry={height * .53} fill={href('dusk')} />
      </g>
      {[0, 1, 2, 3, 4].map((index) => <path key={index} fill="none" stroke={theme.primary} strokeWidth={height * (.009 + index * .006)}
        opacity={.035 - index * .004}
        transform={`translate(${Math.cos(drift * .8 + index) * width * .045} ${Math.sin(drift + index) * height * .035})`}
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
        const baseOpacity = .18 + random() * .54;
        const opacity = clamp(baseOpacity * (1 + twinkle * Math.sin(state.seconds * (.95 + i % 11 * .31) + i * 2.399)));
        return light ? <g key={i} transform={`translate(${x} ${y})`} stroke={color} fill={color} opacity={opacity}>
          <path d="M-7 0H7M0 -7V7" strokeWidth=".8" /><circle r={radius * 1.26} />
        </g> : <circle key={i} cx={x} cy={y} r={radius} fill={color} opacity={opacity} />;
      })}
    </g>
    <rect width={width} height={height} fill={href('vignette')} />
  </g>;
}

function ObjectDrawing({ object, state, id, fps, opacity = 1, debugRig }: {
  object: SceneObject; state: EvaluatedMotionScene; id: string; fps: number; opacity?: number; debugRig?: boolean;
}) {
  const { width, height } = state.viewport;
  const { spec, layer, matrix, depth, trail, next } = object;
  if (tomHungCanHold(spec.kind)) {
    const holder = state.objectsOrdered.find((candidate) => candidate.opacity * candidate.layer.opacity > 0
      && activeTomHungAttachment(candidate, fps)?.spec.objectId === spec.id);
    if (holder) opacity *= clamp(((activeTomHungAttachment(holder, fps)?.release ?? 0) - .75) / .25);
  }
  if (object.opacity * layer.opacity * opacity <= 0) return null;
  let cameraMatrix = layerTransform(state.camera, depth, width, height);
  const margin = spec.safeViewportMarginPx;
  if (margin !== undefined && spec.kind !== 'tomhung-cosmic-v1') {
    const screenPt = applyAffine(cameraMatrix, applyAffine(matrix, { x: 0, y: 0 }));
    const horizontalMargin = Math.min(margin, width / 2);
    const verticalMargin = Math.min(margin, height / 2);
    const safeTop = motionSafeArea(width, height).top;
    const dx = clamp(screenPt.x, horizontalMargin, width - horizontalMargin) - screenPt.x;
    const dy = clamp(screenPt.y, Math.max(verticalMargin, safeTop), height - verticalMargin) - screenPt.y;
    const [a, b, c, d, x, y] = cameraMatrix;
    cameraMatrix = [a, b, c, d, x + dx, y + dy];
  }
  const artScale = spec.baseRadius / 100;
  const toArt = (point: MotionVec2) => {
    const local = worldToObject(matrix, worldToObject(cameraMatrix, point));
    return { x: local.x / artScale, y: local.y / artScale };
  };
  const targetPoint = (target: EvaluatedObject, offset: MotionVec2 = { x: 0, y: 0 }) =>
    toArt(worldToScreen(state.camera, applyAffine(target.matrix, offset), target.depth, width, height));
  const poseSpace = spec.kind === 'tomhung-cosmic-v1' || next?.spec.kind === 'tomhung-cosmic-v1' ? {
    viewportWidth: width,
    resolveObject: (objectId: string) => {
      const resolved = state.objectsMap.get(objectId);
      return resolved && targetPoint(resolved);
    },
    worldToArt: (p: MotionVec2) => toArt(worldToScreen(state.camera, p, 1, width, height)),
    artToScreen: (p: MotionVec2) => applyAffine(cameraMatrix, applyAffine(matrix, { x: p.x * artScale, y: p.y * artScale })),
  } : undefined;
  const attachmentId = poseSpace && activeTomHungAttachment(object, fps)?.spec.objectId;
  const attachmentObject = attachmentId ? state.objectsMap.get(attachmentId) : undefined;
  const heldObject = attachmentObject && tomHungCanHold(attachmentObject.spec.kind) ? {
    spec: attachmentObject.spec,
    center: targetPoint(attachmentObject),
    scale: Math.hypot(targetPoint(attachmentObject, { x: attachmentObject.spec.baseRadius, y: 0 }).x - targetPoint(attachmentObject).x,
      targetPoint(attachmentObject, { x: attachmentObject.spec.baseRadius, y: 0 }).y - targetPoint(attachmentObject).y) / 100,
  } : undefined;
  const probe = activeProbeState(spec, object.frame);
  const moonMarkers = spec.kind === 'moon' && spec.metadata?.showNearFarMarkers;
  const orbitCenterId = moonMarkers ? spec.orbit?.centerObjectId : undefined;
  const targetId = orbitCenterId ?? probe?.lookAtObjectId ?? spec.targetObjectId;
  const target = targetId ? state.objectsMap.get(targetId) : undefined;
  const parent = moonMarkers && spec.parentId ? state.objectsMap.get(spec.parentId) : undefined;
  const orbitCenter = moonMarkers && spec.orbit ? spec.orbit.center ?? spec.position : undefined;
  const artTarget = target ? targetPoint(target, probe?.lookOffset) : orbitCenter
    ? toArt(worldToScreen(state.camera, parent ? applyAffine(parent.matrix, orbitCenter) : orbitCenter, depth, width, height))
    : undefined;
  const masses = spec.kind === 'gravity-grid' || spec.kind === 'spacetime-grid'
    ? Array.from(state.objectsMap.values()).filter((mass) => massKinds.has(mass.spec.kind) && (!target || mass === target))
    .map((mass) => ({
      center: targetPoint(mass),
      radius: mass.spec.baseRadius * Math.hypot(mass.matrix[0], mass.matrix[1]) * state.camera.zoom ** mass.depth
        / Math.max(.001, artScale * Math.hypot(matrix[0], matrix[1]) * state.camera.zoom ** depth),
    })) : undefined;
  const nextMix = object.transitionMix ?? 0;
  const halo = clamp(object.visualChannels.halo ?? 0);
  const crossKind = next && next.spec.kind !== spec.kind;
  // The same object ID seeds geometry across all shots and renderer instances.
  const seed = artworkSeed(spec.id);
  const surfaceRadiusFor = (art: typeof spec, kind = art.kind) => {
    if (kind !== 'surface-marker' || !art.parentId || art.parentId === art.id) return undefined;
    const parent = state.objectsMap.get(art.parentId);
    if (!parent) return undefined;
    // Centered children find the limb automatically. Authored offsets put the foot of the beacon directly on the body.
    if (art.orbit || art.tracks?.position?.length || [art.position, art.pivot, art.anchor].some(({ x, y }) => x || y)) return 0;
    const center = worldToObject(parent.matrix, applyAffine(matrix, { x: 0, y: 0 }));
    if (Math.hypot(center.x, center.y) > 1e-6) return 0;
    const angle = (art.metadata?.angleOffsetDeg ?? 0) * Math.PI / 180;
    const radialStep = applyAffine(matrix, { x: artScale * Math.cos(angle), y: artScale * Math.sin(angle) });
    const step = worldToObject(parent.matrix, radialStep);
    return parent.spec.baseRadius / Math.max(1e-6, Math.hypot(step.x - center.x, step.y - center.y));
  };
  const surfaceParent = spec.kind === 'surface-marker' && spec.parentId ? state.objectsMap.get(spec.parentId) : undefined;
  const limbRadius = surfaceRadiusFor(spec);
  const surfaceMarker = surfaceParent?.spec.kind === 'earth' && limbRadius ? (() => {
    const phase = earthSpinPhase(surfaceParent.spec, surfaceParent.motionFrame / fps, surfaceParent.visualChannels.spinPhase);
    const marker = earthSurfaceMarker(spec.metadata?.angleOffsetDeg ?? 0, phase);
    const angle = marker.angle * Math.PI / 180;
    const radius = marker.radius * surfaceParent.spec.baseRadius / 100;
    const local = worldToObject(matrix, applyAffine(surfaceParent.matrix, { x: radius * Math.cos(angle), y: radius * Math.sin(angle) }));
    return { angle: Math.atan2(local.y, local.x) * 180 / Math.PI, radius: Math.hypot(local.x, local.y) / artScale, opacity: marker.opacity };
  })() : undefined;
  const attrs = {
    kind: spec.kind, spec, seconds: phaseDrivenKinds.has(spec.kind) ? object.motionFrame / fps : object.seconds,
    frame: object.frame, fps, seed, objectMatrix: matrix, surfaceRadius: limbRadius, surfaceMarker,
    motionFrame: object.motionFrame, visualChannels: object.visualChannels, travelAngleDeg: object.travelAngleDeg,
    emitProgress: object.emitProgress, masses, poseSpace, heldObject, debugRig, target: artTarget,
    insetObject: spec.kind === 'optical-inset' ? target : undefined,
  };
  const artChanged = next && (next.spec.color !== spec.color || next.spec.secondaryColor !== spec.secondaryColor
    || next.spec.accentColor !== spec.accentColor || next.spec.variant !== spec.variant
    || JSON.stringify(next.spec.metadata) !== JSON.stringify(spec.metadata)
    || spec.kind === 'guide-probe-v1' && JSON.stringify(next.spec.probeStates) !== JSON.stringify(spec.probeStates)
    || spec.kind === 'tomhung-cosmic-v1' && JSON.stringify(next.spec.tomhungStates) !== JSON.stringify(spec.tomhungStates));
  const smoothTarget = trail.length && next?.trail.length
    ? trail.map((p, index) => next.trail[index] ? {
      x: lerp(p.x, next.trail[index].x, nextMix), y: lerp(p.y, next.trail[index].y, nextMix),
    } : p)
    : trail;
  const points = [object.position, ...smoothTarget];
  return <g data-motion-object={spec.id} data-motion-kind={spec.kind}
    data-hero-object={spec.isHero && spec.kind !== 'tomhung-cosmic-v1' ? '1' : undefined}
    transform={svgMatrix(cameraMatrix)} opacity={object.opacity * layer.opacity * opacity}
    style={{ mixBlendMode: layer.blendMode === 'lighter' ? 'plus-lighter' : layer.blendMode }}>
    {points.slice(1).map((point, index) => <line key={index} x1={point.x} y1={point.y}
      x2={points[index].x} y2={points[index].y} opacity={.68 * (1 - index / points.length)}
      stroke={spec.accentColor ?? spec.color ?? '#A6F9EB'} strokeWidth={Math.max(1, spec.baseRadius * .03 * (1 - index / points.length))}
      strokeLinecap="round" />)}
    <g transform={svgMatrix(matrix)}>
      <g transform={`scale(${artScale})`}>
        {halo > 0 && <g aria-hidden="true">
          <defs><radialGradient id={`${id}-halo`}>
            <stop offset=".46" stopColor={spec.accentColor ?? '#86E8F1'} stopOpacity=".5" />
            <stop offset=".73" stopColor={spec.accentColor ?? '#86E8F1'} stopOpacity=".22" />
            <stop offset="1" stopColor={spec.accentColor ?? '#86E8F1'} stopOpacity="0" />
          </radialGradient></defs>
          <circle r={150 + 14 * halo} fill={`url(#${id}-halo)`} opacity={halo} />
        </g>}
        {crossKind
          ? <MorphArtwork id={id} {...attrs} targetKind={next.spec.kind} targetSpec={next.spec} progress={nextMix}
              targetSurfaceRadius={surfaceRadiusFor(next.spec)} />
          : <>
            <g opacity={artChanged ? 1 - nextMix : undefined}>
              <MorphArtwork id={id} {...attrs} targetKind={spec.morphTargetKind} progress={object.morphProgress}
                targetSurfaceRadius={surfaceRadiusFor(spec, spec.morphTargetKind)} />
            </g>
            {artChanged && <g opacity={nextMix}>
              <MorphArtwork id={`${id}-new`} {...attrs} spec={next.spec} frame={next.frame}
                seconds={phaseDrivenKinds.has(next.spec.kind) ? next.motionFrame / fps : next.seconds}
                motionFrame={next.motionFrame} visualChannels={next.visualChannels} travelAngleDeg={next.travelAngleDeg}
                emitProgress={next.emitProgress} surfaceRadius={surfaceRadiusFor(next.spec)}
                targetKind={next.spec.morphTargetKind} progress={next.morphProgress}
                targetSurfaceRadius={surfaceRadiusFor(next.spec, next.spec.morphTargetKind)} />
            </g>}
          </>}
      </g>
    </g>
  </g>;
}

function sceneLayers(
  frameScene: FrameScene, stylePack: StageProps['stylePack'], id: string, fps: number, seed: number,
  visibilityPolicy: ProductionVisibilityPolicy, textCues: readonly KineticTextCue[], debug?: ExplorerDebugOverlay,
) {
  const { state, shot, local } = frameScene;
  const theme = resolveTheme(state, stylePack);
  const { width, height } = state.viewport;
  const scaleLabel = shot.motionScene?.notToScaleLabel;
  const scaleDisclaimer = { role: 'scale-disclaimer' };
  return {
    background: <Atmosphere state={state} theme={theme} id={id} seed={seed} />,
    world: state.objectsOrdered.map((object, i) => <ObjectDrawing key={object.spec.id} object={object} state={state} id={`${id}-object-${i}`} fps={fps} debugRig={debug?.rig} />),
    shade: theme.edgeShadeOpacity === undefined ? undefined : <Atmosphere state={state} theme={theme} id={id} seed={seed} edgeShade />,
    text: <g>
      {textCues.map((cue, i) => <KineticText key={cue.id} id={`${id}-text-${i}`}
        cue={cue.role === 'title' && cue.space === 'screen' && cue.x === 0 && cue.y === 0 && state.composition
          ? { ...cue, ...state.composition.title } : cue} frame={local} fps={fps} scene={state} color={theme.ink} accent={theme.accent}
        fontFamily={stylePack.captionDefaults.fontFamily} visibilityPolicy={visibilityPolicy} debug={debug}
        outline={{ color: stylePack.captionDefaults.outline, width: stylePack.captionDefaults.outlineWidth }} />)}
      {shouldRenderNotToScaleLabel(scaleLabel, visibilityPolicy, debug) && <text
        data-text-layer={classifyTextCueLayer(scaleDisclaimer)} data-hierarchy-level={String(resolveTypographyHierarchyLevel(scaleDisclaimer))}
        x={width * (height > width ? .075 : .06)} y={height * (height > width ? .715 : .845)}
        fill={theme.muted} stroke={stylePack.captionDefaults.outline} strokeWidth="3" strokeLinejoin="round" paintOrder="stroke fill"
        fontFamily={stylePack.captionDefaults.fontFamily} fontSize={Math.min(width, height) * .022}>{scaleLabel}</text>}
    </g>,
  };
}

function FovRibbon({ ribbon, state, theme }: {
  ribbon: NonNullable<MotionTimelineSpec['fovRibbon']>;
  state: EvaluatedMotionScene;
  theme: MotionTheme;
}) {
  const { width, height } = state.viewport;
  const safe = motionSafeArea(width, height);
  const unit = Math.min(width, height);
  const x = safe.left + unit * .013;
  const y = safe.bottom - unit * .064;
  const span = safe.right - safe.left - unit * .026;
  const visibleWidth = width / state.camera.zoom;
  const stops = [...(ribbon.stops ?? [])].sort((a, b) => b.width - a.width);
  const high = Math.log(stops[0]?.width ?? width / 1e-16);
  const low = Math.log(stops.at(-1)?.width ?? width / 1e6);
  const place = (worldWidth: number) => x + span * (high === low ? .5 : clamp((high - Math.log(worldWidth)) / (high - low)));
  const marker = place(visibleWidth);
  const readout = `×${Number(state.camera.zoom.toPrecision(3))}`;
  return <g data-motion-fov-ribbon="1" pointerEvents="none" fill={theme.ink} fontFamily="Segoe UI, Arial, sans-serif" fontSize={unit * .017}>
    <rect x={safe.left} y={y - unit * .041} width={safe.right - safe.left} height={unit * .097}
      rx={unit * .011} fill={theme.backgroundTop} opacity=".9" />
    {ribbon.label && <text x={x} y={y - unit * .016} textLength={ribbon.label.length > 24 ? span * .62 : undefined}
      lengthAdjust={ribbon.label.length > 24 ? 'spacingAndGlyphs' : undefined}>{ribbon.label.normalize('NFC')}</text>}
    <text x={x + span} y={y - unit * .016} textAnchor="end" style={{ fontVariantNumeric: 'tabular-nums' }}>{readout}</text>
    <path d={`M${x} ${y}h${span}`} stroke={theme.muted} opacity=".7" />
    {stops.map((stop, index) => {
      const at = place(stop.width);
      const anchor = at < x + span * .2 ? 'start' : at > x + span * .8 ? 'end' : 'middle';
      const neighborGap = Math.min(index ? at - place(stops[index - 1].width) : span,
        index < stops.length - 1 ? place(stops[index + 1].width) - at : span);
      return <g key={index}>
        <path d={`M${at} ${y - 4}v8`} stroke={theme.muted} />
        {neighborGap >= unit * .052 && <text x={at} y={y + unit * .032} textAnchor={anchor}
          textLength={stop.label.length * unit * .011 > neighborGap * .85 ? neighborGap * .85 : undefined}
          lengthAdjust="spacingAndGlyphs">{stop.label.normalize('NFC')}</text>}
      </g>;
    })}
    <circle cx={marker} cy={y} r={unit * .006} fill={theme.accent} />
  </g>;
}

function InspectionOverlay({ state, flags }: { state: EvaluatedMotionScene; flags: ExplorerDebugOverlay }) {
  const { width, height } = state.viewport;
  const { left, right, top, bottom } = motionSafeArea(width, height);
  const screen = (object: EvaluatedObject) => worldToScreen(state.camera, object.position, object.depth, width, height);
  const host = state.objectsOrdered.find(({ spec, opacity }) => spec.kind === 'tomhung-cosmic-v1' && opacity > 0);
  const aim = host && tomHungStateInterval(host.spec.tomhungStates, host.frame).state;
  const targetId = state.focalTarget ?? aim?.gestureTargetObjectId ?? aim?.lookAtObjectId;
  const target = targetId ? state.objectsMap.get(targetId) : undefined;
  const hero = state.objectsOrdered.find(({ spec, opacity }) => spec.isHero && opacity > 0);
  const aimPoint = aim?.gestureTargetPoint ?? aim?.lookAtPoint;
  const focal = target ? screen(target) : aimPoint ? worldToScreen(state.camera, aimPoint, 1, width, height)
    : hero ? screen(hero) : { x: width / 2, y: height / 2 };
  return <g pointerEvents="none" aria-hidden="true" fill="none" strokeWidth="2.5">
    {flags.safeZones && <rect data-motion-debug="safeZones" x={left} y={top} width={right - left} height={bottom - top}
      stroke="#C8F9C0" strokeDasharray="10 8" />}
    {flags.focalTarget && <g data-motion-debug="focalTarget" transform={`translate(${focal.x} ${focal.y})`} stroke="#FFEF80">
      <circle r="17" /><path d="M-25 0H25M0 -25V25" />
    </g>}
    {flags.collision && <g data-motion-debug="collision" stroke="#FF9B75" strokeDasharray="6 5">
      {state.objectsOrdered.filter(({ opacity, spec }) => opacity > 0 && (spec.collisionRadius || spec.isHero || spec.kind === 'tomhung-cosmic-v1'))
        .map(({ spec, matrix, depth }) => <g key={spec.id} transform={svgMatrix(layerTransform(state.camera, depth, width, height))}>
          <circle transform={svgMatrix(matrix)} r={spec.collisionRadius ?? spec.baseRadius} vectorEffect="non-scaling-stroke" />
        </g>)}
    </g>}
  </g>;
}

export function CosmicMotionStage(props: StageProps) {
  const { timeline, shot, localFrame, fps, width, height, stylePack } = props;
  const explorerDebug = useContext(MotionExplorerDebugContext);
  const debug = props.debugOverlay ?? explorerDebug;
  const visibilityPolicy = timeline?.visibilityPolicy ?? timeline?.motionTimeline?.visibilityPolicy ?? DEFAULT_PRODUCTION_VISIBILITY_POLICY;
  const effectiveDebug = debug ?? (visibilityPolicy.showDebugOverlay
    ? { safeZones: true, rig: true, focalTarget: true, collision: true, debugOverlay: true }
    : undefined);
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const globalFrame = props.globalFrame ?? shot.globalStartFrame + localFrame;
  const expand = (source: StageProps['shot']) => materializeMotionShot(source, { fps, width, height, durationFrames: source.localDurationFrames });
  const adapted = (source: StageProps['shot']) => source.motionScene ? expand(source)
    : { ...source, motionScene: legacyMotionScene(source, width, height) };
  const incomingShot = adapted(shot);
  const previous = props.prevShot ?? timeline?.shots[shot.index - 1];
  const authored = shot.motionScene?.transition;
  const transitionType = shot.transitionIn.type;
  const type = transitionType === 'cut' ? 'none' : transitionType === 'fade' ? 'match-cut'
    : transitionType === 'slide' || transitionType === 'wipe' ? 'layer-occlusion' : transitionType;
  const transition: ContinuousTransition = authored ?? { type, overlapFrames: shot.transitionIn.overlapFrames };
  const available = previous ? Math.max(0, previous.globalEndFrame - shot.globalStartFrame) : 0;
  const overlap = Math.min(available, transition.overlapFrames);
  const external = props.prevShot && props.transitionProgress !== undefined
    && (!shot.transitionIn.overlapFrames || shot.transitionIn.overlapFrames === overlap);
  const progress = external ? props.transitionProgress! : overlap > 0 ? segmentProgress(localFrame + 1, 0, overlap + 1) : 1;
  const isOverlap = !!previous && transition.type !== 'none' && progress < 1 && globalFrame < previous.globalEndFrame
    && localFrame >= 0 && localFrame < overlap;
  const frameScene = (source: StageProps['shot'], local: number): FrameScene => ({
    shot: source, local,
    state: evaluateMotionScene(timeline, source, local, globalFrame, fps, width, height, { blendCameraOverlap: false }),
  });
  const incoming = frameScene(incomingShot, localFrame);
  const cueScenes = new Map((timeline?.shots ?? []).map((source) => [source.id, expand(source)]));
  if (previous) cueScenes.set(previous.id, adapted(previous));
  cueScenes.set(incomingShot.id, incomingShot);
  const cueEntries = [...cueScenes.values()].sort((a, b) => a.globalStartFrame - b.globalStartFrame).flatMap((source) =>
    (source.motionScene?.textCues ?? []).filter((cue) => visibleKineticText(cue, visibilityPolicy, effectiveDebug))
      .map((cue) => ({ cue, offset: source.globalStartFrame, shotId: source.id })));
  const cuesByShot = new Map<string, KineticTextCue[]>();
  for (const { cue, shotId } of isolateKineticTextGroups(cueEntries)) {
    const cues = cuesByShot.get(shotId);
    if (cues) cues.push(cue);
    else cuesByShot.set(shotId, [cue]);
  }
  const backgroundSeed = artworkSeed(timeline?.briefId ?? 'cosmic-motion');
  const renderLayers = (scene: FrameScene, layerId = id) =>
    sceneLayers(scene, stylePack, layerId, fps, backgroundSeed, visibilityPolicy,
      cuesByShot.get(scene.shot.id) ?? [], effectiveDebug);
  const renderForeground = ({ shade, text }: ReturnType<typeof sceneLayers>) => shade ? <>{shade}{text}</> : text;
  const ribbon = timeline?.motionTimeline?.fovRibbon;
  const overlay = (state: EvaluatedMotionScene) => <>
    {ribbon?.enabled === true && <FovRibbon ribbon={ribbon} state={state} theme={resolveTheme(state, stylePack)} />}
    {effectiveDebug && (effectiveDebug.safeZones || effectiveDebug.collision || effectiveDebug.focalTarget)
      && <InspectionOverlay state={state} flags={effectiveDebug} />}
  </>;
  const stageAttrs = (state: EvaluatedMotionScene) => ({
    'data-cosmic-motion': '1', 'data-composition-family': state.composition?.family, 'data-color-mood': state.colorMood,
  });
  if (!isOverlap || !previous) {
    const layers = renderLayers(incoming);
    return <g {...stageAttrs(incoming.state)}>{layers.background}{layers.world}{renderForeground(layers)}{overlay(incoming.state)}</g>;
  }
  const outgoing = frameScene(adapted(previous), props.prevShot && props.prevLocalFrame !== undefined
    ? props.prevLocalFrame : Math.max(0, Math.min(previous.localDurationFrames - 1, globalFrame - previous.globalStartFrame)));
  if (progress <= 0) {
    const layers = renderLayers(outgoing);
    return <g {...stageAttrs(outgoing.state)}>{layers.background}{layers.world}{renderForeground(layers)}{overlay(outgoing.state)}</g>;
  }
  const mixed = transitionSceneState(outgoing.state, incoming.state, transition, progress);
  const anchors = transition.portalObjectId;
  const from = anchors ? outgoing.state.objectsMap.get(anchors) : undefined;
  const to = anchors ? incoming.state.objectsMap.get(anchors) : undefined;
  const a = from && worldToScreen(outgoing.state.camera, from.position, from.depth, width, height);
  const b = to && worldToScreen(incoming.state.camera, to.position, to.depth, width, height);
  const center = a && b ? { x: lerp(a.x, b.x, mixed.progress), y: lerp(a.y, b.y, mixed.progress) }
    : a ?? b ?? transition.portalTargetCenter ?? { x: width / 2, y: height / 2 };
  const outgoingLayers = renderLayers({ ...outgoing, state: mixed.outgoing }, `${id}-before`);
  const incomingLayers = renderLayers({ ...incoming, state: mixed.incoming }, `${id}-after`);
  const outgoingShade = mixed.outgoing.theme.edgeShadeOpacity;
  const incomingTheme = resolveTheme(mixed.incoming, stylePack);
  const blendedShade = outgoingShade !== undefined || incomingTheme.edgeShadeOpacity !== undefined
    ? <Atmosphere state={mixed.incoming} theme={{ ...incomingTheme,
      edgeShadeOpacity: lerp(outgoingShade ?? 0, incomingTheme.edgeShadeOpacity ?? 0, mixed.progress) }}
      id={`${id}-blended`} seed={backgroundSeed} edgeShade />
    : undefined;
  const allLayers = new Map([...mixed.outgoing.layers, ...mixed.incoming.layers].map((layer, index) => [layer.id, index]));
  const world = [
    ...mixed.outgoing.objectsOrdered.map((object) => ({ object, state: mixed.outgoing, opacity: 1 - mixed.progress, group: 'before' })),
    ...mixed.incoming.objectsOrdered.map((object) => ({ object, state: mixed.incoming, opacity: mixed.progress, group: 'after' })),
    ...mixed.persistent.objectsOrdered.map((object) => ({ object, state: mixed.persistent, opacity: 1, group: 'persistent' })),
  ].sort((a, b) => (allLayers.get(a.object.layer.id) ?? allLayers.size) - (allLayers.get(b.object.layer.id) ?? allLayers.size));
  const blendedWorld = world.map(({ object, state, opacity, group }, index) => <ObjectDrawing
    key={`${group}-${object.spec.id}`} object={object} state={state} id={`${id}-blended-${index}`} fps={fps} opacity={opacity} debugRig={effectiveDebug?.rig} />);
  return <g {...stageAttrs(incoming.state)}>
    <MotionTransition id={id} type={transition.type} progress={mixed.progress} width={width} height={height} center={center}
      color={transition.occluderColor ?? resolveTheme(incoming.state, stylePack).accent}
      outgoing={outgoingLayers} incoming={incomingLayers} blendedWorld={blendedWorld} blendedShade={blendedShade}
      persistentWorld={blendedWorld.filter((_, index) => world[index].group === 'persistent')} />
    {overlay(incoming.state)}
  </g>;
}
