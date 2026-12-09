import { Player, type PlayerRef } from '@remotion/player';
import React, { useMemo, useRef, useState } from 'react';
import audioRegistryJson from '../../assets/audio.registry.json';
import visualRegistryJson from '../../assets/visual.registry.json';
import { BriefSchema, type CaptionStyle } from '../../contracts/brief.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { StylePackSchema, type StyleDimension } from '../../contracts/style.schema.ts';
import { buildStoryboard } from '../compiler/storyboard-builder.ts';
import { compileTimeline } from '../compiler/timeline-compiler.ts';
import { Film } from '../composition/Film.tsx';
import benchmarkBriefJson from '../visual/benchmark.brief.json';
import { extractMotionContacts } from '../visual/motions/contacts.ts';
import { getStylePack, listStylePacks } from '../visual/styles/index.ts';
import { PlaybackControls } from './PlaybackControls.tsx';
import './explorer.css';

const visualRegistry = VisualRegistrySchema.parse(visualRegistryJson);
const audioRegistry = AudioRegistrySchema.parse(audioRegistryJson);
const benchmarkBrief = BriefSchema.parse(benchmarkBriefJson);
const storageKey = 'animation-studio:stylepack:';
const shotLabels: Record<string, string> = { dialogue: 'Hội thoại', walk: 'Đi bộ', reaction: 'Phản ứng' };
const captions = [
  ['color', 'Chữ'], ['highlight', 'Tô từ'], ['outline', 'Viền'],
] as const;
const paletteLabels: Record<string, string> = {
  ink: 'Mực', paper: 'Giấy', ground: 'Sàn', accent: 'Nhấn', secondary: 'Phụ', muted: 'Trầm',
};
const assetLabels: Record<string, string> = {
  room: 'Phòng', street: 'Phố', desk: 'Góc bàn', garden: 'Vườn',
  idle: 'Nghỉ', think: 'Suy nghĩ', talk: 'Nói chuyện', walk: 'Đi bộ', celebrate: 'Ăn mừng',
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

function initialShot(query: URLSearchParams) {
  const base = benchmarkBrief.shots.find((shot) => shot.id === query.get('shot')) ?? benchmarkBrief.shots[0];
  function asset(key: 'character' | 'background' | 'motion' | 'expression', entries: { id: string }[]) {
    return entries.find((entry) => entry.id === query.get(key))?.id ?? base[key];
  }
  return {
    ...base,
    character: asset('character', visualRegistry.characters),
    background: asset('background', visualRegistry.backgrounds),
    motion: asset('motion', visualRegistry.motions),
    expression: asset('expression', visualRegistry.expressions),
  };
}

export const StyleExplorerApp: React.FC = () => {
  const [query] = useState(() => new URLSearchParams(window.location.search));
  const [filter, setFilter] = useState<'all' | StyleDimension>('all');
  const [styleId, setStyleId] = useState(() => getStylePack(query.get('style') ?? '').id);
  const [shot, setShot] = useState(() => initialShot(query));
  const [drafts, setDrafts] = useState<Record<string, CaptionStyle>>(() =>
    Object.fromEntries(listStylePacks().map(({ id }) => [id, loadCaption(id)])));
  const [safeArea, setSafeArea] = useState(false);
  const [status, setStatus] = useState('');
  const player = useRef<PlayerRef>(null);
  const style = getStylePack(styleId);
  const visibleStyles = listStylePacks(filter === 'all' ? undefined : filter);
  const characterOptions = visualRegistry.characters.filter(({ rigId }) => style.compatibleRigs?.includes(rigId));
  const backgroundOptions = visualRegistry.backgrounds.filter(({ supportedDimensions }) => supportedDimensions.includes(style.dimension));
  const caption = drafts[styleId];
  const selectedStyle = useMemo(() => ({ ...style, captionDefaults: caption }), [style, caption]);
  const timeline = useMemo(() => compileTimeline(buildStoryboard({
    ...benchmarkBrief, style: styleId,
    caption: { ...caption, fontFamily: caption.fontFamily.trim() || style.captionDefaults.fontFamily }, shots: [shot],
  }), { contactExtractor: extractMotionContacts, visualRegistry, audioRegistry }), [styleId, style, caption, shot]);
  const contacts = timeline.shots[0].contactEvents;

  function editCaption(change: Partial<CaptionStyle>) {
    setDrafts((current) => ({ ...current, [styleId]: { ...current[styleId], ...change } }));
    setStatus('');
  }

  function selectStyle(id: string) {
    setStyleId(id);
    setStatus('');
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
    const json = JSON.stringify(result.data, null, 2) + '\n';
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
    link.download = `${styleId}.stylepack.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus('Đã tạo tệp StylePack JSON.');
  }

  return (
    <div className="explorer">
      <header className="explorer-header">
        <h1>Style Explorer</h1>
        <div className="actions">
          <button type="button" onClick={() => save(false)}>Lưu cục bộ</button>
          <button type="button" className="primary" onClick={() => save(true)}>Tải JSON</button>
        </div>
        <p className="status" role="status">{status}</p>
      </header>

      <div className="workbench">
        <main className="preview" aria-label="Xem trước">
          <div className="preview-toolbar">
            <label className="shot-picker">
              <span>Cảnh mẫu</span>
              <select value={shot.id} onChange={(event) => {
                const next = benchmarkBrief.shots.find(({ id }) => id === event.target.value);
                if (next) {
                  player.current?.seekTo(0);
                  setShot(next);
                }
              }}>
                {benchmarkBrief.shots.map(({ id }) => <option key={id} value={id}>{shotLabels[id]}</option>)}
              </select>
            </label>
            <label className="safe-toggle"><input type="checkbox" checked={safeArea}
              onChange={(event) => setSafeArea(event.target.checked)} /> Vùng an toàn</label>
          </div>
          <div className="viewport">
            <div className="portrait">
              <Player ref={player} component={Film} inputProps={{ timeline, styleOverride: selectedStyle }}
                durationInFrames={timeline.totalFrames} compositionWidth={timeline.width}
                compositionHeight={timeline.height} fps={timeline.fps} loop style={{ width: '100%' }} />
              {safeArea && <div className="safe-area" aria-hidden="true" />}
            </div>
          </div>
          <PlaybackControls player={player} duration={timeline.totalFrames} />
          <div className="contact-bar">
            <small>9:16 · 30 fps · Phụ đề định thời mẫu</small>
            {contacts.map((contact) => (
              <button type="button" key={`${contact.type}-${contact.localFrame}`}
                onClick={() => { player.current?.pause(); player.current?.seekTo(contact.localFrame); }}>
                {contact.type === 'footstep' ? 'Bước chân' : 'Tiếp đất'} · f{contact.localFrame}
              </button>
            ))}
          </div>
        </main>

        <aside className="inspector" aria-label="Tùy chỉnh phong cách">
          <section aria-labelledby="styles-heading">
            <h2 id="styles-heading">Phong cách</h2>
            <div className="filters" role="group" aria-label="Lọc phong cách theo chiều">
              {(['all', '2d', '2.5d'] as const).map((value) => (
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
          <section aria-labelledby="scene-heading">
            <h2 id="scene-heading">Thư viện cảnh</h2>
            <div className="fields">
              {([
                ['character', 'Nhân vật', characterOptions],
                ['background', 'Bối cảnh', backgroundOptions],
                ['motion', 'Chuyển động', visualRegistry.motions],
                ['expression', 'Biểu cảm', visualRegistry.expressions],
              ] as const).map(([key, label, entries]) => (
                <label key={key}>
                  <span>{label}</span>
                  <select value={shot[key]} onChange={(event) => setShot({ ...shot, [key]: event.target.value })}>
                    {entries.map((entry) => (
                      <option key={entry.id} value={entry.id}>{'name' in entry ? entry.name : assetLabels[entry.id] ?? entry.id}</option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </section>
          <section aria-labelledby="caption-heading">
            <h2 id="caption-heading">Phụ đề</h2>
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
      </div>
    </div>
  );
};
