import { Player, type PlayerRef } from '@remotion/player';
import React, { useMemo, useRef, useState } from 'react';
import audioRegistryJson from '../../assets/audio.registry.json';
import visualRegistryJson from '../../assets/visual.registry.json';
import {
  BriefSchema, CameraPresetSchema, CaptionModeSchema, CosmicSceneSpecSchema, LightingPresetSchema, VfxPresetSchema,
  type BriefShot, type CaptionMode, type CaptionStyle,
} from '../../contracts/brief.schema.ts';
import { BrandSignatureVariantSchema, ColorMoodSchema, CompositionFamilySchema, type ExplorerDebugOverlay } from '../../contracts/motion.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { StylePackSchema, type StyleDimension } from '../../contracts/style.schema.ts';
import { Film } from '../composition/Film.tsx';
import benchmarkBriefJson from '../visual/benchmark.brief.json';
import { interactionActions, tomhungDirections } from '../visual/hd2d/motion.ts';
import { compileVisualPreview, hd2dSampleBrief, hd2dSampleShots, tomhungPortrait } from '../visual/hd2d/preview.ts';
import { tomhungId } from '../visual/hd2d/tomhung.ts';
import { getStylePack, listStylePacks } from '../visual/styles/index.ts';
import { OriginalAssetSpecimenSvg } from '../visual/motion-engine/artwork.tsx';
import { MotionExplorerDebugContext } from '../visual/motion-engine/CosmicMotionStage.tsx';
import { TomHungBrandSignatureStripSvg, TomHungExpressionSheetSvg, TomHungModelSheetSvg, TomHungPoseSheetSvg } from '../visual/motion-engine/tomhung-cosmic.tsx';
import { TOMHUNG_MOTION_LIBRARY_MANIFEST, TOMHUNG_PROP_KINDS, TOMHUNG_RIG_SPEC } from '../visual/motion-engine/tomhung-rig.ts';
import { cosmicLayoutLabels, cosmicRig, cosmicSampleShots, cosmicShotLabels, cosmicStyleId,
  defaultTomHungPreview, motionPrimitiveKinds, motionSampleLabels, motionSampleScenes, motionSampleShots, motionStyleId,
  tomHungCameraPresets, tomHungCosmicShotId, tomHungPreviewShot, tomHungTargetObjects, type TomHungPreviewConfig,
} from './cosmicSamples.ts';
import { explanationKindLabels, explanationKinds, explanationPreviewShot, explanationToolkitShotId, type ExplanationKind } from './explanationSamples.ts';
import { PlaybackControls } from './PlaybackControls.tsx';
import { MotionLibraryPanel } from './MotionLibraryPanel.tsx';
import { PerformanceReelPanel } from './PerformanceReelPanel.tsx';
import { KeyframeStrip, SelectField } from './SceneControls.tsx';
import './explorer.css';

const visualRegistry = VisualRegistrySchema.parse(visualRegistryJson);
const audioRegistry = AudioRegistrySchema.parse(audioRegistryJson);
const previewSounds = [...audioRegistry.sfx, ...audioRegistry.ambience];
const soundOptions = [
  { value: '', label: 'Chọn âm thanh' },
  ...previewSounds.map(({ id }) => ({ value: id, label: id })),
];
const benchmarkBrief = BriefSchema.parse(benchmarkBriefJson);
const storageKey = 'animation-studio:stylepack:';
const shotLabels: Record<string, string> = { 'tomhung-portrait':'TomHưng', dialogue: 'Hội thoại', walk: 'Đi bộ', reaction: 'Phản ứng', ...cosmicShotLabels, ...motionSampleLabels };
const captions = [
  ['color', 'Chữ'], ['highlight', 'Tô từ'], ['outline', 'Viền'],
] as const;
const paletteLabels: Record<string, string> = {
  ink: 'Mực', paper: 'Giấy', ground: 'Sàn', accent: 'Nhấn', secondary: 'Phụ', muted: 'Trầm',
};
const assetLabels: Record<string, string> = {
  room: 'Phòng', street: 'Phố', desk: 'Góc bàn', garden: 'Vườn',
  orbit: 'Quay quanh', 'scale-reveal': 'Hiện tỷ lệ', 'pulse-callout': 'Nhịp nhấn', trajectory: 'Quỹ đạo chuyển động',
  idle: 'Nghỉ', think: 'Suy nghĩ', talk: 'Nói chuyện', walk: 'Đi bộ', celebrate: 'Ăn mừng',
  sad:'Buồn', scared:'Sợ hãi', suspicious:'Nghi ngờ', determined:'Quyết tâm',
  neutral: 'Trung tính', worried: 'Lo lắng', happy: 'Vui', surprised: 'Ngạc nhiên', focused: 'Tập trung',
};

