import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { CompiledTimeline } from '../../contracts/timeline.schema.ts';

export function buildVideoContactSheet(options: {
  root: string;
  timeline: CompiledTimeline;
  videoPath: string;
  outSheetPath: string;
  keyframesDir?: string;
}): { outSheetPath: string; frameCount: number } {
  const framesDir =
    options.keyframesDir ?? path.join(path.dirname(options.outSheetPath), 'preview-keyframes');
  fs.mkdirSync(framesDir, { recursive: true });
  fs.mkdirSync(path.dirname(options.outSheetPath), { recursive: true });

  const labels: string[] = [];
  for (let i = 0; i < options.timeline.shots.length; i++) {
    const sh = options.timeline.shots[i];
    const midFrame = Math.min(
      sh.globalEndFrame - 1,
      sh.globalStartFrame + Math.round(sh.localDurationFrames * 0.52),
    );
    const ts = (midFrame / options.timeline.fps).toFixed(3);
    const idx = String(i + 1).padStart(2, '0');
    const outPng = path.join(framesDir, `${idx}_${sh.id}.png`);
    execFileSync(
      'ffmpeg',
      ['-y', '-ss', ts, '-i', options.videoPath, '-frames:v', '1', outPng],
      { stdio: 'pipe' },
    );
    labels.push(`${idx}_${sh.id}`);
  }

  const pyExe = path.join(options.root, '.venv-audio/Scripts/python.exe');
  const python = fs.existsSync(pyExe) ? pyExe : 'python';
  const scriptLines = [
    'import json, math, os, sys',
    'from PIL import Image, ImageDraw',
    'frames_dir, out_path, labels_json = sys.argv[1], sys.argv[2], sys.argv[3]',
    'labels = json.loads(labels_json)',
    'imgs = []',
    'for name in labels:',
    '    p = os.path.join(frames_dir, f"{name}.png")',
    '    if os.path.exists(p): imgs.append((name, Image.open(p).convert("RGB")))',
    'if not imgs: raise RuntimeError("No keyframes extracted for contact sheet")',
    'cols = 4 if len(imgs) >= 4 else len(imgs)',
    'rows = math.ceil(len(imgs) / cols)',
    'tw, th = 360, 640',
    'pad, hdr = 14, 28',
    'sheet = Image.new("RGB", (cols * (tw + pad) + pad, rows * (th + hdr + pad) + pad), (12, 16, 28))',
    'draw = ImageDraw.Draw(sheet)',
    'for i, (name, im) in enumerate(imgs):',
    '    r, c = divmod(i, cols)',
    '    x0 = pad + c * (tw + pad)',
    '    y0 = pad + r * (th + hdr + pad)',
    '    draw.text((x0 + 4, y0 + 6), name, fill=(245, 166, 35))',
    '    resized = im.resize((tw, th), Image.Resampling.LANCZOS)',
    '    sheet.paste(resized, (x0, y0 + hdr))',
    'sheet.save(out_path, "WEBP", quality=88)',
  ];

  execFileSync(python, ['-c', scriptLines.join('\n'), framesDir, options.outSheetPath, JSON.stringify(labels)], {
    stdio: 'pipe',
  });

  return { outSheetPath: options.outSheetPath, frameCount: labels.length };
}
