import { Player, type PlayerRef } from '@remotion/player';
import React, { useMemo, useRef, useState } from 'react';
import { useCurrentFrame } from 'remotion';
import {
  CameraDirectorPresetSchema, MotionEasingSchema, MotionLoopModeSchema, ObjectMotionLayerSchema,
  type CameraDirectorPreset, type ObjectMotionLayer,
} from '../../contracts/motion.schema.ts';
import type { CompiledShot } from '../../contracts/timeline.schema.ts';
import type { VisualRegistry } from '../../contracts/registry.schema.ts';
import { CosmicMotionStage } from '../visual/motion-engine/CosmicMotionStage.tsx';
import { getMotionPreset, listMotionPresets } from '../visual/motion-engine/motion-library.ts';
import { getStylePack } from '../visual/styles/index.ts';
import {
  defaultLibraryLayers, libraryCameraDirector, motionLibraryFrames, motionLibraryKinds, motionLibraryShot, motionLibrarySlots,
  type MotionLibraryKind,
} from './motionLibrarySamples.ts';
import { PlaybackControls } from './PlaybackControls.tsx';
import { SelectField } from './SceneControls.tsx';

const duration = motionLibraryFrames;
const fps = 30;
const stylePack = getStylePack('cosmic-motion-v1');
const options = <T extends string,>(values: readonly T[]) => values.map((value) => ({ value, label: value }));
const sliderFields = [
  { key: 'speed', label: 'Speed', min: .05, max: 10, step: .05 },
  { key: 'amplitude', label: 'Amplitude', min: 0, max: 4, step: .05 },
  { key: 'phaseOffset', label: 'Phase offset', min: -2, max: 2, step: .05 },
] as const;

function MotionPreview({ shot, width, height, visualRegistry }: { shot: CompiledShot; width: number; height: number; visualRegistry: VisualRegistry }) {
  const localFrame = useCurrentFrame();
  return <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="100%" aria-label="Motion preview" role="img">
    <CosmicMotionStage shot={shot} width={width} height={height} fps={fps} stylePack={stylePack} localFrame={localFrame} visualRegistry={visualRegistry} />
  </svg>;
}

export function MotionLibraryPanel({ visualRegistry, initialAsset, initialPreset }: {
  visualRegistry: VisualRegistry; initialAsset?: string | null; initialPreset?: string | null;
}) {
  const [kind, setKind] = useState<MotionLibraryKind>(() => motionLibraryKinds.find((asset) => asset === initialAsset) ?? 'earth');
  const [layers, setLayers] = useState(() => {
    const defaults = defaultLibraryLayers(kind);
    return initialPreset && listMotionPresets({ kind }).some(({ id }) => id === initialPreset)
      ? [ObjectMotionLayerSchema.parse({ presetId: initialPreset }), undefined, undefined] : defaults;
  });
  const [camera, setCamera] = useState<CameraDirectorPreset>('slow-push-in');
  const [portrait, setPortrait] = useState(false);
  const [status, setStatus] = useState('');
  const player = useRef<PlayerRef>(null);
  const jsonField = useRef<HTMLTextAreaElement>(null);
  const [width, height] = portrait ? [1080, 1920] : [1920, 1080];
  const presets = useMemo(() => listMotionPresets({ kind }), [kind]);
  const director = useMemo(() => libraryCameraDirector(camera), [camera]);
  const enabledLayers = useMemo(() => layers.filter((layer) => layer !== undefined), [layers]);
  const shot = useMemo(() => motionLibraryShot(kind, enabledLayers, director, width, height), [kind, enabledLayers, director, width, height]);
  const json = JSON.stringify({ motionLayers: enabledLayers, cameraDirector: director }, null, 2);

  function setLayer(index: number, next: ObjectMotionLayer | undefined) {
    setLayers((current) => current.map((layer, i) => i === index ? next : layer));
    setStatus('');
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(json);
      setStatus('JSON copied.');
    } catch {
      jsonField.current?.focus();
      jsonField.current?.select();
      setStatus('JSON selected for copying.');
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([`${json}\n`], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${kind}.motion.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus('JSON exported.');
  }

  return <div className="workbench motion-library">
    <main className="preview" aria-label="Motion Library preview">
      <div className="preview-toolbar">
        <h2>Motion preview</h2>
        <label className="safe-toggle">
          <input type="checkbox" checked={portrait} onChange={(event) => setPortrait(event.currentTarget.checked)} /> 9:16 mobile preview
        </label>
      </div>
      <div className="viewport">
        <div className={portrait ? 'portrait' : 'landscape'}>
          <Player ref={player} component={MotionPreview} inputProps={{ shot, width, height, visualRegistry }} fps={fps}
            durationInFrames={duration} compositionWidth={width} compositionHeight={height} loop
            style={{ width: '100%', height: '100%' }} />
        </div>
      </div>
      <PlaybackControls player={player} duration={duration} silent />
      <section className="motion-snippet" aria-label="Motion settings JSON">
        <label>Motion settings JSON<textarea ref={jsonField} value={json} readOnly spellCheck={false} rows={9} /></label>
        <div className="motion-export">
          <button type="button" onClick={() => void copy()}>Copy JSON</button>
          <button type="button" className="primary" onClick={download}>Export JSON</button>
          <p role="status">{status}</p>
        </div>
      </section>
    </main>
    <aside className="inspector" aria-label="Motion settings">
      <section className="motion-subject">
        <SelectField label="Cosmic object" value={kind} options={options(motionLibraryKinds)} change={(next) => {
          setKind(next);
          setLayers(defaultLibraryLayers(next));
          player.current?.seekTo(0);
          setStatus('');
        }} />
        <SelectField label="Camera Director" value={camera} options={options(CameraDirectorPresetSchema.options)} change={(next) => {
          setCamera(next);
          setStatus('');
        }} />
      </section>
      {motionLibrarySlots.map((slot, index) => {
        const layer = layers[index];
        const metadata = layer && getMotionPreset(layer.presetId);
        return <section className="motion-layer" key={slot}>
          <SelectField label={`${slot[0].toUpperCase()}${slot.slice(1)} motion`} value={layer?.presetId ?? ''}
            options={[{ value: '', label: 'None' }, ...options(presets.map(({ id }) => id))]}
            change={(presetId) => setLayer(index, presetId ? ObjectMotionLayerSchema.parse({ presetId, slot }) : undefined)} />
          {layer && metadata && <>
            <p>{metadata.semanticPurpose}</p>
            <div className="fields">
              <SelectField label="Loop mode" value={layer.loopMode ?? metadata.loopMode} options={options(MotionLoopModeSchema.options)}
                change={(loopMode) => setLayer(index, { ...layer, loopMode })} />
              <SelectField label="Easing" value={layer.easing ?? metadata.easing} options={options(MotionEasingSchema.options)}
                change={(easing) => setLayer(index, { ...layer, easing })} />
            </div>
            {sliderFields.map(({ key, label, min, max, step }) => <label className="motion-slider" key={key}>
              <span>{label} <output>{layer[key].toFixed(2)}</output></span>
              <input type="range" min={min} max={max} step={step} value={layer[key]}
                onChange={(event) => setLayer(index, { ...layer, [key]: Number(event.target.value) })} />
            </label>)}
          </>}
        </section>;
      })}
    </aside>
  </div>;
}
