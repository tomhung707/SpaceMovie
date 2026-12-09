import { createTikTokStyleCaptions, type Caption } from '@remotion/captions';
import React from 'react';
import type { CaptionMode, CaptionStyle } from '../../contracts/brief.schema.ts';
import { frameToMs } from '../../contracts/timebase.ts';
import type { CompiledCaptionToken } from '../../contracts/timeline.schema.ts';

export type CaptionLayerProps = {
  captions: CompiledCaptionToken[];
  localFrame: number;
  fps: number;
  style: CaptionStyle;
  mode?: CaptionMode;
  chapterTitle?: string;
  width?: number;
  height?: number;
};

type SemanticChunk = {
  text: string;
  startMs: number;
  endMs: number;
};

function buildSemanticChunks(captions: CompiledCaptionToken[], maxCharsPerChunk = 76): SemanticChunk[] {
  const chunks: SemanticChunk[] = [];
  let buf: CompiledCaptionToken[] = [];
  let charLen = 0;

  const flush = () => {
    if (buf.length === 0) return;
    chunks.push({
      text: buf.map((t) => t.text.trim()).join(' '),
      startMs: buf[0].startMs,
      endMs: buf[buf.length - 1].endMs,
    });
    buf = [];
    charLen = 0;
  };

  for (const tok of captions) {
    const word = tok.text.trim();
    if (!word) continue;
    const projected = charLen + (buf.length > 0 ? 1 : 0) + word.length;
    if (buf.length > 0 && projected > maxCharsPerChunk) {
      flush();
    }
    buf.push(tok);
    charLen += (buf.length > 1 ? 1 : 0) + word.length;
    if (/[.!?;:,]$/.test(word) && charLen >= 22) {
      flush();
    }
  }
  flush();
  return chunks;
}

/**
 * Renders mobile-safe 9:16 karaoke OR landscape 16:9 cinematic / chapter-title subtitles
 * using `@remotion/captions`.
 */
export const CaptionLayer: React.FC<CaptionLayerProps> = ({
  captions,
  localFrame,
  fps,
  style,
  mode = 'karaoke',
  chapterTitle,
  width = 1080,
}) => {
  if (mode === 'off') return null;

  if (mode === 'chapter-title' && chapterTitle) {
    return (
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            padding: '18px 42px',
            borderRadius: 6,
            background: 'rgba(10, 12, 18, 0.72)',
            border: '1px solid rgba(244, 194, 114, 0.45)',
            color: style.color,
            fontFamily: style.fontFamily,
            fontSize: Math.round(style.fontSize * 1.15),
            letterSpacing: 3,
            textTransform: 'uppercase',
            textShadow: style.shadow ?? '0 2px 8px rgba(0,0,0,0.85)',
          }}
        >
          {chapterTitle}
        </div>
      </div>
    );
  }

  if (captions.length === 0) return null;

  const isLandscape = width >= 1600 || style.safeZone === 'landscape-16x9';
  const currentMs = frameToMs(localFrame, fps);

  if (mode === 'cinematic') {
    const chunks = buildSemanticChunks(captions, isLandscape ? 58 : 34);
    const active =
      chunks.find((ch) => currentMs >= ch.startMs && currentMs <= ch.endMs) ??
      chunks[chunks.length - 1];
    if (!active) return null;

    const maxLines = style.maxLines ?? 2;
    const positionStyle: React.CSSProperties =
      style.position === 'top'
        ? { top: isLandscape ? 54 : 180 }
        : style.position === 'center'
          ? { top: '50%', transform: 'translateY(-50%)' }
          : { bottom: isLandscape ? 62 : 240 };

    return (
      <div
        style={{
          position: 'absolute',
          left: isLandscape ? 180 : 90,
          right: isLandscape ? 180 : 90,
          ...positionStyle,
          display: 'flex',
          justifyContent: 'center',
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            maxWidth: isLandscape ? 1280 : 880,
            padding: isLandscape ? '10px 24px' : '8px 18px',
            borderRadius: 8,
            background: 'rgba(8, 10, 16, 0.62)',
            color: style.color,
            fontFamily: style.fontFamily,
            fontSize: isLandscape ? Math.min(style.fontSize, 42) : style.fontSize,
            fontWeight: 600,
            lineHeight: style.lineSpacing ?? 1.35,
            textAlign: 'center',
            WebkitTextStroke: `${Math.max(1, Math.min(style.outlineWidth, 3))}px ${style.outline}`,
            paintOrder: 'stroke fill',
            textShadow: style.shadow ?? '0 2px 6px rgba(0,0,0,0.9)',
            display: '-webkit-box',
            WebkitLineClamp: maxLines,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {active.text}
        </div>
      </div>
    );
  }

  // Karaoke mode (default for Shorts)
  const remotionCaptions: Caption[] = captions.map((c, idx) => ({
    text: idx === 0 ? c.text.trimStart() : ` ${c.text.trimStart()}`,
    startMs: c.startMs,
    endMs: c.endMs,
    timestampMs: c.timestampMs,
    confidence: c.confidence,
  }));

  const { pages } = createTikTokStyleCaptions({
    captions: remotionCaptions,
    combineTokensWithinMilliseconds: 1200,
  });

  const activePage =
    pages.find(
      (page) => currentMs >= page.startMs && currentMs < page.startMs + page.durationMs,
    ) ?? pages[0];

  if (!activePage) return null;

  return (
    <div
      style={{
        position: 'absolute',
        left: isLandscape ? 160 : 90,
        right: isLandscape ? 160 : 90,
        bottom: isLandscape ? 64 : 285,
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: isLandscape ? 12 : 16,
        textAlign: 'center',
        fontFamily: style.fontFamily,
        fontSize: style.fontSize,
        fontWeight: 900,
        lineHeight: style.lineSpacing ?? 1.25,
      }}
    >
      {activePage.tokens.map((token, i) => {
        const isActive = currentMs >= token.fromMs && currentMs < token.toMs;
        return (
          <span
            key={`${token.fromMs}-${i}`}
            style={{
              color: isActive ? style.highlight : style.color,
              WebkitTextStroke: `${style.outlineWidth}px ${style.outline}`,
              paintOrder: 'stroke fill',
              ...(style.shadow ? { textShadow: style.shadow } : {}),
            }}
          >
            {token.text.trim()}
          </span>
        );
      })}
    </div>
  );
};
