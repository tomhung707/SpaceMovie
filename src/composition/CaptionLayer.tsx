import { createTikTokStyleCaptions, type Caption } from '@remotion/captions';
import React from 'react';
import type { CaptionStyle } from '../../contracts/brief.schema.ts';
import { frameToMs } from '../../contracts/timebase.ts';
import type { CompiledCaptionToken } from '../../contracts/timeline.schema.ts';

export type CaptionLayerProps = {
  captions: CompiledCaptionToken[];
  localFrame: number;
  fps: number;
  style: CaptionStyle;
};

/**
 * Renders mobile-safe word-highlighted captions using `@remotion/captions`.
 */
export const CaptionLayer: React.FC<CaptionLayerProps> = ({
  captions,
  localFrame,
  fps,
  style,
}) => {
  if (captions.length === 0) return null;

  const remotionCaptions: Caption[] = captions.map((c, idx) => ({
    text: idx === 0 ? c.text.trimStart() : ` ${c.text.trimStart()}`,
    startMs: c.startMs,
    endMs: c.endMs,
    timestampMs: c.timestampMs,
    confidence: c.confidence,
  }));

  const { pages } = createTikTokStyleCaptions({
    captions: remotionCaptions,
    combineTokensWithinMilliseconds: 4500,
  });

  const currentMs = frameToMs(localFrame, fps);
  const activePage =
    pages.find(
      (page) => currentMs >= page.startMs && currentMs < page.startMs + page.durationMs,
    ) ?? pages[0];

  if (!activePage) return null;

  return (
    <div
      style={{
        position: 'absolute',
        left: 90,
        right: 90,
        bottom: 285,
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: 16,
        textAlign: 'center',
        fontFamily: style.fontFamily,
        fontSize: style.fontSize,
        fontWeight: 900,
        lineHeight: 1.25,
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
            }}
          >
            {token.text.trim()}
          </span>
        );
      })}
    </div>
  );
};
