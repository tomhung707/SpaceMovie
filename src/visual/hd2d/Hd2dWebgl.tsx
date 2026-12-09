import { useThree } from '@react-three/fiber';
import { ThreeCanvas } from '@remotion/three';
import React, { memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { blockGeometry } from './geometry.ts';
import type { Block } from './blocks.ts';
import { billboardYaw, makeCamera, spriteLayout, spriteMapping } from './projection.ts';
import type { Actor, Camera, StageFrame } from './scene-types.ts';
import { drawActor, raster } from './sprites.ts';
import { makeGrain } from './tiles.ts';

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

function BlockBatch({ items, density, shadows }: { items: Block[]; density: number; shadows: boolean }) {
  const { grain, shape = 'box', glow, unlit } = items[0];
  const cutout = shape === 'plane' || shape === 'tile';
  const ref = useRef<THREE.InstancedMesh>(null);
  const nativeDetail = grain === 'warning' || grain === 'parchment' || grain === 'ledger-page' || grain === 'route-map';
  const map = useMemo(() => grain ? textureFor(makeGrain(grain,nativeDetail ? 64 : density)) : null,[grain,density,nativeDetail]);
  const geometry = useMemo(() => blockGeometry(shape),[shape]);
  useEffect(() => () => map?.dispose(),[map]);
  useEffect(() => () => geometry.dispose(),[geometry]);
  useLayoutEffect(() => {
    const mesh = ref.current!;
    const transform = new THREE.Object3D();
    const color = new THREE.Color();
    for (let i=0; i<items.length; i++) {
      const { at,size,yaw,pitch,roll } = items[i];
      transform.position.set(...at);
      transform.rotation.set(pitch ?? 0,yaw ?? 0,roll ?? 0,'YXZ');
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
    <instancedMesh ref={ref} args={[geometry,undefined,items.length]}
      castShadow={shadows && !glow && shape !== 'tile'} receiveShadow={shadows}>
      {glow || unlit
        ? <meshBasicMaterial map={map} toneMapped={false} alphaTest={cutout ? .5 : 0} />
        : <meshStandardMaterial map={map} roughness={.94} alphaTest={cutout ? .5 : 0}
            side={shape === 'plane' ? THREE.DoubleSide : THREE.FrontSide} />}
    </instancedMesh>
  );
}

const Blocks = memo(function Blocks({ blocks, density, shadows }: { blocks: Block[]; density: number; shadows: boolean }) {
  const groups = useMemo(() => {
    const bySurface = new Map<string,Block[]>();
    for (const item of blocks) {
      const key = [item.shape,item.grain,item.glow,item.unlit].join(':');
      const group = bySurface.get(key) ?? [];
      group.push(item);
      bySurface.set(key,group);
    }
    return bySurface;
  },[blocks]);
  return [...groups].map(([key,items]) => (
    <BlockBatch key={key} items={items} density={density} shadows={shadows} />
  ));
});

const contactOpacity = .56;

function contactMap() {
  const {canvas,ctx} = raster(64,64);
  const gradient = ctx.createRadialGradient(32,32,0,32,32,31.5);
  gradient.addColorStop(0,'#191725');
  gradient.addColorStop(.35,'#191725C8');
  gradient.addColorStop(.7,'#19172556');
  gradient.addColorStop(1,'#19172500');
  ctx.fillStyle = gradient;
  ctx.fillRect(0,0,64,64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function Sprite({ actor, camera, yaw, shadow }: { actor: Actor; camera: Camera; yaw: number; shadow: THREE.Texture | null }) {
  const { width,height,frameWidth,frameHeight,at } = spriteLayout(actor);
  const { ctx,texture } = useMemo(() => {
    const { canvas,ctx } = raster(frameWidth*2,Math.floor(frameHeight/4)+frameHeight);
    return { ctx,texture:textureFor(canvas) };
  },[frameWidth,frameHeight]);
  useEffect(() => () => texture.dispose(),[texture]);
  useLayoutEffect(() => {
    drawActor(ctx,actor,spriteMapping(actor,camera,yaw));
    texture.needsUpdate = true;
  },[actor,camera,ctx,texture,yaw]);
  const extra = height*Math.floor(frameHeight/4)/frameHeight;
  return (
    <group position={at}>
      {shadow && (
        <mesh position={[0,.044-at[1],0]} rotation={[-Math.PI/2,0,0]} scale={[1.23,.84,1]}>
          <planeGeometry args={[1,1]} />
          <meshBasicMaterial map={shadow} transparent opacity={contactOpacity} depthWrite={false} />
        </mesh>
      )}
      <mesh position={[0,(height+extra)/2,0]} rotation={[0,yaw,0]} castShadow={!!shadow} receiveShadow={!!shadow}>
        <planeGeometry args={[width*2,height+extra]} />
        <meshStandardMaterial map={texture} emissiveMap={texture} emissive="#e5d8e6" emissiveIntensity={.10}
          roughness={1} alphaTest={.5} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

export function Hd2dWebgl({ frame, width, height, options }: {
  frame: StageFrame; width: number; height: number; options: RasterOptions;
}) {
  const { lighting,camera,actors,lights } = frame;
  const yaw = billboardYaw(camera);
  const { shadows,pixelDensity,shadowMapSize,pixelScale } = options;
  const shadow = useMemo(() => shadows ? contactMap() : null,[shadows]);
  useEffect(() => () => shadow?.dispose(),[shadow]);
  const distanceLight = Math.max(8,Math.abs(camera.target[0])+5);

  return (
    <ThreeCanvas width={width} height={height} dpr={pixelScale} shadows={shadows ? { type:THREE.PCFShadowMap } : false}
      frameloop="demand" gl={{ antialias:false, alpha:false, preserveDrawingBuffer:true, powerPreference:'high-performance' }}
      style={{ position:'absolute', inset:0, imageRendering:'pixelated' }}>
      <View view={camera} />
      <color attach="background" args={[lighting.sky]} />
      <fogExp2 attach="fog" args={[lighting.mist,frame.fog]} />
      <ambientLight color={lighting.ambient} intensity={lighting.fill} />
      <hemisphereLight args={[lighting.ambient,'#533C53',.66]} />
      <directionalLight position={lighting.sun} color={lighting.key} intensity={lighting.strength}
        castShadow={shadows} shadow-mapSize-width={shadowMapSize} shadow-mapSize-height={shadowMapSize}
        shadow-camera-left={-distanceLight} shadow-camera-right={distanceLight}
        shadow-camera-top={8} shadow-camera-bottom={-8} shadow-camera-near={.2} shadow-camera-far={28}
        shadow-bias={-.0004} shadow-normalBias={.029} shadow-radius={2} />
      {lights.map(({at,color,power,radius},i) => (
        <pointLight key={i} position={at} color={color} intensity={power} distance={radius} decay={2} />
      ))}
      <Blocks blocks={frame.scenery} density={pixelDensity} shadows={shadows} />
      <Blocks blocks={frame.blocks} density={pixelDensity} shadows={shadows} />
      {actors.map((actor) => <Sprite key={actor.id} actor={actor} camera={camera} yaw={yaw} shadow={shadow} />)}
    </ThreeCanvas>
  );
}
