import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { Brief } from '../../contracts/brief.schema.ts';
import type { AudioRegistry, VisualRegistry } from '../../contracts/registry.schema.ts';
import type { CompiledTimeline } from '../../contracts/timeline.schema.ts';
import type { SourceLedger } from '../qa/space-explainer-qa.ts';
import { writeFileAtomic, type ProductionState } from './checkpoint.ts';

export interface ReadyToPublishMetadata {
  schemaVersion: '1.0';
  projectId: string;
  title: string;
  language: 'vi';
  format: 'youtube-shorts-9x16';
  fps: number;
  width: number;
  height: number;
  durationSec: number;
  hashtags: string[];
  description: string;
  sources: Array<{
    id: string;
    publisher: string;
    title: string;
    url: string;
  }>;
  creditsAndLicenses: {
    stylePack: { id: string; license: string; source: string };
    voice: string[];
    audioAssets: Array<{ id: string; license: string; origin: string }>;
  };
  files: {
    subtitlesSrt: string;
    descriptionTxt: string;
    creditsMd: string;
    sourceCreditsMd: string;
    titlesJson: string;
    hashtagsTxt: string;
    productionReportJson: string;
    thumbnailWebp: string | null;
    masterVideo: string | null;
  };
  autoUpload: false;
  humanApprovalStatus: ProductionState['approval']['status'];
  masterRenderApproved: boolean;
}

function buildHashtags(brief: Brief): string[] {
  const tags = new Set<string>(['#kienthucvutru', '#khoahoc', '#thienvan', '#shorts']);
  const text = `${brief.title} ${brief.shots.map((s) => s.dialogueText ?? '').join(' ')}`.toLowerCase();
  if (text.includes('hố đen')) tags.add('#hoden');
  if (text.includes('sao thổ') || text.includes('vành đai')) tags.add('#saotho');
  if (text.includes('sao kim') || text.includes('sao thủy')) {
    tags.add('#saokim');
    tags.add('#saothuy');
  }
  if (text.includes('mặt trời')) tags.add('#mattroi');
  if (text.includes('trái đất')) tags.add('#traidat');
  if (text.includes('vũ trụ')) tags.add('#vutru');
  return [...tags].slice(0, 8);
}

export function selectBestThumbnailFrame(timeline?: CompiledTimeline): {
  shotId: string;
  frame: number;
  reason: string;
} {
  if (!timeline || !Array.isArray(timeline.shots) || timeline.shots.length === 0) {
    return { shotId: 's01', frame: 15, reason: 'Fallback default frame 15 (no timeline shots provided).' };
  }
  const preferredFamilies = new Set([
    'character-led-opening',
    'extreme-scale-comparison',
    'cause-effect-transformation',
    'character-reaction-closeup',
    'side-by-side-comparison',
  ]);
  let best = {
    score: -1,
    shotId: timeline.shots[0].id,
    frame: Math.min(timeline.shots[0].globalEndFrame - 1, timeline.shots[0].globalStartFrame + Math.min(18, Math.floor(timeline.shots[0].localDurationFrames * 0.45))),
    reason: 'Default mid-first-shot frame.',
  };

  for (const shot of timeline.shots) {
    const objs = shot.motionScene?.objects ?? [];
    const hasHost = objs.some((o) => o.kind === 'tomhung-cosmic-v1' && (o.opacity ?? 1) > 0.1);
    const hasHeroSubject = objs.some(
      (o) => o.kind !== 'tomhung-cosmic-v1' && o.kind !== 'guide-probe-v1' && (o.isHero || o.baseRadius >= 90),
    );
    const fam = shot.motionScene?.compositionFamily ?? '';
    const primaryTitle = (shot.motionScene?.textCues ?? []).find(
      (c) => (c.role === 'title' || c.role === 'educational-callout') && !c.role.includes('debug'),
    );
    const titleWords = primaryTitle ? primaryTitle.text.trim().split(/\s+/).length : 0;
    const score =
      (hasHost ? 4 : 0) +
      (hasHeroSubject ? 3 : 0) +
      (preferredFamilies.has(fam) ? 2 : 0) +
      (titleWords > 0 && titleWords <= 5 ? 2 : 0);

    if (score > best.score) {
      const localPick = Math.min(
        Math.max(12, Math.round(shot.localDurationFrames * 0.45)),
        Math.max(1, shot.localDurationFrames - 8),
      );
      best = {
        score,
        shotId: shot.id,
        frame: Math.min(Math.max(0, shot.globalStartFrame + localPick), Math.max(0, timeline.totalFrames - 1)),
        reason: `Highest visual cover score (${score}): host=${hasHost}, heroSubject=${hasHeroSubject}, family=${fam || 'default'}, conciseTitle=${titleWords > 0 && titleWords <= 5}.`,
      };
    }
  }
  return { shotId: best.shotId, frame: best.frame, reason: best.reason };
}

