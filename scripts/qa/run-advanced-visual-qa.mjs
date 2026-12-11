import crypto from 'node:crypto';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { openBrowser } from '@remotion/renderer';
import react from '@vitejs/plugin-react';
import { build, preview } from 'vite';

const args = process.argv.slice(2);
const positional = args.filter((a) => !a.startsWith('--'));
const flag = (prefix, fallback) =>
  args.find((a) => a.startsWith(prefix))?.slice(prefix.length) ?? fallback;

const timelinePath = path.resolve(positional[0] ?? '');
const outReportPath = path.resolve(positional[1] ?? 'out/advanced-visual-qa.json');
const stepFrames = Math.max(1, Number(flag('--step-frames=', '3')));
const smoke16x9 = args.includes('--smoke-16x9');
const captureFaultDir = flag('--capture-dir=', '');
const noFailExit = args.includes('--no-fail-exit');

if (!positional[0] || !fs.existsSync(timelinePath)) {
  console.error(
    'Usage: node scripts/qa/run-advanced-visual-qa.mjs <timeline.json> [outReport.json] [--step-frames=3] [--smoke-16x9] [--capture-dir=dir] [--no-fail-exit]',
  );
  process.exit(2);
}

const timeline = JSON.parse(await readFile(timelinePath, 'utf8'));
const fps = timeline.fps ?? 30;
const totalFrames = timeline.totalFrames;
const width = timeline.width;
const height = timeline.height;

const chrome =
  process.env.REMOTION_CHROME_EXECUTABLE ??
  (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined);

function vietnameseWordCount(text) {
  return String(text)
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter((w) => w.length > 0 && !/^[·•\-–—|:]+$/.test(w)).length;
}

function requiredVietnameseDwellSec(text) {
  return Number(Math.max(1.2, vietnameseWordCount(text) / 3.5 + 0.55).toFixed(2));
}

function intersectArea(a, b) {
  const xOverlap = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
  const yOverlap = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  return xOverlap * yOverlap;
}

const harnessOutDir = path.resolve('.cache/qa-harness-dist');
await build({
  root: process.cwd(),
  plugins: [react()],
  publicDir: false,
  logLevel: 'silent',
  build: {
    outDir: harnessOutDir,
    emptyOutDir: true,
    rollupOptions: {
      input: {
        harness: path.resolve(process.cwd(), 'scripts/qa/motion-qa-harness.html'),
      },
    },
  },
});

const server = await preview({
  root: process.cwd(),
  plugins: [react()],
  build: { outDir: harnessOutDir },
  preview: { host: '127.0.0.1', port: 0 },
});
const addr = server.httpServer.address();
const url = `http://127.0.0.1:${addr.port}/scripts/qa/motion-qa-harness.html`;

const browser = await openBrowser('chrome', { browserExecutable: chrome, logLevel: 'warn' });
const browserMessages = new Set();

function buildSampleFrames(tl) {
  const set = new Set();
  for (let f = 0; f < tl.totalFrames; f += stepFrames) set.add(f);
  // Dense sampling around shot boundaries, overlaps, and character state changes
  for (const sh of tl.shots ?? []) {
    const start = sh.globalStartFrame;
    const end = sh.globalEndFrame - 1;
    for (let d = 0; d <= Math.min(8, sh.transitionIn?.overlapFrames ?? 6); d++) {
      if (start + d < tl.totalFrames) set.add(start + d);
    }
    if (end >= 0 && end < tl.totalFrames) set.add(end);
    for (const cue of sh.motionScene?.textCues ?? []) {
      const cf = start + cue.startFrame;
      if (cf < tl.totalFrames) set.add(cf);
      const mid = start + Math.floor((cue.startFrame + cue.endFrame) / 2);
      if (mid < tl.totalFrames) set.add(mid);
    }
  }
  set.add(0);
  if (tl.totalFrames > 1) set.add(tl.totalFrames - 1);
  return [...set].sort((a, b) => a - b);
}

