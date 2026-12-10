import fs from 'node:fs';
import path from 'node:path';
import type { Brief, BriefShot } from '../../contracts/brief.schema.ts';
import type { CameraDirectorSpec, MotionDirectionBeat, MotionObjectSpec } from '../../contracts/motion.schema.ts';

const root = process.cwd();

function copySupportingFiles(srcDir: string, dstDir: string, oldId: string, newId: string) {
  fs.mkdirSync(dstDir, { recursive: true });
  for (const name of ['script.md', 'source-ledger.json', 'claim-ledger.json', 'comprehension-questions.json', 'vo.manifest.json']) {
    const srcPath = path.join(srcDir, name);
    if (!fs.existsSync(srcPath)) continue;
    let raw = fs.readFileSync(srcPath, 'utf8');
    raw = raw.split(oldId).join(newId);
    fs.writeFileSync(path.join(dstDir, name), raw, 'utf8');
  }
}

function addLayer(obj: MotionObjectSpec, presetId: string, slot: 'primary' | 'secondary' | 'environmental' | 'lighting' | 'interaction', opts: { speed?: number; amplitude?: number; loopMode?: 'continuous' | 'ping-pong' | 'one-shot' | 'procedural' | 'track-following' } = {}) {
  obj.motionLayers ??= [];
  if (!obj.motionLayers.some((l) => l.presetId === presetId)) {
    obj.motionLayers.push({
      presetId,
      slot,
      enabled: true,
      weight: 1,
      speed: opts.speed ?? 1,
      amplitude: opts.amplitude ?? 1,
      phaseOffset: 0,
      blendInFrames: 0,
      blendOutFrames: 0,
      ...(opts.loopMode ? { loopMode: opts.loopMode } : {}),
    });
  }
}

function upgradeCommonShotMotion(shot: BriefShot, director: CameraDirectorSpec, transitionType: string, beatExtra?: Partial<MotionDirectionBeat>): MotionDirectionBeat {
  shot.camera = director.preset === 'pullback-reveal' || director.preset === 'extreme-scale-pullback' || director.preset === 'camera-settle' ? 'pull' : 'push';
  const ms = shot.motionScene!;
  ms.cameraTrack = [];
  ms.cameraDirector = director;
  if (ms.transition && transitionType !== 'none') {
    ms.transition.type = transitionType as NonNullable<typeof ms.transition>['type'];
    ms.transition.overlapFrames = Math.max(8, ms.transition.overlapFrames || 10);
  } else if (transitionType !== 'none') {
    ms.transition = { type: transitionType as any, overlapFrames: 10 };
  }

  for (const cue of ms.textCues ?? []) {
    if (cue.role === 'title' && cue.animation === 'masked-rise') {
      cue.animation = 'characterless-kinetic-title';
    } else if (cue.role === 'educational-callout' && cue.animation === 'masked-rise') {
      cue.animation = 'highlight-wipe';
    }
  }

  for (const obj of ms.objects) {
    obj.persistMotionPhase = true;
    if (obj.kind === 'earth') {
      obj.metadata = { ...obj.metadata, axialRotationDegPerSec: 24, cloudDriftSpeed: 2.2 };
      addLayer(obj, 'earth-axial-spin', 'primary', { speed: 1.15, loopMode: 'continuous' });
      addLayer(obj, 'cloud-band-drift', 'secondary', { speed: 1.1, loopMode: 'continuous' });
    } else if (obj.kind === 'black-hole') {
      obj.metadata = { ...obj.metadata, diskSpinSpeed: 2.5 };
      addLayer(obj, 'accretion-disk-spin', 'primary', { speed: 1.4, loopMode: 'continuous' });
      addLayer(obj, 'infall-particle-spiral', 'secondary', { speed: 1.5, loopMode: 'continuous' });
      addLayer(obj, 'gravitational-lensing-shimmer', 'lighting', { speed: 1.2, loopMode: 'procedural' });
    } else if (obj.kind === 'sun') {
      addLayer(obj, 'solar-corona-pulse', 'primary', { speed: 1.2, loopMode: 'continuous' });
      addLayer(obj, 'solar-plasma-shimmer', 'lighting', { speed: 1.1, loopMode: 'procedural' });
    } else if (obj.kind === 'saturn') {
      addLayer(obj, 'saturn-ring-rotation', 'primary', { speed: 1.25, loopMode: 'continuous' });
      addLayer(obj, 'saturn-ring-shimmer', 'lighting', { speed: 1.1, loopMode: 'procedural' });
    } else if (obj.kind === 'galaxy') {
      obj.metadata = { ...obj.metadata, spiralArms: 4 };
      addLayer(obj, 'galaxy-spiral-rotation', 'primary', { speed: 1.4, loopMode: 'continuous' });
    } else if (obj.kind === 'tangent-arrow' || obj.kind === 'distance-track') {
      addLayer(obj, 'vector-flow-pulse', 'secondary', { speed: 1.3, loopMode: 'continuous' });
    } else if (obj.kind === 'tomhung-cosmic-v1') {
      addLayer(obj, 'gentle-float', 'secondary', { speed: 1.05, amplitude: 0.9, loopMode: 'continuous' });
      addLayer(obj, 'breathe-scale', 'secondary', { speed: 1.0, amplitude: 0.9, loopMode: 'continuous' });
    }
  }

  const primaryObj = ms.objects.find((o) => o.isHero && o.kind !== 'tomhung-cosmic-v1') ?? ms.objects[0];
  const tomObj = ms.objects.find((o) => o.kind === 'tomhung-cosmic-v1');
  const beat: MotionDirectionBeat = {
    shotId: shot.id,
    primarySubject: primaryObj?.id ?? 'scene',
    primaryMotionPreset: primaryObj?.motionLayers?.[0]?.presetId ?? 'gentle-float',
    secondaryMotionPresets: primaryObj?.motionLayers?.slice(1).map((l) => l.presetId) ?? [],
    cameraPreset: director.preset,
    cameraIntent: director.intent,
    transitionType,
    tomHungAction: tomObj?.tomhungStates?.map((s) => s.motion).join(' -> ') ?? 'offscreen',
  motionEventSfx: (ms.motionEvents ?? []).map((e) => e.motionCategory ?? e.type),
    ...beatExtra,
  };
  ms.motionDirectionBeat = beat;
  return beat;
}