function loadCaption(id: string): CaptionStyle {
  try {
    const draft = StylePackSchema.safeParse(JSON.parse(localStorage.getItem(storageKey + id) ?? 'null'));
    if (draft.success && draft.data.id === id) return draft.data.captionDefaults;
  } catch {
    // Storage can be unavailable in embedded browsers.
  }
  return getStylePack(id).captionDefaults;
}

const options = <T extends string>(values: readonly T[]) => values.map((value) => ({ value,label:value }));
const hd2dRig = 'hd2d-sprite-v1';
const explorerHd2dShots = [...hd2dSampleShots,tomhungPortrait];
const legacyRig = 'stickman-v1';
const cosmicMotions = visualRegistry.motions.filter(({ compatibleRigs }) => compatibleRigs?.includes(cosmicRig));
const cosmicLayouts = ['auto', ...CosmicSceneSpecSchema.shape.layout.unwrap().options] as const;

function editShot(shot: BriefShot, changes: Partial<BriefShot>, propId?: string): BriefShot {
  const updated = { ...shot,...changes };
  if (!visualRegistry.characters.find(({id}) => id === updated.character)?.spriteSpec) return updated;
  const previousActor = shot.characters?.find(({id}) => id === shot.character);
  updated.characters = [
    { ...previousActor,id:updated.character,motion:updated.motion,expression:updated.expression },
    ...(shot.characters ?? []).filter(({id}) => id !== shot.character && id !== updated.character),
  ];
  const baseTarget = shot.props?.find(({id,instanceId}) => shot.interaction?.targetPropId === (instanceId ?? id))
    ?? shot.props?.[0];
  const selected = propId === undefined ? baseTarget?.id : propId;
  const asset = visualRegistry.props.find(({id}) => id === selected);
  const target = asset && (selected === baseTarget?.id ? baseTarget : {id:asset.id,instanceId:'explorer-prop'});
  updated.props = propId === '' ? [] : [...(target ? [target] : []),...(shot.props ?? []).filter((item) => item !== baseTarget)];
  const anchors = asset?.interactionAnchors;
  const anchor = updated.motion === 'sit' ? 'seat' : selected === baseTarget?.id && shot.interaction?.action === updated.motion
    ? shot.interaction.anchor : updated.motion === 'place-object' && !asset?.carryable ? 'surface' : 'grip';
  const resolved = anchors?.[anchor] ? anchor : anchors?.surface ? 'surface' : Object.keys(anchors ?? {})[0];
  updated.interaction = target && resolved && interactionActions.has(updated.motion) ? {
    actorId:updated.character,targetPropId:target.instanceId ?? target.id,anchor:resolved,action:updated.motion,
  } : undefined;
  if (updated.motion === 'place-object' && asset && !asset.carryable && !updated.characters[0].variant?.prop) {
    updated.characters[0].variant = {...updated.characters[0].variant,prop:'book'};
  }
  return updated;
}

function editTomhungPose(shot: BriefShot, pose: { facing?: typeof tomhungDirections[number]; hood?: 'up'|'down' }) {
  return {
    ...shot,
    characters:shot.characters?.map((actor) => actor.id === shot.character ? {
      ...actor, facing:pose.facing ?? actor.facing,
      variant:pose.hood ? {...actor.variant,hood:pose.hood} : actor.variant,
    } : actor),
  };
}

function sceneSamples(styleId: string) {
  if (styleId === cosmicStyleId) return cosmicSampleShots;
  if (styleId === motionStyleId) return motionSampleShots;
  return getStylePack(styleId).dimension === 'hd-2d' ? explorerHd2dShots : benchmarkBrief.shots;
}