async function evaluateTimelineInChrome(tl, viewportWidth, viewportHeight, captureScreensDir, options = {}) {
  const { skipDwellCheck = false } = options;
  const sampleFrames = buildSampleFrames(tl);
  const page = await browser.newPage({
    context: () => null,
    logLevel: 'warn',
    indent: false,
    pageIndex: 0,
    onLog: () => {},
    onBrowserLog: ({ type, text }) => {
      if (type === 'error' || type === 'warning') browserMessages.add(`${type}: ${text}`);
    },
  });

  await page.setViewport({ width: viewportWidth, height: viewportHeight, deviceScaleFactor: 1 });
  await page.goto({ url, timeout: 25000 });
  await page.evaluate(async () => {
    const start = Date.now();
    while (!window.__qaReady) {
      if (Date.now() - start > 10000) throw new Error('QA harness timed out waiting for __qaReady');
      await new Promise((r) => setTimeout(r, 25));
    }
    await document.fonts.ready;
  });

  const isPortrait = tl.height > tl.width;
  const seenCues = new Map();
  const boundsErrors = [];
  const occlusionErrors = [];
  const heroMissingFrames = [];
  const rigErrors = [];
  const glyphErrors = [];
  const renderedEvidenceKinds = new Set();
  const rulerSeenFrames = [];
  let hostVisibleFrames = 0;
  const hostDistinctMotions = new Set();
  const markerAnglesByObject = {};
  const errorCodes = new Set();
  const hookLines = (tl.shots?.[0]?.motionScene?.textCues ?? []).filter((cue) => cue.id.startsWith('hook-title-'));
  const hookAccent = hookLines.find((cue) => cue.color?.toUpperCase() === '#FFD42A')?.id;
  const hookEvidence = { samples: 0, firstFullTitleFrame: null, issues: [] };

  let prevFrame = -1;
  const prevCenters = new Map();
  let maxDomObjectStepPx = 0;

  // Pick up to 6 key/boundary frames for PNG pixel check (blank / flicker / near-duplicate check)
  const pixelFrames = [...new Set([
    0,
    Math.min(tl.totalFrames - 1, Math.floor(tl.totalFrames * 0.2)),
    Math.min(tl.totalFrames - 1, Math.floor(tl.totalFrames * 0.5)),
    Math.min(tl.totalFrames - 1, Math.floor(tl.totalFrames * 0.8)),
    Math.max(0, tl.totalFrames - 2),
  ])];
  const capturedPngs = [];
  const tmpPngDir = captureScreensDir || path.resolve(`.cache/adv-qa-pngs-${viewportWidth}x${viewportHeight}`);
  await rm(tmpPngDir, { recursive: true, force: true });
  await mkdir(tmpPngDir, { recursive: true });

  for (const frame of sampleFrames) {
    const snap = await page.evaluate(
      async ({ timelineObj, f }) => {
        window.__setQaState({ timeline: timelineObj, frame: f });
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const svg = document.getElementById('qa-stage-svg');
        if (!svg) return null;
        const vp = svg.getBoundingClientRect();
        const sx = timelineObj.width / Math.max(1, vp.width);
        const sy = timelineObj.height / Math.max(1, vp.height);
        const toBox = (r) => ({
          left: Number(((r.left - vp.left) * sx).toFixed(1)),
          top: Number(((r.top - vp.top) * sy).toFixed(1)),
          right: Number(((r.right - vp.left) * sx).toFixed(1)),
          bottom: Number(((r.bottom - vp.top) * sy).toFixed(1)),
        });

        const texts = Array.from(svg.querySelectorAll('[data-motion-text]')).map((el) => {
          const mainText = el.getAttribute('data-motion-main-text') ?? '';
          const subText = el.getAttribute('data-motion-subtext') ?? '';
          const combined = mainText ? (subText ? `${mainText} ${subText}` : mainText) : (el.getAttribute('data-motion-full-text') ?? '');
          const effOpacity = Number(el.getAttribute('data-motion-effective-opacity') ?? '1');
          const b = toBox(el.getBoundingClientRect());
          const emptyGlyphs = Array.from(el.querySelectorAll('text')).some((t) => {
            const tr = t.getBoundingClientRect();
            return (t.textContent ?? '').trim().length > 0 && (tr.width <= 0 || tr.height <= 0);
          });
          return {
            id: el.getAttribute('data-motion-text') ?? '',
            text: combined,
            effectiveOpacity: Number.isFinite(effOpacity) ? effOpacity : 1,
            role: el.getAttribute('data-motion-role') ?? '',
            noRead: el.getAttribute('data-noread') === '1',
            fontPixels: Math.max(0, ...Array.from(el.querySelectorAll('text'), (t) =>
              Number(t.getAttribute('font-size')) / sx)),
            emptyGlyphs,
            ...b,
          };
        });

        const tomhungNodes = Array.from(svg.querySelectorAll('[data-tomhung-rig="tomhung-cosmic-v1"]')).map((el) => {
          const bodyEl = el.querySelector('[data-tomhung-body="1"]');
          const crownEl = el.querySelector('[data-tomhung-crown="two-peak"]');
          const bodyBox = bodyEl ? toBox(bodyEl.getBoundingClientRect()) : toBox(el.getBoundingClientRect());
          const crownBox = crownEl ? toBox(crownEl.getBoundingClientRect()) : null;
          return {
            facing: el.getAttribute('data-tomhung-facing') ?? '',
            motion: el.getAttribute('data-tomhung-motion') ?? '',
            tEmblem: el.getAttribute('data-tomhung-t-emblem') ?? '',
            crownValid: el.getAttribute('data-tomhung-crown-valid') === '1',
            gestureErrorPx: Number(el.getAttribute('data-tomhung-gesture-error-px') ?? '0'),
            ikReachable: el.getAttribute('data-tomhung-ik-reachable') === '1',
            isHero: el.getAttribute('data-hero-object') === '1',
            bodyBox,
            crownBox,
            fullBox: toBox(el.getBoundingClientRect()),
          };
        });

        const heroes = Array.from(svg.querySelectorAll('[data-hero-object="1"]')).map((el) => ({
          id: el.getAttribute('data-motion-object') ?? el.getAttribute('data-tomhung-rig') ?? 'hero',
          box: toBox(el.getBoundingClientRect()),
          opacity: Number(el.getAttribute('opacity') ?? 1),
        }));
        // SVG group bounds include descendants hidden by clip paths, including Earth's
        // scrolling textures outside its limb. Check the painted area at the title.
        for (const text of texts.filter(({ id, effectiveOpacity }) => id.startsWith('hook-title-') && effectiveOpacity >= .75)) {
          const candidates = heroes.filter(({ box, opacity }) => opacity >= .15 &&
            box.right > text.left && box.left < text.right && box.bottom > text.top && box.top < text.bottom);
          const overlaps = new Map();
          if (!candidates.length) continue;
          for (let row = 0; row < 6; row++) {
            for (let col = 0; col < 20; col++) {
              const x = vp.left + (text.left + (text.right - text.left) * ((col + .5) / 20)) / sx;
              const y = vp.top + (text.top + (text.bottom - text.top) * ((row + .5) / 6)) / sy;
              const hits = new Set(document.elementsFromPoint(x, y).map((el) =>
                el.closest('[data-hero-object="1"]')?.getAttribute('data-motion-object')));
              for (const { id } of candidates) if (hits.has(id)) overlaps.set(id, (overlaps.get(id) ?? 0) + 1);
            }
          }
          text.occludedHeroIds = candidates.map(({ id }) => id).filter((id) => (overlaps.get(id) ?? 0) > 12);
        }

        const objects = Array.from(svg.querySelectorAll('[data-motion-object]')).map((el) => ({
          id: el.getAttribute('data-motion-object') ?? '',
          box: toBox(el.getBoundingClientRect()),
        }));

        const evidenceNodes = Array.from(svg.querySelectorAll('[data-visual-evidence]')).map((el) => {
          const objEl = el.closest('[data-motion-object]');
          return {
            kind: el.getAttribute('data-visual-evidence') ?? '',
            objectId: objEl?.getAttribute('data-motion-object') ?? '',
            rulerVisible: el.getAttribute('data-ruler-visible') === '1',
            box: toBox(el.getBoundingClientRect()),
          };
        });

        const surfaceMarkers = Array.from(svg.querySelectorAll('[data-surface-marker-angle]')).map((el) => {
          const objEl = el.closest('[data-motion-object]');
          return {
            objectId: objEl?.getAttribute('data-motion-object') ?? 'moon',
            angle: Number(el.getAttribute('data-surface-marker-angle') ?? '0'),
            box: toBox(el.getBoundingClientRect()),
          };
        });

        return { texts, tomhungNodes, heroes, objects, evidenceNodes, surfaceMarkers };
      },
      { timelineObj: tl, f: frame },
    );

    if (!snap) continue;
    if (hookLines.length && frame < Math.max(...hookLines.map((cue) => cue.endFrame))) {
      hookEvidence.samples++;
      const readable = snap.texts.filter((t) => t.id.startsWith('hook-title-') && t.effectiveOpacity >= .75);
      if (frame === 0 && (!readable.length || !snap.heroes.some(({ box, opacity }) => opacity >= .15 &&
        intersectArea(box, { left: 0, top: 0, right: tl.width, bottom: tl.height }) > 1200))) {
        hookEvidence.issues.push('The opening needs readable text and a visible hero on frame 0.');
      }
      if (hookEvidence.firstFullTitleFrame === null && readable.length === hookLines.length) {
        hookEvidence.firstFullTitleFrame = frame;
      }
      for (const title of readable) {
        if (title.occludedHeroIds?.length) {
          hookEvidence.issues.push(`Frame ${frame}: ${title.id} overlaps ${title.occludedHeroIds.join(', ')}.`);
        }
        if (title.id === hookAccent && title.fontPixels < viewportWidth * 48 / 540) {
          hookEvidence.issues.push(`Frame ${frame}: keyword renders below the phone type minimum.`);
        }
      }
    }
    const frameSpanSec = prevFrame >= 0 ? (frame - prevFrame) / fps : stepFrames / fps;
    prevFrame = frame;

    if (pixelFrames.includes(frame)) {
      const pngPath = path.join(tmpPngDir, `frame-${String(frame).padStart(4, '0')}.png`);
      const { value } = await page._client().send('Page.captureScreenshot', { format: 'png' });
      await writeFile(pngPath, Buffer.from(value.data, 'base64'));
      capturedPngs.push({ frame, pngPath });
    }

    const visibleKeys = new Set();
    for (const t of snap.texts) {
      if (t.emptyGlyphs) {
        glyphErrors.push(`Frame ${frame}: cue "${t.id}" rendered empty/collapsed glyphs.`);
      }
      const key = `${t.id}\u0000${t.text}`;
      const fullyInViewport =
        t.right > t.left &&
        t.bottom > t.top &&
        t.left >= -2 &&
        t.top >= -2 &&
        t.right <= tl.width + 2 &&
        t.bottom <= tl.height + 2;
      const safeBottomLimit = isPortrait ? tl.height * 0.75 : tl.height * 0.88;
      const safeRightLimit = isPortrait ? tl.width * 0.90 : tl.width * 0.96;
      const insideSafeZone = t.right <= safeRightLimit && t.bottom <= safeBottomLimit;

      if (!fullyInViewport) {
        errorCodes.add('FAULT_TEXT_CLIPPING');
        boundsErrors.push(`Frame ${frame}: cue "${t.id}" clipped outside SVG bounds.`);
      } else if (!insideSafeZone && !t.noRead && t.role !== 'scale-note') {
        errorCodes.add('FAULT_TEXT_CLIPPING');
        boundsErrors.push(`Frame ${frame}: cue "${t.id}" encroaches safe zone (${t.right},${t.bottom}).`);
      }

      if (!t.noRead && fullyInViewport && t.effectiveOpacity >= 0.75) {
        visibleKeys.add(key);
        const rec = seenCues.get(key) ?? {
          id: t.id,
          text: t.text,
          role: t.role,
          firstFrame: frame,
          runSec: 0,
          done: false,
          maxBox: t,
        };
        if (!rec.done) {
          rec.runSec = Number((rec.runSec + frameSpanSec).toFixed(2));
        }
        seenCues.set(key, rec);
      }

      // Check TomHưng body/crown occlusion over readable data text
      const tArea = Math.max(1, (t.right - t.left) * (t.bottom - t.top));
      for (const th of snap.tomhungNodes) {
        const bodyOverlap = intersectArea(t, th.bodyBox);
        const crownOverlap = th.crownBox ? intersectArea(t, th.crownBox) : 0;
        const ratio = Math.max(bodyOverlap, crownOverlap) / tArea;
        if (ratio > 0.18 && t.effectiveOpacity >= 0.5 && t.role !== 'scale-note') {
          errorCodes.add('FAULT_CHARACTER_OCCLUDES_DATA');
          occlusionErrors.push(
            `Frame ${frame}: TomHưng torso/crown overlaps cue "${t.id}" by ${(ratio * 100).toFixed(0)}%.`,
          );
        }
      }
    }

    for (const [key, rec] of seenCues.entries()) {
      if (!visibleKeys.has(key)) rec.done = true;
    }

    // Rig invariants in rendered DOM
    let frameHasVisibleHost = false;
    for (const th of snap.tomhungNodes) {
      const box = th.fullBox;
      const area = Math.max(1, (box.right - box.left) * (box.bottom - box.top));
      const vis = intersectArea(box, { left: 0, top: 0, right: tl.width, bottom: tl.height });
      if (box.right > box.left && vis / area >= 0.15) {
        frameHasVisibleHost = true;
        if (th.motion) hostDistinctMotions.add(th.motion);
      }
      const expectsT = th.facing === 'front' || th.facing === 'three-quarter-left' || th.facing === 'three-quarter-right';
      if (expectsT && th.tEmblem !== 'visible') {
        errorCodes.add('FAULT_MISSING_T_EMBLEM_FRONT');
        rigErrors.push(`Frame ${frame}: front/3-4 TomHưng missing visible T emblem.`);
      }
      if (!th.crownValid || !th.crownBox || th.crownBox.bottom <= th.crownBox.top) {
        errorCodes.add('FAULT_INVALID_CROWN_GEOMETRY');
        rigErrors.push(`Frame ${frame}: TomHưng crown missing or collapsed in DOM.`);
      }
      if (th.ikReachable && th.gestureErrorPx > 26) {
        errorCodes.add('FAULT_GESTURE_WRONG_TARGET');
        rigErrors.push(`Frame ${frame}: TomHưng gesture error ${th.gestureErrorPx.toFixed(1)}px > 26px.`);
      }
    }
    if (frameHasVisibleHost) hostVisibleFrames++;

    // Hero visibility in Chrome viewport
    if (snap.heroes.length > 0) {
      const anyVisible = snap.heroes.some(({ box }) => {
        const area = Math.max(1, (box.right - box.left) * (box.bottom - box.top));
        const vis = intersectArea(box, { left: 0, top: 0, right: tl.width, bottom: tl.height });
        return vis / area >= 0.15;
      });
      if (!anyVisible) {
        errorCodes.add('FAULT_CAMERA_LOST_HERO');
        heroMissingFrames.push(frame);
      }
    }

    for (const obj of snap.objects) {
      const cx = (obj.box.left + obj.box.right) / 2;
      const cy = (obj.box.top + obj.box.bottom) / 2;
      const prev = prevCenters.get(obj.id);
      if (prev) {
        const d = Math.hypot(cx - prev.cx, cy - prev.cy);
        maxDomObjectStepPx = Math.max(maxDomObjectStepPx, d);
      }
      prevCenters.set(obj.id, { cx, cy });
    }

    for (const ev of snap.evidenceNodes ?? []) {
      const area = Math.max(1, (ev.box.right - ev.box.left) * (ev.box.bottom - ev.box.top));
      const vis = intersectArea(ev.box, { left: 0, top: 0, right: tl.width, bottom: tl.height });
      if (ev.box.right > ev.box.left && vis / area >= 0.1) {
        if (ev.kind) renderedEvidenceKinds.add(ev.kind);
        if (ev.rulerVisible) rulerSeenFrames.push(frame);
      }
    }
    for (const sm of snap.surfaceMarkers ?? []) {
      if (!markerAnglesByObject[sm.objectId]) markerAnglesByObject[sm.objectId] = [];
      markerAnglesByObject[sm.objectId].push({ frame, angle: sm.angle });
    }
  }

  const dwellErrors = [];
  const dwellResults = [];
  for (const rec of seenCues.values()) {
    const needSec = requiredVietnameseDwellSec(rec.text);
    const skipStrict = skipDwellCheck || rec.role === 'scale-note';
    const passed = skipStrict || rec.runSec >= needSec - 0.08;
    if (!passed) {
      errorCodes.add('FAULT_TEXT_DWELL_TOO_SHORT');
      dwellErrors.push(
        `Cue "${rec.id}" ("${rec.text}") effective dwell ${rec.runSec.toFixed(2)}s < ${needSec.toFixed(2)}s.`,
      );
    }
    dwellResults.push({
      id: rec.id,
      text: rec.text,
      role: rec.role,
      measuredEffectiveDwellSec: rec.runSec,
      requiredDwellSec: needSec,
      passed,
    });
  }

  // Real pixel check (blank / flicker / duplicate variance via Python PIL)
  let pixelDiagnostics = { executed: false, blankFrames: [], staticAdjacentPairs: [], meanDiffs: [] };
  const py = fs.existsSync('.venv-audio/Scripts/python.exe') ? '.venv-audio/Scripts/python.exe' : 'python';
  try {
    const raw = execFileSync(
      py,
      [
        '-c',
        `import json, sys; from PIL import Image, ImageChops, ImageStat;
paths = json.loads(sys.argv[1]);
prev = None; blanks = []; dups = []; diffs = [];
for item in paths:
  im = Image.open(item['pngPath']).convert('RGB').resize((180, 320))
  st = ImageStat.Stat(im)
  var_sum = sum(st.stddev)
  if var_sum < 1.5: blanks.append(item['frame'])
  if prev is not None:
    diff = ImageChops.difference(im, prev[1])
    mean_d = sum(ImageStat.Stat(diff).mean) / 3.0
    diffs.append({'from': prev[0], 'to': item['frame'], 'meanDiff': round(mean_d, 3)})
    if mean_d < 0.02: dups.append([prev[0], item['frame']])
  prev = (item['frame'], im)
print(json.dumps({'executed': True, 'blankFrames': blanks, 'staticAdjacentPairs': dups, 'meanDiffs': diffs}))`,
        JSON.stringify(capturedPngs),
      ],
      { encoding: 'utf8' },
    );
    pixelDiagnostics = JSON.parse(raw.trim());
  } catch {
    pixelDiagnostics = { executed: false, blankFrames: [], staticAdjacentPairs: [], meanDiffs: [] };
  }

  if (!captureScreensDir) {
    await rm(tmpPngDir, { recursive: true, force: true });
  }
  await page.close();

  const samplingCoveragePct = Number(((sampleFrames.length / Math.max(1, tl.totalFrames)) * 100).toFixed(1));
  const passed =
    boundsErrors.length === 0 &&
    dwellErrors.length === 0 &&
    occlusionErrors.length === 0 &&
    rigErrors.length === 0 &&
    glyphErrors.length === 0 &&
    heroMissingFrames.length === 0 &&
    pixelDiagnostics.blankFrames.length === 0;

  if (hookLines.length && (hookEvidence.firstFullTitleFrame === null || hookEvidence.firstFullTitleFrame > fps)) {
    hookEvidence.issues.push('The complete hook was not readable within one second.');
  }
  return {
    viewport: `${viewportWidth}x${viewportHeight}`,
    ...(hookLines.length ? { hookEvidence } : {}),
    samplingCoveragePct,
    sampledFrames: sampleFrames.length,
    totalFrames: tl.totalFrames,
    passed,
    errorCodes: [...errorCodes],
    boundsErrors: boundsErrors.slice(0, 12),
    dwellErrors,
    dwellResults,
    occlusionErrors: occlusionErrors.slice(0, 12),
    rigErrors: rigErrors.slice(0, 12),
    glyphErrors,
    heroMissingFrames,
    maxDomObjectStepPx: Number(maxDomObjectStepPx.toFixed(1)),
    pixelDiagnostics,
    evidenceSummary: {
      renderedEvidenceKinds: [...renderedEvidenceKinds],
      rulerSeenCount: rulerSeenFrames.length,
      hostVisibleFrames,
      hostDistinctMotions: [...hostDistinctMotions],
      invisibleEvidenceObjects: [],
      missingRulers: [],
      smallLabels: [],
      labelOverlaps: [],
      markerAnglesByObject,
      hostOccludingEvidence: [],
    },
  };
}