function buildM3() {
  const srcDir = path.join(root, 'projects/cosmic-dieu-gi-xay-ra-neu-ban-roi-vao-ho-den');
  const newId = 'cosmic-m3-black-hole-cinematic';
  const dstDir = path.join(root, 'projects', newId);
  copySupportingFiles(srcDir, dstDir, 'cosmic-dieu-gi-xay-ra-neu-ban-roi-vao-ho-den', newId);

  const brief = JSON.parse(fs.readFileSync(path.join(srcDir, 'brief.json'), 'utf8')) as Brief;
  brief.id = newId;
  brief.title = 'M3 Hố Đen Cinematic: Điều gì xảy ra nếu bạn rơi vào hố đen?';
  brief.motionTimeline!.runtimeVersion = 'cosmic-motion-1.3.0';
  if (brief.motionTimeline?.visualExplanationPlan) {
    brief.motionTimeline.visualExplanationPlan.briefId = newId;
  }

  const configs: Array<{ cam: CameraDirectorSpec; trans: string }> = [
    { cam: { preset: 'dramatic-push-in', intent: 'establish', targetObjectId: 'black-hole', fromZoom: 0.94, toZoom: 1.22, amplitude: 1, easing: 'ease-in-out', settleRatio: 0.14, startRatio: 0, endRatio: 1 }, trans: 'none' },
    { cam: { preset: 'focus-shift', intent: 'compare', targetObjectId: 'observer', secondaryTargetObjectId: 'black-hole', fromZoom: 1.06, toZoom: 1.0, amplitude: 0.85, easing: 'ease-in-out', settleRatio: 0.12, startRatio: 0, endRatio: 1 }, trans: 'zoom-through' },
    { cam: { preset: 'zoom-through', intent: 'discover', targetObjectId: 'black-hole', fromZoom: 0.96, toZoom: 1.28, amplitude: 1, easing: 'ease-in-out', settleRatio: 0.12, startRatio: 0, endRatio: 1 }, trans: 'camera-zoom' },
    { cam: { preset: 'macro-reveal', intent: 'emphasize', targetObjectId: 'traveler', fromZoom: 1.24, toZoom: 0.98, amplitude: 1, easing: 'ease-in-out', settleRatio: 0.14, startRatio: 0, endRatio: 1 }, trans: 'foreground-wipe' },
    { cam: { preset: 'horizontal-pan', intent: 'compare', panX: 70, fromZoom: 0.98, toZoom: 1.06, amplitude: 0.85, easing: 'smoothstep', settleRatio: 0.1, startRatio: 0, endRatio: 1 }, trans: 'camera-zoom' },
    { cam: { preset: 'camera-settle', intent: 'resolve', targetObjectId: 'black-hole', fromZoom: 1.22, toZoom: 0.96, amplitude: 1, easing: 'ease-out', settleRatio: 0.2, startRatio: 0, endRatio: 1 }, trans: 'match-position' },
  ];

  const beats = brief.shots.map((shot, i) => {
    const c = configs[i];
    if (shot.id === 's04_tides') {
      const trav = shot.motionScene!.objects.find((o) => o.id === 'traveler');
      if (trav) addLayer(trav, 'tidal-stretch', 'interaction', { speed: 1, loopMode: 'one-shot' });
    }
    return upgradeCommonShotMotion(shot, c.cam, c.trans);
  });
  brief.motionTimeline!.motionDirectionPlan = { schemaVersion: '1.0', briefId: newId, beats };
  fs.writeFileSync(path.join(dstDir, 'brief.json'), `${JSON.stringify(brief, null, 2)}\n`, 'utf8');
}