function initialShot(query: URLSearchParams, styleId: string) {
  const samples = sceneSamples(styleId);
  const hd2d = getStylePack(styleId).dimension === 'hd-2d';
  const defaultShot = hd2d && query.get('character') === tomhungId ? 'tomhung-portrait'
    : styleId === motionStyleId && explanationKinds.some((kind) => kind === query.get('asset')) ? explanationToolkitShotId
      : styleId === motionStyleId && motionPrimitiveKinds.some((kind) => kind === query.get('asset')) ? 'motion-primitives'
      : styleId === motionStyleId && query.get('specimens') === '1' ? 'motion-retarget' : '';
  const sample = query.get('shot') ?? defaultShot;
  const base = samples.find((shot) => shot.id === sample) ?? samples[0];
  if (styleId === motionStyleId) return base;
  if (styleId === cosmicStyleId) {
    const motion = cosmicMotions.find(({ id }) => id === query.get('motion'))?.id;
    const layout = CosmicSceneSpecSchema.shape.layout.safeParse(query.get('layout') ?? undefined);
    return {
      ...base,
      motion: motion ?? base.motion,
      cosmicScene: base.cosmicScene && { ...base.cosmicScene, layout: layout.success ? layout.data : base.cosmicScene.layout },
    };
  }
  const rig = hd2d ? hd2dRig : legacyRig;
  function asset(key: 'character' | 'background' | 'motion' | 'expression', entries: { id: string }[]) {
    return entries.find((entry) => entry.id === query.get(key))?.id ?? base[key];
  }
  const scene = editShot(base,{
    character: asset('character', visualRegistry.characters.filter(({rigId}) => rigId === rig)),
    background: asset('background', visualRegistry.backgrounds.filter(({compatibleRigs}) => compatibleRigs?.includes(rig))),
    motion: asset('motion', visualRegistry.motions.filter(({compatibleRigs}) => compatibleRigs?.includes(rig))),
    expression: asset('expression', visualRegistry.expressions.filter(({compatibleRigs}) => compatibleRigs?.includes(rig))),
    ...(hd2d && query.get('camera') === 'insert' ? {camera:'insert' as const} : {}),
  },hd2d ? query.get('prop') ?? undefined : undefined);
  const state = query.get('state');
  if (hd2d && state && scene.props?.[0]) scene.props[0] = {...scene.props[0],state};
  const hood = query.get('hood');
  return scene.character === tomhungId ? editTomhungPose(scene,{
    hood:hood === 'up' || hood === 'down' ? hood : undefined,
    facing:tomhungDirections.find((direction) => direction === query.get('facing')),
  }) : scene;
}

const debugLabels = {
  safeZones: 'Vùng chữ an toàn', rig: 'Khớp rig', focalTarget: 'Điểm nhìn', collision: 'Vùng va chạm',
  sourceAttribution: 'Nguồn tham khảo',
  technicalAnnotations: 'Chú thích kỹ thuật',
  debugOverlay: 'Lớp debug',
  scaleDisclaimer: 'Lưu ý tỉ lệ',
} satisfies Record<keyof ExplorerDebugOverlay, string>;
const attachmentKinds = Object.keys(TOMHUNG_PROP_KINDS) as (keyof typeof TOMHUNG_PROP_KINDS)[];
const tomHungMotions = [...TOMHUNG_MOTION_LIBRARY_MANIFEST.tier1, ...TOMHUNG_MOTION_LIBRARY_MANIFEST.performance];

function TomHungControls({ config, change, debug, setDebug }: {
  config: TomHungPreviewConfig; change: (patch: Partial<TomHungPreviewConfig>) => void;
  debug: ExplorerDebugOverlay; setDebug: (patch: ExplorerDebugOverlay) => void;
}) {
  return <section aria-labelledby="cosmic-host-heading">
    <h2 id="cosmic-host-heading">TomHưng · Cosmic Host</h2>
    <div className="fields host-fields">
      <SelectField label="Chuyển động" value={config.motion} options={options(tomHungMotions)}
        change={(motion) => change({ motion })} />
      <SelectField label="Cảm xúc" value={config.emotion} options={options(TOMHUNG_RIG_SPEC.emotions)} change={(emotion) => change({ emotion })} />
      {config.motion === 'brand-signature' && <SelectField label="Dấu ấn" value={config.brand} options={options(BrandSignatureVariantSchema.options)}
        change={(brand) => change({ brand })} />}
      <SelectField label="Góc nhân vật" value={config.facing} options={options(TOMHUNG_RIG_SPEC.facings)} change={(facing) => change({ facing })} />
      <label>Hòa chuyển · {config.blend} khung
        <input type="range" aria-label="Số khung hòa chuyển" min="0" max="30" value={config.blend}
          onChange={(event) => change({ blend: event.currentTarget.valueAsNumber })} />
      </label>
      <SelectField label="Mục tiêu chỉ tay" value={config.gesture}
        options={[{ value: 'none', label: 'Theo động tác' }, { value: 'point', label: 'Tọa độ X/Y' }, ...options(tomHungTargetObjects)]}
        change={(gesture) => change({ gesture })} />
      {config.gesture === 'point' && (['targetX', 'targetY'] as const).map((field, i) =>
        <label key={field}>{i === 0 ? 'X' : 'Y'} · {config[field]}%
          <input type="range" aria-label={i === 0 ? 'Mục tiêu X' : 'Mục tiêu Y'} min="0" max="100" step="1" value={config[field]}
            onChange={(event) => change({ [field]: event.currentTarget.valueAsNumber })} />
        </label>)}
      <SelectField label="Đạo cụ cầm tay" value={config.attachment}
        options={[{ value: '', label: 'Không có' }, ...options(attachmentKinds), ...options(['scene-marble', 'scene-earth'] as const)]}
        change={(attachment) => change({ attachment })} />
      {config.attachment && <SelectField label="Tay cầm" value={config.hand} options={options(['left', 'right', 'both'] as const)}
        change={(hand) => change({ hand })} />}
      <SelectField label="Máy quay" value={config.camera} options={options(tomHungCameraPresets)} change={(camera) => change({ camera })} />
      <SelectField label="Bố cục" value={config.family} options={options(CompositionFamilySchema.options)} change={(family) => change({ family })} />
      <SelectField label="Tông màu" value={config.mood} options={options(ColorMoodSchema.options)} change={(mood) => change({ mood })} />
    </div>
    <fieldset className="vfx">
      <legend>Lớp kiểm tra</legend>
      {(Object.keys(debugLabels) as (keyof ExplorerDebugOverlay)[]).map((flag) =>
        <label key={flag}><input type="checkbox" checked={debug[flag] ?? false}
          onChange={(event) => setDebug({ ...debug, [flag]: event.currentTarget.checked })} /> {debugLabels[flag]}</label>)}
    </fieldset>
  </section>;
}

