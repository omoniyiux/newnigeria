import { Canvas, useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { useGame } from '../game/state/gameStore';
import { BuildingLayer } from './BuildingLayer';
import { CameraRig } from './CameraRig';
import { Environment } from './Environment';
import { Interaction } from './Interaction';
import { sharedUniforms } from './materials';
import { Scenery } from './Scenery';
import { Terrain } from './Terrain';
import { Vegetation } from './Vegetation';
import { Water } from './Water';
import { BuildingsView, PlacementGhost, RoadsView } from './WorldViews';
import { getTerrain } from './worldContext';
import { Traffic } from './Traffic';
import { Pedestrians } from './Pedestrians';
import { Construction } from './Construction';
import { Weather } from './Weather';
import { PostFX } from './PostFX';
import { StreetProps } from './StreetProps';
import { LabelProjector } from './LabelProjector';
import { Outskirts } from './Outskirts';
import { Landmarks } from './Landmarks';
import { RoadActors } from './RoadActors';
import { Transit } from './Transit';
import { Farms } from './Farms';

function Clock() {
  const frames = { n: 0 };
  useFrame((_, dt) => {
    sharedUniforms.uTime.value += Math.min(dt, 0.1);
    frames.n++;
    if (frames.n === 4) document.dispatchEvent(new Event('scene-ready'));
  });
  return null;
}

function SceneContents() {
  const grid = useGame((s) => s.game!.grid);
  const worldVersion = useGame((s) => s.worldVersion);
  const raining = useGame((s) => s.game!.raining);
  const settings = useGame((s) => s.settings);
  const terrain = useMemo(() => getTerrain(grid), [grid]);
  const layer = useMemo(() => new BuildingLayer(), []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const buildings = useMemo(() => useGame.getState().game!.buildings, [worldVersion]);
  const shadowSize = settings.quality === 'high' ? 2048 : settings.quality === 'medium' ? 1536 : 1024;
  return (
    <>
      <Clock />
      <Environment rain={raining} shadowSize={shadowSize} />
      <Terrain terrain={terrain} />
      <Water terrain={terrain} rain={raining} />
      <RoadsView />
      <StreetProps buildings={buildings} />
      <BuildingsView layer={layer} />
      <Vegetation terrain={terrain} buildings={buildings} grid={grid} />
      <Scenery terrain={terrain} />
      <Outskirts terrain={terrain} />
      <Landmarks terrain={terrain} />
      <Transit terrain={terrain} />
      <Farms terrain={terrain} />
      <Traffic terrain={terrain} />
      <Pedestrians buildings={buildings} />
      <RoadActors buildings={buildings} />
      <Construction />
      <Weather />
      <PlacementGhost />
      <CameraRig />
      <Interaction layer={layer} />
      <LabelProjector />
      {settings.postFx && <PostFX />}
    </>
  );
}

export function GameScene() {
  return (
    <Canvas
      shadows="soft"
      dpr={[1, 1.5]}
      camera={{ fov: 36, near: 1, far: 6000, position: [200, 200, 200] }}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.92 }}
      style={{ position: 'absolute', inset: 0 }}
      data-testid="world-canvas"
      onCreated={({ gl, scene }) => Object.assign(window as object, { __gl: gl, __scene: scene })}
    >
      <SceneContents />
    </Canvas>
  );
}