function buildM4() {
  const srcDir = path.join(root, 'projects/cosmic-vu-tru-lon-den-muc-nao');
  const newId = 'cosmic-m4-universe-scale-cinematic';
  const dstDir = path.join(root, 'projects', newId);
  copySupportingFiles(srcDir, dstDir, 'cosmic-vu-tru-lon-den-muc-nao', newId);

  const brief = JSON.parse(fs.readFileSync(path.join(srcDir, 'brief.json'), 'utf8')) as Brief;
  brief.id = newId;
  brief.title = 'M4 Vũ Trụ Cinematic: Vũ trụ lớn đến mức nào?';
  brief.motionTimeline!.runtimeVersion = 'cosmic-motion-1.3.0';
  if (brief.motionTimeline?.visualExplanationPlan) {
    brief.motionTimeline.visualExplanationPlan.briefId = newId;
  }

  // Replace hundreds of static marble cluster/arm dots with real spinning galaxy + nebula-flow primitives
  for (const shot of brief.shots) {
    const ms = shot.motionScene!;
    const hadFakeDots = ms.objects.some((o) => /^(hook-galaxy|arm|cluster)-\d+$/.test(o.id));
    ms.objects = ms.objects.filter((o) => !/^(hook-galaxy|arm|cluster)-\d+$/.test(o.id));
    if (hadFakeDots) {
      const expBeat = brief.motionTimeline?.visualExplanationPlan?.beats.find((b) => b.shotId === shot.id);
      if (expBeat) {
        expBeat.requiredVisualKinds = expBeat.requiredVisualKinds.map((k) => (k === 'marble' ? 'galaxy' : k));
      }
      ms.objects.unshift(
        {
          id: `${shot.id}-nebula`,
          kind: 'nebula-flow',
          layerId: 'nebula',
          position: { x: 540, y: 780 },
          pivot: { x: 0, y: 0 },
          anchor: { x: 0, y: 0 },
          baseRadius: 430,
          rotationDeg: 0,
          scale: 1,
          opacity: 0.9,
          motionLayers: [
            { presetId: 'nebula-drift', slot: 'environmental', enabled: true, weight: 1, speed: 1.15, amplitude: 1, phaseOffset: 0, loopMode: 'procedural', blendInFrames: 0, blendOutFrames: 0 },
          ],
        },
        {
          id: `${shot.id}-galaxy`,
          kind: 'galaxy',
          isHero: shot.id === 's04_milky_way',
          layerId: 'nebula',
          position: { x: 540, y: 760 },
          pivot: { x: 0, y: 0 },
          anchor: { x: 0, y: 0 },
          baseRadius: shot.id === 's04_milky_way' ? 275 : 235,
          rotationDeg: 0,
          scale: 1,
          opacity: 0.92,
          metadata: { spiralArms: 4 },
          motionLayers: [
            { presetId: 'galaxy-spiral-rotation', slot: 'primary', enabled: true, weight: 1, speed: 1.35, amplitude: 1, phaseOffset: 0, loopMode: 'continuous', blendInFrames: 0, blendOutFrames: 0 },
          ],
        },
      );
    }
  }

  const configs: Array<{ cam: CameraDirectorSpec; trans: string }> = [
    { cam: { preset: 'pullback-reveal', intent: 'establish', targetObjectId: 'home', fromZoom: 1.32, toZoom: 0.96, amplitude: 1, easing: 'ease-in-out', settleRatio: 0.12, startRatio: 0, endRatio: 1 }, trans: 'none' },
    { cam: { preset: 'horizontal-pan', intent: 'follow', panX: 75, fromZoom: 1.0, toZoom: 1.1, amplitude: 0.9, easing: 'smoothstep', settleRatio: 0.1, startRatio: 0, endRatio: 1 }, trans: 'zoom-through' },
    { cam: { preset: 'focus-shift', intent: 'compare', targetObjectId: 'home', secondaryTargetObjectId: 'nearest-star', fromZoom: 1.08, toZoom: 0.98, amplitude: 0.9, easing: 'ease-in-out', settleRatio: 0.12, startRatio: 0, endRatio: 1 }, trans: 'foreground-wipe' },
    { cam: { preset: 'extreme-scale-pullback', intent: 'reveal', targetObjectId: 's04_milky_way-galaxy', fromZoom: 2.1, toZoom: 0.95, amplitude: 1, easing: 'ease-in-out', settleRatio: 0.14, startRatio: 0, endRatio: 1 }, trans: 'scale-handoff' },
    { cam: { preset: 'parallax-drift', intent: 'discover', targetObjectId: 'space-grid', panX: 55, panY: -25, fromZoom: 0.98, toZoom: 1.14, amplitude: 1, easing: 'smoothstep', settleRatio: 0.12, startRatio: 0, endRatio: 1 }, trans: 'camera-zoom' },
    { cam: { preset: 'camera-settle', intent: 'resolve', targetObjectId: 'observer', fromZoom: 1.24, toZoom: 0.96, amplitude: 1, easing: 'ease-out', settleRatio: 0.2, startRatio: 0, endRatio: 1 }, trans: 'match-position' },
  ];

  // Keep TomHưng cleanly separated from both Sun and bottom/transition text cues
  for (const shot of brief.shots) {
    const tom = shot.motionScene?.objects.find((o) => o.kind === 'tomhung-cosmic-v1');
    if (tom && shot.id === 's02_sunlight') {
      tom.position = { x: 240, y: 1005 };
      tom.baseRadius = 82;
    } else if (tom && shot.id === 's06_payoff') {
      tom.position = { x: 195, y: 1005 };
      tom.baseRadius = 84;
    }
    if (shot.id === 's03_nearest_star') {
      for (const cue of shot.motionScene?.textCues ?? []) {
        if (cue.id === 'proxima' || cue.id === 'home-label') {
          cue.startFrame = Math.max(cue.startFrame, 12);
        }
      }
    }
  }

  const beats = brief.shots.map((shot, i) => upgradeCommonShotMotion(shot, configs[i].cam, configs[i].trans));
  brief.motionTimeline!.motionDirectionPlan = { schemaVersion: '1.0', briefId: newId, beats };
  fs.writeFileSync(path.join(dstDir, 'brief.json'), `${JSON.stringify(brief, null, 2)}\n`, 'utf8');
}

