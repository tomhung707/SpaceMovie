import { Player } from '@remotion/player';
import React, { useMemo, useState } from 'react';
import audioRegistryJson from '../../assets/audio.registry.json';
import visualRegistryJson from '../../assets/visual.registry.json';
import { BriefSchema } from '../../contracts/brief.schema.ts';
import {
  AudioRegistrySchema,
  VisualRegistrySchema,
} from '../../contracts/registry.schema.ts';
import type { StyleDimension } from '../../contracts/style.schema.ts';
import demoBriefJson from '../../projects/demo/brief.json';
import { buildStoryboard } from '../compiler/storyboard-builder.ts';
import { compileTimeline } from '../compiler/timeline-compiler.ts';
import { Film } from '../composition/Film.tsx';
import { extractMotionContacts } from '../visual/motions/contacts.ts';
import { listStylePacks } from '../visual/styles/index.ts';

const visualRegistry = VisualRegistrySchema.parse(visualRegistryJson);
const audioRegistry = AudioRegistrySchema.parse(audioRegistryJson);
const baseBrief = BriefSchema.parse(demoBriefJson);

export const StyleExplorerApp: React.FC = () => {
  const [dimensionFilter, setDimensionFilter] = useState<'all' | StyleDimension>('all');
  const styles = useMemo(
    () => listStylePacks(dimensionFilter === 'all' ? undefined : dimensionFilter),
    [dimensionFilter],
  );
  const [selectedStyleId, setSelectedStyleId] = useState<string>(styles[0]?.id ?? 'stickman-original-v1');
  const [background, setBackground] = useState<string>('room');
  const [motion, setMotion] = useState<string>('walk');
  const [expression, setExpression] = useState<string>('happy');
  const [character, setCharacter] = useState<string>('minh');
  const [fontSize, setFontSize] = useState<number>(68);

  const selectedStyle = styles.find((s) => s.id === selectedStyleId) ?? listStylePacks()[0];

  const previewTimeline = useMemo(() => {
    const previewBrief = {
      ...baseBrief,
      style: selectedStyle.id,
      caption: {
        ...selectedStyle.captionDefaults,
        fontSize,
      },
      shots: [
        {
          ...baseBrief.shots[0],
          background,
          character,
          motion,
          expression,
        },
      ],
    };
    const sb = buildStoryboard(previewBrief);
    return compileTimeline(sb, {
      contactExtractor: extractMotionContacts,
      visualRegistry,
      audioRegistry,
    });
  }, [selectedStyle, background, character, motion, expression, fontSize]);

  const handleDownloadStylePack = () => {
    const blob = new Blob([JSON.stringify(selectedStyle, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedStyle.id}.stylepack.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '360px 1fr', minHeight: '100vh' }}>
      <aside style={{ padding: 20, borderRight: '1px solid #2b3137', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <h1 style={{ margin: 0, fontSize: 20 }}>Style Explorer (Scaffold)</h1>
        <div style={{ display: 'flex', gap: 8 }}>
          {(['all', '2d', '2.5d'] as const).map((dim) => (
            <button
              key={dim}
              type="button"
              onClick={() => setDimensionFilter(dim)}
              style={{
                padding: '6px 12px',
                borderRadius: 6,
                border: '1px solid #3c444d',
                background: dimensionFilter === dim ? '#e76e50' : '#1d2227',
                color: '#fff',
                cursor: 'pointer',
              }}
            >
              {dim.toUpperCase()}
            </button>
          ))}
        </div>

        <div>
          <div style={{ fontSize: 12, opacity: 0.75, marginBottom: 6 }}>StylePack ({styles.length})</div>
          {styles.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSelectedStyleId(s.id)}
              style={{
                width: '100%',
                textAlign: 'left',
                padding: 10,
                marginBottom: 8,
                borderRadius: 8,
                border: selectedStyle.id === s.id ? '2px solid #e76e50' : '1px solid #333',
                background: '#1c2024',
                color: '#fff',
                cursor: 'pointer',
              }}
            >
              <strong>{s.name}</strong> ({s.dimension.toUpperCase()})
              <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                {Object.values(s.palette).map((hex, i) => (
                  <span
                    key={`${hex}-${i}`}
                    title={hex}
                    style={{ width: 18, height: 18, borderRadius: 4, background: hex, border: '1px solid #444' }}
                  />
                ))}
              </div>
            </button>
          ))}
        </div>

        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span>Character</span>
          <select value={character} onChange={(e) => setCharacter(e.target.value)}>
            {visualRegistry.characters.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span>Background</span>
          <select value={background} onChange={(e) => setBackground(e.target.value)}>
            {visualRegistry.backgrounds.map((b) => (
              <option key={b.id} value={b.id}>{b.id}</option>
            ))}
          </select>
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span>Motion</span>
          <select value={motion} onChange={(e) => setMotion(e.target.value)}>
            {visualRegistry.motions.map((m) => (
              <option key={m.id} value={m.id}>{m.id}</option>
            ))}
          </select>
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span>Expression</span>
          <select value={expression} onChange={(e) => setExpression(e.target.value)}>
            {visualRegistry.expressions.map((ex) => (
              <option key={ex.id} value={ex.id}>{ex.id}</option>
            ))}
          </select>
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span>Caption Size ({fontSize}px)</span>
          <input
            type="range"
            min={44}
            max={92}
            value={fontSize}
            onChange={(e) => setFontSize(Number(e.target.value))}
          />
        </label>

        <button
          type="button"
          onClick={handleDownloadStylePack}
          style={{
            padding: '10px 14px',
            borderRadius: 8,
            border: 'none',
            background: '#70a9a0',
            color: '#111',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          Save / Export StylePack JSON
        </button>
      </aside>

      <main style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Player
          component={Film}
          inputProps={{ timeline: previewTimeline, styleOverride: selectedStyle }}
          durationInFrames={previewTimeline.totalFrames}
          compositionWidth={previewTimeline.width}
          compositionHeight={previewTimeline.height}
          fps={previewTimeline.fps}
          controls
          loop
          style={{ height: '82vh', aspectRatio: '9 / 16', borderRadius: 12, overflow: 'hidden' }}
        />
      </main>
    </div>
  );
};