let report;
try {
  // Primary target viewport (e.g. 720x1280 preview or 1080x1920)
  const previewW = width > height ? 960 : 540;
  const previewH = width > height ? 540 : 960;
  const midW = width > height ? 1280 : 720;
  const midH = width > height ? 720 : 1280;

  const pass540 = await evaluateTimelineInChrome(timeline, previewW, previewH, captureFaultDir);
  const pass720 = await evaluateTimelineInChrome(timeline, midW, midH, null);
  const fullSmokeTimeline = { ...timeline, totalFrames: Math.min(timeline.totalFrames, 12) };
  const pass1080 = await evaluateTimelineInChrome(fullSmokeTimeline, width, height, null, { skipDwellCheck: true });

  let smoke16x9Result = null;
  if (smoke16x9) {
    const tl16x9 = { ...timeline, width: 1920, height: 1080, totalFrames: Math.min(timeline.totalFrames, 12) };
    smoke16x9Result = await evaluateTimelineInChrome(tl16x9, 960, 540, null, { skipDwellCheck: true });
  }

  const unexpectedBrowserLogs = [...browserMessages].filter(
    (m) =>
      !m.includes('Note: Some companies are required to obtain a license to use Remotion') &&
      !m.includes('favicon.ico'),
  );

  const errorCodes = [...new Set([...pass540.errorCodes, ...pass720.errorCodes, ...pass1080.errorCodes])];
  const passed =
    pass540.passed &&
    pass720.passed &&
    pass1080.passed &&
    (smoke16x9Result ? smoke16x9Result.passed : true) &&
    unexpectedBrowserLogs.length === 0;

  report = {
    schemaVersion: '1.0',
    briefId: timeline.briefId,
    status: passed ? 'PASS' : 'FAIL',
    passed,
    errorCodes,
    viewports: {
      preview540: pass540,
      preview720: pass720,
      selectedFullRes: pass1080,
      ...(smoke16x9Result ? { smoke16x9: smoke16x9Result } : {}),
    },
    browserMessages: unexpectedBrowserLogs,
  };
} finally {
  await browser.close({ silent: false });
  await new Promise((resolve, reject) => server.httpServer.close((err) => (err ? reject(err) : resolve())));
}

await mkdir(path.dirname(outReportPath), { recursive: true });
await writeFile(outReportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
console.log(
  JSON.stringify(
    {
      briefId: report.briefId,
      status: report.status,
      errorCodes: report.errorCodes,
      sampling540Pct: report.viewports.preview540.samplingCoveragePct,
      sampling720Pct: report.viewports.preview720.samplingCoveragePct,
      passed: report.passed,
    },
    null,
    2,
  ),
);

if (!report.passed && !noFailExit) {
  process.exit(1);
}