export function generatePublishPackage(options: {
  root: string;
  projectDir: string;
  outDir: string;
  brief: Brief;
  sourceLedger: SourceLedger;
  visualRegistry: VisualRegistry;
  audioRegistry: AudioRegistry;
  durationSec: number;
  productionState: ProductionState;
  timeline?: CompiledTimeline;
}): { packageDir: string; metadata: ReadyToPublishMetadata } {
  const packageDir = path.join(options.projectDir, 'publish-package');
  fs.mkdirSync(packageDir, { recursive: true });

  const scriptPath = path.join(options.projectDir, 'script.md');
  let centralQuestion = options.brief.title;
  if (fs.existsSync(scriptPath)) {
    const md = fs.readFileSync(scriptPath, 'utf8');
    const qMatch = /\*\*Câu hỏi trung tâm:\*\*\s*\*?([^*\n]+)\*?/u.exec(md);
    if (qMatch) centralQuestion = qMatch[1].trim();
  }

  const hashtags = buildHashtags(options.brief);
  const sourceLines = options.sourceLedger.sources.map(
    (s) => `- ${s.publisher} — ${s.title}: ${s.url}`,
  );

  const descriptionText = [
    options.brief.title,
    '',
    centralQuestion,
    '',
    'Nguồn tham khảo khoa học:',
    ...sourceLines,
    '',
    hashtags.join(' '),
  ].join('\n');

  const styleMeta = options.visualRegistry.styles.find((s) => s.id === options.brief.style);
  const usedVoices = [...new Set(options.brief.shots.map((s) => s.voiceId).filter((v): v is string => Boolean(v)))];

  const audioIds = new Set<string>();
  for (const sh of options.brief.shots) {
    if (sh.audioCues?.ambience) audioIds.add(sh.audioCues.ambience);
    if (sh.audioCues?.scoreMood) audioIds.add(sh.audioCues.scoreMood);
    for (const fx of sh.audioCues?.cinematicSfx ?? []) audioIds.add(fx.id);
  }

  const audioAssets: Array<{ id: string; license: string; origin: string }> = [];
  for (const id of audioIds) {
    const sfx = options.audioRegistry.sfx.find((x) => x.id === id);
    if (sfx) audioAssets.push({ id: sfx.id, license: sfx.license, origin: sfx.source });
    const bgm = options.audioRegistry.bgm.find((x) => x.id === id);
    if (bgm) audioAssets.push({ id: bgm.id, license: bgm.license, origin: bgm.source });
    const amb = (options.audioRegistry.ambience ?? []).find((x) => x.id === id);
    if (amb) audioAssets.push({ id: amb.id, license: amb.license, origin: amb.source });
  }

  const srtSrc = path.join(options.outDir, 'subtitles.srt');
  const srtDest = path.join(packageDir, 'subtitles.srt');
  if (fs.existsSync(srtSrc)) {
    fs.copyFileSync(srtSrc, srtDest);
  }

  const masterOut = path.join(options.outDir, `${options.brief.id}-1080x1920.mp4`);
  const creditsLines = [
    `# Credits & Licenses — ${options.brief.title}`,
    '',
    `- Visual StylePack: \`${options.brief.style}\` (${styleMeta?.license ?? 'unknown'} · ${styleMeta?.source ?? 'local'})`,
    `- Voice presets (local VieNeu-TTS V3 Turbo): ${usedVoices.join(', ') || 'narrator-vi-explainer'}`,
    '- Captions generated via `@remotion/captions` from forced-aligned timestamps.',
    '',
    '## Audio Assets',
    ...audioAssets.map((a) => `- \`${a.id}\`: ${a.license} (${a.origin})`),
    '',
    '## Scientific Sources',
    ...sourceLines,
    '',
    `- Auto-upload disabled: this package never uploads automatically to YouTube.`,
    `- Human approval status: ${options.productionState.approval.status}`,
  ];

  const descFile = path.join(packageDir, 'description.txt');
  const sourceCreditsFile = path.join(packageDir, 'source-credits.md');
  const creditsFile = path.join(packageDir, 'credits-and-licenses.md');
  const titlesFile = path.join(packageDir, 'titles.json');
  const hashtagsFile = path.join(packageDir, 'hashtags.txt');
  const reportFile = path.join(packageDir, 'production-report.json');
  const thumbFile = path.join(packageDir, 'thumbnail-9x16.webp');

  const sourceCreditsLines = [
    `# Scientific Sources & Credits — ${options.brief.title}`,
    '',
    `- **Project:** \`${options.brief.id}\``,
    `- **Clean Visual Note:** Sources and technical attribution are omitted from video frames by default (\`showSourceAttribution: false\`) and recorded here.`,
    '',
    '## Verified Scientific Sources',
    ...sourceLines,
    '',
    '## Style, Voice & Audio Credits',
    `- Visual StylePack: \`${options.brief.style}\` (${styleMeta?.license ?? 'unknown'} · ${styleMeta?.source ?? 'local'})`,
    `- Voice presets (local VieNeu-TTS V3 Turbo): ${usedVoices.join(', ') || 'narrator-vi-explainer'}`,
    ...audioAssets.map((a) => `- Audio \`${a.id}\`: ${a.license} (${a.origin})`),
  ];

  const titleSuggestions = [
    options.brief.title,
    `${centralQuestion.replace(/[?.!]+$/, '')}? | TomHưng Vũ Trụ`,
    `TomHưng giải thích: ${options.brief.title}`,
  ];

  const previewCandidates = [
    path.join(options.outDir, 'preview.mp4'),
    path.join(options.outDir, `${options.brief.id}-preview.mp4`),
  ];
  const previewVideo = previewCandidates.find((p) => fs.existsSync(p));
  const thumbPick = selectBestThumbnailFrame(options.timeline);
  let hasThumb = fs.existsSync(thumbFile);
  if (previewVideo) {
    try {
      execFileSync(
        'ffmpeg',
        ['-v', 'error', '-y', '-i', previewVideo, '-vf', `select=gte(n\\,${thumbPick.frame})`, '-frames:v', '1', '-c:v', 'libwebp', '-quality', '88', thumbFile],
        { stdio: 'ignore', windowsHide: true },
      );
      hasThumb = fs.existsSync(thumbFile);
    } catch {
      hasThumb = fs.existsSync(thumbFile);
    }
  }

  writeFileAtomic(descFile, `${descriptionText}\n`);
  writeFileAtomic(sourceCreditsFile, `${sourceCreditsLines.join('\n')}\n`);
  writeFileAtomic(creditsFile, `${creditsLines.join('\n')}\n`);
  writeFileAtomic(titlesFile, `${JSON.stringify({ projectId: options.brief.id, suggestions: titleSuggestions }, null, 2)}\n`);
  writeFileAtomic(hashtagsFile, `${hashtags.join(' ')}\n`);
  writeFileAtomic(
    reportFile,
    `${JSON.stringify(
      {
        schemaVersion: '1.0',
        projectId: options.brief.id,
        durationSec: options.durationSec,
        style: options.brief.style,
        visibilityPolicy: options.brief.visibilityPolicy ?? {
          showSourceAttribution: false,
          showTechnicalAnnotations: false,
          showDebugOverlay: false,
          showSubtitles: true,
          showScientificLabels: true,
          showEducationalCallouts: true,
          showScaleDisclaimerWhenRequired: true,
        },
        thumbnailSelection: thumbPick,
        sourcesCount: options.sourceLedger.sources.length,
        humanApprovalStatus: options.productionState.approval.status,
        autoUpload: false,
      },
      null,
      2,
    )}\n`,
  );

  const metadata: ReadyToPublishMetadata = {
    schemaVersion: '1.0',
    projectId: options.brief.id,
    title: options.brief.title,
    language: 'vi',
    format: 'youtube-shorts-9x16',
    fps: options.brief.fps,
    width: options.brief.width,
    height: options.brief.height,
    durationSec: options.durationSec,
    hashtags,
    description: descriptionText,
    sources: options.sourceLedger.sources.map((s) => ({
      id: s.id,
      publisher: s.publisher,
      title: s.title,
      url: s.url,
    })),
    creditsAndLicenses: {
      stylePack: {
        id: options.brief.style,
        license: styleMeta?.license ?? 'unknown',
        source: styleMeta?.source ?? 'local',
      },
      voice: usedVoices,
      audioAssets,
    },
    files: {
      subtitlesSrt: path.relative(options.root, srtDest).replace(/\\/g, '/'),
      descriptionTxt: path.relative(options.root, descFile).replace(/\\/g, '/'),
      creditsMd: path.relative(options.root, creditsFile).replace(/\\/g, '/'),
      sourceCreditsMd: path.relative(options.root, sourceCreditsFile).replace(/\\/g, '/'),
      titlesJson: path.relative(options.root, titlesFile).replace(/\\/g, '/'),
      hashtagsTxt: path.relative(options.root, hashtagsFile).replace(/\\/g, '/'),
      productionReportJson: path.relative(options.root, reportFile).replace(/\\/g, '/'),
      thumbnailWebp: hasThumb ? path.relative(options.root, thumbFile).replace(/\\/g, '/') : null,
      masterVideo: fs.existsSync(masterOut)
        ? path.relative(options.root, masterOut).replace(/\\/g, '/')
        : null,
    },
    autoUpload: false,
    humanApprovalStatus: options.productionState.approval.status,
    masterRenderApproved: options.productionState.approval.status === 'approved',
  };

  writeFileAtomic(path.join(packageDir, 'metadata.json'), `${JSON.stringify(metadata, null, 2)}\n`);
  return { packageDir, metadata };
}