export const StyleExplorerApp: React.FC = () => {
  const [query] = useState(() => new URLSearchParams(window.location.search));
  const [mode, setMode] = useState<'styles' | 'motions' | 'reel'>(() =>
    query.get('tab') === 'performance-reel' ? 'reel' : query.get('tab') === 'motion-library' ? 'motions' : 'styles');
  const [filter, setFilter] = useState<'all' | StyleDimension>('all');
  const [styleId, setStyleId] = useState(() => getStylePack(query.get('style') ?? '').id);
  const [shot, setShot] = useState(() => initialShot(query, styleId));
  const [aspect, setAspect] = useState<'9:16' | '16:9'>(() =>
    styleId === 'cinematic-pixel-v1' || ((styleId === cosmicStyleId || styleId === motionStyleId) && query.get('aspect') === '16:9') ? '16:9' : '9:16');
  const [renderer, setRenderer] = useState<'hd2d-three' | 'hd2d-25d'>('hd2d-three');
  const [initialFrame, setInitialFrame] = useState(0);
  const [captionMode, setCaptionMode] = useState<CaptionMode>(() => aspect === '16:9' ? 'cinematic' : 'karaoke');
  const [drafts, setDrafts] = useState<Record<string, CaptionStyle>>(() =>
    Object.fromEntries(listStylePacks('all').map(({ id }) => [id, loadCaption(id)])));
  const [safeArea, setSafeArea] = useState(false);
  const [hostDebug, setHostDebug] = useState<ExplorerDebugOverlay>({});
  const [hostConfig, setHostConfig] = useState<TomHungPreviewConfig>(() => {
    const asset = query.get('asset');
    const prop = attachmentKinds.find((kind) => TOMHUNG_PROP_KINDS[kind] === asset);
    const motion = tomHungMotions.find((value) => value === query.get('motion'));
    return prop ? { ...defaultTomHungPreview, attachment: prop, motion: motion ?? 'hold-object' }
      : { ...defaultTomHungPreview, motion: motion ?? defaultTomHungPreview.motion };
  });
  const [explanationKind, setExplanationKind] = useState<ExplanationKind>(() =>
    explanationKinds.find((kind) => kind === query.get('asset')) ?? explanationKinds[0]);
  const [status, setStatus] = useState('');
  const player = useRef<PlayerRef>(null);
  const [soundId, setSoundId] = useState('');
  const [soundFailed, setSoundFailed] = useState(false);
  const previewSound = previewSounds.find(({ id }) => id === soundId);
  const style = getStylePack(styleId);
  const hd2d = style.dimension === 'hd-2d';
  const landscape = aspect === '16:9';
  const cosmic = style.renderer === 'svg-cosmic';
  const motion = style.renderer === 'svg-motion';
  const primitive = motionPrimitiveKinds.find((kind) => kind === query.get('asset'));
  const motionScenes = useMemo(() => motion ? motionSampleScenes(landscape ? 1920 : 1080, landscape ? 1080 : 1920, primitive) : [], [motion, landscape, primitive]);
  const isTomHung = motion && shot.id === tomHungCosmicShotId;
  const hostShots = useMemo(() => isTomHung
    ? [tomHungPreviewShot(landscape ? 1920 : 1080, landscape ? 1080 : 1920, hostConfig)] : undefined, [isTomHung, landscape, hostConfig]);
  const isExplanationToolkit = motion && shot.id === explanationToolkitShotId;
  const explanationShots = useMemo(() => isExplanationToolkit
    ? [explanationPreviewShot(landscape ? 1920 : 1080, landscape ? 1080 : 1920, explanationKind)]
    : undefined, [isExplanationToolkit, landscape, explanationKind]);
  const motionShots = hostShots ?? explanationShots ?? motionScenes.find(([first]) => first.id === shot.id);
  const probeStates = motionShots?.[0].motionScene?.objects.find(({ kind }) => kind === 'guide-probe-v1')?.probeStates;
  const samples = sceneSamples(styleId);
  const visibleStyles = listStylePacks(filter);
  const characterOptions = visualRegistry.characters.filter(({ rigId }) => style.compatibleRigs?.includes(rigId));
  const backgroundOptions = visualRegistry.backgrounds.filter(({ supportedDimensions, compatibleRigs }) =>
    supportedDimensions.includes(style.dimension) && !compatibleRigs?.includes(cosmicRig));
  const motionOptions = visualRegistry.motions.filter(({compatibleRigs}) =>
    !compatibleRigs?.includes(cosmicRig) && compatibleRigs?.some((rig) => style.compatibleRigs?.includes(rig)));
  const prop = shot.props?.find(({id,instanceId}) => shot.interaction?.targetPropId === (instanceId ?? id)) ?? shot.props?.[0];
  const selectedActor = shot.characters?.find(({id}) => id === shot.character);
  const caption = drafts[styleId];
  const selectedStyle = useMemo(() => ({
    ...style,captionDefaults:caption,renderer:hd2d ? renderer : style.renderer,
  }),[style,caption,hd2d,renderer]);
  const scene = useMemo(() => BriefSchema.parse({
    ...(hd2d ? hd2dSampleBrief() : benchmarkBrief),style:styleId,
    ...(cosmic || motion ? { id: `${styleId}-preview`, title: shot.cosmicScene?.headline ?? style.name } : {}),
    width:landscape ? 1920 : 1080,height:landscape ? 1080 : 1920,captionMode,
    caption:{...caption,fontFamily:caption.fontFamily.trim() || style.captionDefaults.fontFamily,
      safeZone:landscape ? 'landscape-16x9' : 'mobile-9x16',maxLines:2},
    shots:motionShots ?? [hd2d ? {...shot,chapterTitle:'Chiếc đèn cuối cùng',caption:[
      {text:'Chiếc',startFrame:0,endFrame:20},{text:'đèn',startFrame:20,endFrame:40},
      {text:'cuối cùng.',startFrame:40,endFrame:shot.durationFrames ?? 90},
    ]} : shot],
  }),[styleId,style,caption,shot,hd2d,cosmic,motion,motionShots,landscape,captionMode]);
  const timeline = useMemo(() => compileVisualPreview(scene,visualRegistry,audioRegistry),[scene]);
  const render = useMemo(() => ({timeline,styleOverride:selectedStyle}),[timeline,selectedStyle]);
  const contacts = timeline.shots[0].contactEvents;

  function updateHostConfig(change: Partial<TomHungPreviewConfig>) {
    setHostConfig((current) => ({ ...current, ...change }));
    if (change.motion || change.brand) player.current?.seekTo(0);
    setStatus('');
  }

  function editCaption(change: Partial<CaptionStyle>) {
    setDrafts((current) => ({ ...current, [styleId]: { ...current[styleId], ...change } }));
    setStatus('');
  }

  function selectStyle(id: string) {
    const next = getStylePack(id);
    const nextHd2d = next.dimension === 'hd-2d';
    const nextCosmic = next.renderer === 'svg-cosmic';
    const nextMotion = next.renderer === 'svg-motion';
    if (nextHd2d !== hd2d || nextCosmic !== cosmic || nextMotion !== motion) {
      player.current?.pause();
      player.current?.seekTo(0);
      setInitialFrame(0);
      setShot(initialShot(new URLSearchParams(), id));
      setAspect(nextHd2d ? '16:9' : '9:16');
      setCaptionMode(nextHd2d ? 'cinematic' : 'karaoke');
    }
    setStyleId(id);
    setStatus('');
  }

  function changeAspect(value: typeof aspect) {
    setAspect(value);
    if (cosmic || motion) setCaptionMode(value === '16:9' ? 'cinematic' : 'karaoke');
  }

  function changeRenderer(value: typeof renderer) {
    setInitialFrame(player.current?.getCurrentFrame() ?? 0);
    setRenderer(value);
  }

  function changeFilter(value: typeof filter) {
    setFilter(value);
    if (value !== 'all' && style.dimension !== value) selectStyle(listStylePacks(value)[0].id);
  }

  function save(exportFile: boolean) {
    const result = StylePackSchema.safeParse(selectedStyle);
    if (!result.success) {
      setStatus('Kiểm tra tên phông và các giá trị phụ đề.');
      return;
    }
    const json = JSON.stringify(exportFile ? {stylePack:result.data,scene} : result.data,null,2) + '\n';
    if (!exportFile) {
      try {
        localStorage.setItem(storageKey + styleId, json);
        setStatus('Đã lưu StylePack trên trình duyệt.');
      } catch {
        setStatus('Không lưu được trên trình duyệt. Bạn có thể tải JSON.');
      }
      return;
    }
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${styleId}.scene.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus('Đã xuất StylePack và cảnh.');
  }

  return (
    <div className="explorer">
      <header className="explorer-header">
        <h1>Style Explorer</h1>
        {mode === 'styles' && <div className="actions">
          <button type="button" onClick={() => save(false)}>Lưu cục bộ</button>
          <button type="button" className="primary" onClick={() => save(true)}>{isTomHung ? 'Xuất cấu hình JSON' : 'Tải JSON'}</button>
        </div>}
        {mode === 'styles' && <p className="status" role="status">{status}</p>}
      </header>

      <nav className="explorer-modes" aria-label="Explorer mode">
        <button type="button" aria-pressed={mode === 'styles'} onClick={() => setMode('styles')}>Styles</button>
        <button type="button" aria-pressed={mode === 'motions'} onClick={() => setMode('motions')}>Motion Library</button>
        <button type="button" aria-pressed={mode === 'reel'} onClick={() => setMode('reel')}>TomHưng Reel</button>
      </nav>
      {mode === 'motions' ? <MotionLibraryPanel visualRegistry={visualRegistry} initialAsset={query.get('asset')} initialPreset={query.get('preset')} />
        : mode === 'reel' ? <PerformanceReelPanel /> : <div className="workbench">
        <main className="preview" aria-label="Xem trước">
          <div className="preview-toolbar">
            <label className="shot-picker">
              <span>{cosmic ? 'Mẫu sơ đồ' : 'Cảnh mẫu'}</span>
              <select value={shot.id} onChange={(event) => {
                const next = samples.find(({ id }) => id === event.target.value);
                if (next) {
                  player.current?.seekTo(0);
                  setInitialFrame(0);
                  setShot(next);
                }
              }}>
                {samples.map(({ id }) => <option key={id} value={id}>{shotLabels[id] ?? id}</option>)}
              </select>
            </label>
            {isExplanationToolkit && <div className="shot-picker">
              <SelectField label="Minh họa khoa học" value={explanationKind}
                options={explanationKinds.map((kind) => ({ value: kind, label: explanationKindLabels[kind] }))}
                change={(kind) => { player.current?.seekTo(0); setInitialFrame(0); setExplanationKind(kind); setStatus(''); }} />
            </div>}
            {(hd2d || cosmic || motion) && <div className="aspect-picker" role="group" aria-label="Tỷ lệ khung hình">
              {(['9:16','16:9'] as const).map((value) => (
                <button type="button" key={value} aria-pressed={aspect === value} onClick={() => changeAspect(value)}>{value}</button>
              ))}
            </div>}
            {cosmic && shot.cosmicScene && <div className="shot-picker">
              <SelectField label={landscape ? 'Bố cục dọc · 16:9 dùng khung' : 'Bố cục dọc'} value={shot.cosmicScene.layout ?? 'auto'}
                options={cosmicLayouts.map((value) => ({ value, label: cosmicLayoutLabels[value] }))}
                change={(layout) => {
                  if (shot.cosmicScene) setShot({ ...shot, cosmicScene: { ...shot.cosmicScene, layout: layout === 'auto' ? undefined : layout } });
                }} />
            </div>}
            {!isTomHung && <label className="safe-toggle"><input type="checkbox" checked={safeArea}
              onChange={(event) => setSafeArea(event.target.checked)} /> Vùng an toàn</label>}
          </div>
          <div className="viewport">
            <div className={landscape ? 'landscape' : 'portrait'}>
              <MotionExplorerDebugContext.Provider value={isTomHung ? hostDebug : undefined}>
                <Player key={selectedStyle.renderer ?? 'svg'} ref={player} component={Film} inputProps={render}
                durationInFrames={timeline.totalFrames} initialFrame={Math.min(initialFrame,timeline.totalFrames-1)}
                compositionWidth={timeline.width}
                errorFallback={({error}) => (
                  <div className="preview-error">
                    {hd2d && renderer === 'hd2d-three'
                      ? <button type="button" onClick={() => changeRenderer('hd2d-25d')}>Dùng 2.5D Canvas</button>
                      : <p>{error.message}</p>}
                  </div>
                )}
                compositionHeight={timeline.height} fps={timeline.fps} loop style={{width:'100%',height:'100%'}} />
              </MotionExplorerDebugContext.Provider>
              {safeArea && !isTomHung && <div className={!landscape && (motion || cosmic && shot.cosmicScene?.layout !== 'boxed-legacy') ? 'safe-area shorts-safe-area' : 'safe-area'}
                aria-hidden="true" />}
            </div>
          </div>
          <PlaybackControls key={selectedStyle.renderer ?? 'svg'} player={player} duration={timeline.totalFrames} />
          <KeyframeStrip render={render} player={player} />
          {probeStates && <div className="contact-bar" role="group" aria-label="Tư thế đầu dò">
            {probeStates.map(({ frame, pose }) => <button type="button" key={frame}
              onClick={() => { player.current?.pause(); player.current?.seekTo(frame + 6); }}>{pose}</button>)}
          </div>}
          {isTomHung && <details id="tomhung-specimens" className="motion-specimens" open={query.get('specimens') === '1'}>
            <summary>Mẫu TomHưng</summary>
            <div className="host-specimen-gallery">
              <TomHungModelSheetSvg />
              <div className="host-pose-picker" role="group" aria-label="Chọn góc TomHưng">
                {TOMHUNG_RIG_SPEC.facings.map((facing) => <button type="button" key={facing}
                  aria-pressed={hostConfig.facing === facing} onClick={() => updateHostConfig({ facing })}>{facing}</button>)}
              </div>
              <TomHungPoseSheetSvg />
              <TomHungExpressionSheetSvg />
              {BrandSignatureVariantSchema.options.map((variant) => <div key={variant}>
                <button type="button" aria-pressed={hostConfig.motion === 'brand-signature' && hostConfig.brand === variant}
                  onClick={() => updateHostConfig({ motion: 'brand-signature', brand: variant })}>{variant}</button>
                <TomHungBrandSignatureStripSvg variant={variant} />
              </div>)}
            </div>
          </details>}
          {motion && <details id="motion-specimens" className="motion-specimens" open={query.get('specimens') === '1'}>
            <summary>Mẫu minh họa hành tinh và đầu dò</summary>
            <OriginalAssetSpecimenSvg />
          </details>}
          <div className="contact-bar">
            <small>{aspect} · 30 fps{!motion && ' · Phụ đề định thời mẫu'}</small>
            {contacts.map((contact) => (
              <button type="button" key={`${contact.type}-${contact.localFrame}`}
                onClick={() => { player.current?.pause(); player.current?.seekTo(contact.localFrame); }}>
                {contact.type === 'footstep' ? 'Bước chân' : contact.type === 'success' ? 'Tiếp đất' : contact.type} · f{contact.localFrame}
              </button>
            ))}
          </div>
        </main>

        <aside className="inspector" aria-label="Tùy chỉnh phong cách">
          <section aria-labelledby="styles-heading">
            <h2 id="styles-heading">Phong cách</h2>
            <div className="filters" role="group" aria-label="Lọc phong cách theo chiều">
              {(['all', '2d', '2.5d','hd-2d'] as const).map((value) => (
                <button type="button" key={value} aria-pressed={filter === value} onClick={() => changeFilter(value)}>
                  {value === 'all' ? 'Tất cả' : value.toUpperCase()}
                </button>
              ))}
            </div>
            <div className="style-list">
              {visibleStyles.map((entry) => (
                <button type="button" key={entry.id} aria-pressed={styleId === entry.id} onClick={() => selectStyle(entry.id)}>
                  <span>{entry.id === 'stickman-original-v1' ? 'Stickman Original' : entry.name}</span>
                  <span className="dim">{entry.dimension.toUpperCase()}</span>
                </button>
              ))}
            </div>
            <ul className="palette" aria-label="Bảng màu">
              {Object.entries(style.palette).map(([name, color]) => (
                <li key={name} title={`${paletteLabels[name]} ${color}`}>
                  <span style={{ background: color }} aria-label={color} />
                  {paletteLabels[name]}
                </li>
              ))}
            </ul>
          </section>
          {isTomHung && <TomHungControls config={hostConfig} change={updateHostConfig} debug={hostDebug} setDebug={setHostDebug} />}
          {!motion && <section aria-labelledby="scene-heading">
            <h2 id="scene-heading">Thư viện cảnh</h2>
            <div className="fields">
              {!cosmic && ([
                ['character', 'Nhân vật', characterOptions],
                ['background', 'Bối cảnh', backgroundOptions],
                ['motion', 'Chuyển động', motionOptions],
                ['expression', 'Biểu cảm', visualRegistry.expressions.filter(({compatibleRigs}) =>
                  compatibleRigs?.some((rig) => style.compatibleRigs?.includes(rig)))],
              ] as const).map(([key, label, entries]) => (
                <label key={key}>
                  <span>{label}</span>
                  <select value={shot[key]} onChange={(event) => setShot(editShot(shot,{[key]:event.target.value}))}>
                    {entries.map((entry) => (
                      <option key={entry.id} value={entry.id}>{'name' in entry ? entry.name : assetLabels[entry.id] ?? entry.id}</option>
                    ))}
                  </select>
                </label>
              ))}
              {cosmic && <SelectField label="Chuyển động" value={shot.motion}
                options={cosmicMotions.map(({ id }) => ({ value: id, label: assetLabels[id] }))}
                change={(motion) => setShot({ ...shot, motion })} />}
              <SelectField label="Máy quay" value={shot.camera}
                options={options(hd2d ? CameraPresetSchema.options : ['static','push','pull','pan-left','pan-right'] as const)}
                change={(camera) => setShot({...shot,camera})} />
              {hd2d && shot.character === tomhungId && <>
                <SelectField label="Mũ trùm" value={selectedActor?.variant?.hood ?? 'down'}
                  options={options(['down','up'] as const)} change={(hood) => setShot(editTomhungPose(shot,{hood}))} />
                <SelectField label="Hướng nhìn" value={selectedActor?.facing ?? (['walk','run','carry'].includes(shot.motion) ? 'right' : 'front')} options={options(tomhungDirections)}
                  change={(facing) => setShot(editTomhungPose(shot,{facing}))} />
              </>}
              {hd2d && <>
                <SelectField label="Ánh sáng" value={shot.lighting ?? 'daylight'} options={options(LightingPresetSchema.options)}
                  change={(lighting) => setShot({...shot,lighting})} />
                <SelectField label="Đạo cụ" value={prop?.id ?? ''} options={[
                  {value:'',label:'Không có'},...options(visualRegistry.props.filter(({ compatibleRigs }) => !compatibleRigs?.includes(motionStyleId)).map(({ id }) => id)),
                ]} change={(value) => setShot(editShot(shot,{},value))} />
                <SelectField label="Trình dựng" value={renderer} options={[
                  {value:'hd2d-three',label:'WebGL'}, {value:'hd2d-25d',label:'2.5D Canvas'},
                ]} change={changeRenderer} />
              </>}
            </div>
            {cosmic && shot.cosmicScene && <label className="safe-toggle">
              <input type="checkbox" checked={shot.cosmicScene.showGuideProbe} onChange={(event) => {
                if (shot.cosmicScene) setShot({ ...shot, cosmicScene: { ...shot.cosmicScene, showGuideProbe: event.target.checked } });
              }} /> Hiện đầu dò
            </label>}
            {hd2d && <fieldset className="vfx">
              <legend>Hiệu ứng</legend>
              {VfxPresetSchema.options.map((preset) => (
                <label key={preset}><input type="checkbox" checked={shot.vfx?.includes(preset) ?? false}
                  onChange={(event) => setShot({...shot,vfx:event.target.checked
                    ? [...(shot.vfx ?? []),preset] : shot.vfx?.filter((value) => value !== preset)})} />{preset}</label>
              ))}
            </fieldset>}
          </section>}
          <section className="sound-preview" aria-labelledby="sound-heading">
            <h2 id="sound-heading">Nghe thử SFX</h2>
            <SelectField label="ID âm thanh" value={soundId} options={soundOptions}
              change={(id) => { setSoundFailed(false); setSoundId(id); }} />
            {previewSound && <audio key={soundId} aria-label={soundId} controls preload="metadata"
              src={`./${previewSound.path}`} onPlay={() => player.current?.pause()}
              onError={() => setSoundFailed(true)} />}
            {soundFailed && <p role="status">Không tải được tệp âm thanh. Hãy chọn một âm thanh khác.</p>}
          </section>
          <section aria-labelledby="caption-heading">
            <h2 id="caption-heading">Phụ đề</h2>
            <SelectField label="Chế độ" value={captionMode} options={options(CaptionModeSchema.options)} change={setCaptionMode} />
            <label>
              <span>Phông chữ</span>
              <input type="text" maxLength={100} value={caption.fontFamily} required
                onChange={(event) => editCaption({ fontFamily: event.target.value })}
                onBlur={() => editCaption({ fontFamily: caption.fontFamily.trim() || style.captionDefaults.fontFamily })} />
            </label>
            <div className="fields">
              <label><span>Cỡ chữ · {caption.fontSize}px</span>
                <input type="range" min="30" max="100" value={caption.fontSize}
                  onChange={(event) => editCaption({ fontSize: Number(event.target.value) })} />
              </label>
              <label><span>Độ dày viền · {caption.outlineWidth}px</span>
                <input type="range" min="0" max="20" value={caption.outlineWidth}
                  onChange={(event) => editCaption({ outlineWidth: Number(event.target.value) })} />
              </label>
            </div>
            <div className="color-fields">
              {captions.map(([key, label]) => (
                <label key={key}><span>{label}</span>
                  <input type="color" value={caption[key]}
                    onChange={(event) => editCaption({ [key]: event.target.value })} />
                </label>
              ))}
            </div>
          </section>
        </aside>
      </div>}
    </div>
  );
};
