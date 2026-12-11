import React from 'react';
import { Composition, registerRoot, useCurrentFrame } from 'remotion';
import { Presentation } from './presentation.tsx';

function Control({ content }: { content: any }) {
  const frame=useCurrentFrame();
  return <div id="frame" style={{ position:'relative',isolation:'isolate',overflow:'hidden',width:540,height:960,background:'#060B17' }}>
    <style>{`*{box-sizing:border-box} svg{display:block} .overlay{position:absolute;top:0;left:0;width:1080px;height:1920px;transform:scale(.5);transform-origin:0 0;pointer-events:none}`}</style>
    {content && <Presentation content={content} frame={445+frame} />}
  </div>;
}

registerRoot(() => <Composition id="CinematicWorldControl" component={Control} durationInFrames={180}
  fps={30} width={540} height={960} defaultProps={{content:null}} />);
