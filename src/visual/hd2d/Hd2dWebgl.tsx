import { useThree } from '@react-three/fiber';
import { ThreeCanvas } from '@remotion/three';
import React, { memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { armBlocks } from './arm.ts';
import type { Block } from './blocks.ts';
import { billboardYaw, makeCamera, spriteLayout } from './projection.ts';
import type { Actor, Camera, StageFrame } from './scene-types.ts';
import { drawActor, makeGrain, raster } from './sprites.ts';

export type RasterOptions = {
  pixelScale: number;
  shadowMapSize: number;
  pixelDensity: number;
  shadows: boolean;
};

function textureFor(canvas: HTMLCanvasElement) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  return texture;
}

function View({ view }: { view: Camera }) {
  const camera = useMemo(() => makeCamera(view),[view]);
  const set = useThree((state) => state.set);
  useLayoutEffect(() => { set({ camera }); },[camera,set]);
  return null;
}

function BlockBatch({ items, density, shadows, surface }: {
  items: Block[]; density: number; shadows: boolean; surface: string;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const map = useMemo(() => surface === 'plain' || surface === 'glow' ? null : textureFor(makeGrain(surface,density)),[surface,density]);
  useEffect(() => () => map?.dispose(),[map]);
  useLayoutEffect(() => {
    const mesh = ref.current!;
    const transform = new THREE.Object3D();
    const color = new THREE.Color();
    for (let i=0; i<items.length; i++) {
      const { at,size,yaw } = items[i];
      transform.position.set(...at);
      transform.rotation.y = yaw ?? 0;
      transform.scale.set(...size);
      transform.updateMatrix();
      mesh.setMatrixAt(i,transform.matrix);
      mesh.setColorAt(i,color.set(items[i].color));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  },[items]);
  return (
    <instancedMesh ref={ref} args={[undefined,undefined,items.length]}
      castShadow={shadows && surface !== 'glow'} receiveShadow={shadows}>
      <boxGeometry args={[1,1,1]} />
      {surface === 'glow'
        ? <meshBasicMaterial toneMapped={false} />
        : <meshStandardMaterial map={map} roughness={.94} />}
    </instancedMesh>
  );
}

const Blocks = memo(function Blocks({ blocks, density, shadows }: { blocks: Block[]; density: number; shadows: boolean }) {
  const groups = useMemo(() => {
    const bySurface = new Map<string,Block[]>();
    for (const item of blocks) {
      const key = item.glow ? 'glow' : item.grain ?? 'plain';
      const group = bySurface.get(key) ?? [];
      group.push(item);
      bySurface.set(key,group);
    }
    return bySurface;
  },[blocks]);
  return [...groups].map(([surface,items]) => (
    <BlockBatch key={surface} surface={surface} items={items} density={density} shadows={shadows} />
  ));
});

function Sprite({ actor, yaw, shadows }: { actor: Actor; yaw: number; shadows: boolean }) {
  const { width,height,frameWidth,frameHeight,at } = spriteLayout(actor);
  const { ctx, texture } = useMemo(() => {
    const { canvas,ctx } = raster(frameWidth,frameHeight);
    return { ctx, texture:textureFor(canvas) };
  },[frameWidth,frameHeight]);
  useEffect(() => () => texture.dispose(),[texture]);
  useLayoutEffect(() => {
    drawActor(ctx,actor);
    texture.needsUpdate = true;
  },[actor,ctx,texture]);
  return (
    <group position={at}>
      {shadows && (
        <mesh position={[0,.025-at[1],0]} rotation={[-Math.PI/2,0,0]} scale={[.48,.3,1]}>
          <circleGeometry args={[1,16]} />
          <meshBasicMaterial color="#191522" transparent opacity={.24} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
        </mesh>
      )}
      <mesh position={[0,height/2,0]} rotation={[0,yaw,0]} castShadow={shadows} receiveShadow={shadows}>
        <planeGeometry args={[width,height]} />
        <meshStandardMaterial map={texture} emissiveMap={texture} emissive="#b6adba" emissiveIntensity={.28}
          roughness={1} alphaTest={.45} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

export function Hd2dWebgl({ frame, width, height, options }: {
  frame: StageFrame; width: number; height: number; options: RasterOptions;
}) {
  const { lighting,camera,actors,lights } = frame;
  const yaw = billboardYaw(camera);
  const drawing = [...frame.blocks,...actors.flatMap(armBlocks)];
  const { shadows,pixelDensity,shadowMapSize,pixelScale } = options;
  const distanceLight = Math.max(8,Math.abs(camera.target[0])+5);

  return (
    <ThreeCanvas width={width} height={height} dpr={pixelScale} shadows={shadows ? { type:THREE.PCFShadowMap } : false}
      frameloop="demand" gl={{ antialias:false, alpha:false, preserveDrawingBuffer:true, powerPreference:'high-performance' }}
      style={{ position:'absolute', inset:0, imageRendering:'pixelated' }}>
      <View view={camera} />
      <color attach="background" args={[lighting.sky]} />
      <fogExp2 attach="fog" args={[lighting.mist,frame.fog]} />
      <ambientLight color={lighting.ambient} intensity={lighting.fill} />
      <hemisphereLight args={[lighting.ambient,'#49333b',.74]} />
      <directionalLight position={lighting.sun} color={lighting.key} intensity={lighting.strength}
        castShadow={shadows} shadow-mapSize-width={shadowMapSize} shadow-mapSize-height={shadowMapSize}
        shadow-camera-left={-distanceLight} shadow-camera-right={distanceLight}
        shadow-camera-top={8} shadow-camera-bottom={-8} shadow-camera-near={.2} shadow-camera-far={28}
        shadow-bias={-.0004} shadow-normalBias={.029} shadow-radius={2} />
      {lights.map(({at,color,power,radius},i) => (
        <pointLight key={i} position={at} color={color} intensity={power} distance={radius} decay={2} />
      ))}
      <Blocks blocks={frame.scenery} density={pixelDensity} shadows={shadows} />
      <Blocks blocks={drawing} density={pixelDensity} shadows={shadows} />
      {actors.map((actor) => <Sprite key={actor.id} actor={actor} yaw={yaw} shadows={shadows} />)}
    </ThreeCanvas>
  );
}
