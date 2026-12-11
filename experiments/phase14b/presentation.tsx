import React from 'react';
import { CaptionLayer } from '../../src/composition/CaptionLayer.tsx';
import { TomHungCosmic } from '../../src/visual/motion-engine/tomhung-cosmic.tsx';
import { evaluateTomHungPose } from '../../src/visual/motion-engine/tomhung-rig.ts';
import { KineticText } from '../../src/visual/motion-engine/typography.tsx';
import { DEFAULT_PRODUCTION_VISIBILITY_POLICY } from '../../contracts/visibility.ts';
import { compose } from './shots.mjs';
import { backdropDefs, colors } from './geometry.mjs';

const figureFont = 'Segoe UI, Arial, sans-serif';
const staticSvg = `<defs><linearGradient id="foot-veil" x1="0" x2="0" y1="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#060B17" stop-opacity="0"/><stop offset=".61" stop-color="#060B17" stop-opacity=".88"/><stop offset="1" stop-color="#060B17"/></linearGradient><clipPath id="art-stage"><path d="M0 0H540V876H0Z"/></clipPath><linearGradient id="head-veil" x2="0" y2="1"><stop stop-color="#060B17" stop-opacity=".69"/><stop offset="1" stop-color="#060B17" stop-opacity="0"/></linearGradient></defs>`;

export function Presentation({ content, frame }: { content: any; frame: number }) {
  const { spec, timeline } = content;
  const { local, timing, i, camera, host, art, labelPosition, labelTiming, pick, p } = compose(spec, timeline, frame);
  const spotlight = i === 0 && local < 90;
  const captureLabel = pick.label && p > labelTiming[0] && p < labelTiming[1];
  const labelAlpha = captureLabel ? Math.min(1, (p - labelTiming[0]) / .08, (labelTiming[1] - p) / .07) : 0;
  const labelSize = spec.route==='universe' ? 30 : 24;
  const labelY = labelPosition[1]+8*(1-labelAlpha);
  const hookCues = i === 0 ? timing.motionScene?.textCues?.filter((c: any) => c.id.startsWith('hook-title-')) ?? [] : [];
  const overlayScene = { viewport: { width: 1080, height: 1920 }, objectsMap: new Map() } as Parameters<typeof KineticText>[0]['scene'];
  let pose;
  if (host) {
    const dx=(host.target.x-host.x)/host.scale, dy=(host.target.y-host.y)/host.scale;
    pose = evaluateTomHungPose({ frame:local, ambientFrame:frame, fps:30, seed:typeof timeline.seed === 'number' ? timeline.seed : 57,
      states:[{frame:0, motion:host.move, emotion:host.move==='surprise'?'surprised':host.move==='brand-signature'?'proud':'explaining',
        facing:'three-quarter-right',safeMarginPx:96}],fallbackTarget:{x:dx,y:dy} });
  }
  return <>
    <svg width="540" height="960" viewBox="0 0 540 960" xmlns="http://www.w3.org/2000/svg" aria-label={spec.title} fontFamily={figureFont} data-camera-mode={camera.mode}>
      <g dangerouslySetInnerHTML={{ __html: backdropDefs + staticSvg }} />
      <g clipPath="url(#art-stage)" dangerouslySetInnerHTML={{__html:art}} />
      {spotlight && <rect x="0" y="0" width="540" height="294" fill="url(#head-veil)" />}
      <rect x="0" y="722" width="540" height="238" fill="url(#foot-veil)" />
      {pose && host && <g transform={`translate(${host.x} ${host.y}) scale(${host.scale})`} opacity={host.opacity}>
        <TomHungCosmic id="world-host" pose={pose} seed={91} seconds={frame/30} />
      </g>}
      {captureLabel && !spotlight && <g opacity={labelAlpha}>
        <rect x={labelPosition[0]-11} y={labelY-labelSize-6} width={Math.min(424, 22+Array.from(pick.label).length*labelSize*.55)}
          height={labelSize+20} fill="#091423" fillOpacity=".9" rx="9" />
        <text x={labelPosition[0]} y={labelY} fill={spec.route==='universe'?colors.gold:colors.white} fontSize={labelSize}
          fontWeight="750" fontFamily={figureFont} letterSpacing=".1" paintOrder="stroke fill"
          stroke="#071019" strokeWidth="2.4" data-editorial-label="1">{pick.label}</text>
      </g>}
      <path d="M36 889H462" stroke="#465A77" strokeWidth="2" />
      <path d={`M36 889H${36+426*frame/Math.max(1,timeline.totalFrames-1)}`} stroke="#F6C765" strokeWidth="2" />
    </svg>
    <div className="overlay">
      {hookCues.length > 0 && <svg width="1080" height="1920" viewBox="0 0 1080 1920" style={{ position:'absolute', inset:0 }} aria-hidden="true">
        {hookCues.map((cue: any) => <KineticText key={cue.id} id={`world-${cue.id}`} cue={cue} frame={local}
          fps={30} scene={overlayScene} color="#FFF6E8" accent="#FFD42A" fontFamily={figureFont}
          outline={{ color:'#071322', width:4 }} visibilityPolicy={DEFAULT_PRODUCTION_VISIBILITY_POLICY} />)}
      </svg>}
      <CaptionLayer captions={timing.captions} localFrame={local} fps={30} style={timeline.captionStyle}
        mode={timeline.captionMode ?? 'karaoke'} width={1080} height={1920} />
    </div>
  </>;
}