function buildM5() {
  const srcDir = path.join(root, 'projects/cosmic-tai-sao-chung-ta-khong-cam-thay-trai-dat');
  const newId = 'cosmic-m5-earth-rotation-cinematic';
  const dstDir = path.join(root, 'projects', newId);
  copySupportingFiles(srcDir, dstDir, 'cosmic-tai-sao-chung-ta-khong-cam-thay-trai-dat', newId);

  const brief = JSON.parse(fs.readFileSync(path.join(srcDir, 'brief.json'), 'utf8')) as Brief;
  brief.id = newId;
  brief.title = 'M5 Trái Đất Cinematic: Tại sao chúng ta không cảm thấy Trái Đất đang quay?';
  brief.motionTimeline!.runtimeVersion = 'cosmic-motion-1.3.0';
  if (brief.motionTimeline?.visualExplanationPlan) {
    brief.motionTimeline.visualExplanationPlan.briefId = newId;
  }

  const configs: Array<{ cam: CameraDirectorSpec; trans: string }> = [
    { cam: { preset: 'slow-push-in', intent: 'establish', targetObjectId: 'rotating-earth', fromZoom: 0.96, toZoom: 1.2, amplitude: 1, easing: 'ease-in-out', settleRatio: 0.12, startRatio: 0, endRatio: 1 }, trans: 'none' },
    { cam: { preset: 'macro-reveal', intent: 'discover', targetObjectId: 'common-earth', fromZoom: 1.26, toZoom: 0.98, amplitude: 1, easing: 'ease-in-out', settleRatio: 0.12, startRatio: 0, endRatio: 1 }, trans: 'zoom-through' },
    { cam: { preset: 'subject-tracking', intent: 'follow', targetObjectId: 'tomhung-host', fromZoom: 1.02, toZoom: 1.15, amplitude: 0.9, easing: 'smoothstep', settleRatio: 0.12, startRatio: 0, endRatio: 1 }, trans: 'camera-zoom' },
    { cam: { preset: 'parallax-drift', intent: 'compare', panX: 70, panY: 16, fromZoom: 1.0, toZoom: 1.1, amplitude: 0.9, easing: 'smoothstep', settleRatio: 0.12, startRatio: 0, endRatio: 1 }, trans: 'foreground-wipe' },
    { cam: { preset: 'parallax-orbit-2d', intent: 'emphasize', targetObjectId: 'curve-earth', amplitude: 0.8, easing: 'ease-in-out', settleRatio: 0.12, startRatio: 0, endRatio: 1 }, trans: 'camera-zoom' },
    { cam: { preset: 'camera-settle', intent: 'resolve', targetObjectId: 'sunrise-earth', fromZoom: 1.22, toZoom: 0.98, amplitude: 1, easing: 'ease-out', settleRatio: 0.18, startRatio: 0, endRatio: 1 }, trans: 'match-position' },
  ];

  // Keep TomHưng cleanly separated from both Sun and bottom/transition text cues
  for (const shot of brief.shots) {
    const tom = shot.motionScene?.objects.find((o) => o.kind === 'tomhung-cosmic-v1');
    if (tom && shot.id === 's02_sunlight') {
      tom.position = { x: 240, y: 1005 };
      tom.baseRadius = 82;
    } else if (tom && shot.id === 's06_payoff') {
      tom.position = { x: 195, y: 1005 };
      tom.baseRadius = 84;
    }
    if (shot.id === 's03_nearest_star') {
      for (const cue of shot.motionScene?.textCues ?? []) {
        if (cue.id === 'proxima' || cue.id === 'home-label') {
          cue.startFrame = Math.max(cue.startFrame, 12);
        }
      }
    }
  }

  const beats = brief.shots.map((shot, i) => upgradeCommonShotMotion(shot, configs[i].cam, configs[i].trans));
  brief.motionTimeline!.motionDirectionPlan = { schemaVersion: '1.0', briefId: newId, beats };
  fs.writeFileSync(path.join(dstDir, 'brief.json'), `${JSON.stringify(brief, null, 2)}\n`, 'utf8');
}

buildM3();
buildM4();
buildM5();
console.log('Generated M3, M4, M5 cinematic project directories.');
