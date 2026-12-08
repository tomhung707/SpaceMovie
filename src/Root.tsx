import React from 'react';
import {Composition} from 'remotion';
import {Film} from './Film';
import {briefSchema,duration} from './engine/contract.mjs';
import input from '../projects/demo/brief.json';
const brief=briefSchema.parse(input);
export const Root:React.FC=()=> <Composition id="Demo" component={Film} durationInFrames={duration(brief)} fps={brief.fps} width={brief.width} height={brief.height} defaultProps={{brief}} calculateMetadata={({props})=>{const validated=briefSchema.parse(props.brief);return {durationInFrames:duration(validated),props:{brief:validated}};}}/>;
