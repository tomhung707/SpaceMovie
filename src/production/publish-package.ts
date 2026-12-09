import fs from 'node:fs';
import path from 'node:path';
import type { Brief } from '../../contracts/brief.schema.ts';
import type { AudioRegistry, VisualRegistry } from '../../contracts/registry.schema.ts';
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
  return [...tags].slice(0, 8);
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
  const creditsFile = path.join(packageDir, 'credits-and-licenses.md');
  writeFileAtomic(descFile, `${descriptionText}\n`);
  writeFileAtomic(creditsFile, `${creditsLines.join('\n')}\n`);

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
