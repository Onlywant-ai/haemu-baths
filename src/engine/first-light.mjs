// The 1.0 lighting path. These are the project's own original shader stages.
// Keep the 2D lightmap and its sampling code paired. Both lighting paths
// share the interior meshes, photo maps, tile relief, water and camera.
import * as T from 'three';
import { World } from '../scene/mesh.mjs';
import { garden } from '../scene/garden.mjs';
import surface from '../shaders/first/surface.frag.glsl';
import sky from '../shaders/first/sky.frag.glsl';
import dust from '../shaders/first/dust.vert.glsl';
import air from '../shaders/first/atmosphere.frag.glsl';
import exposure from '../shaders/first/exposure.frag.glsl';
import finish from '../shaders/first/finish.frag.glsl';
import resolve from '../shaders/first/resolve.frag.glsl';

export const early={
  surface,sky,dust,air,exposure,finish,resolve,
  sun:[-.872,.355,-.382],colour:[9.85,5.87,2.64],steps:[20,36,52,76]
};

export function firstGarden(world){
  const outside=new World();
  Object.assign(outside,structuredClone(world.gardenAtlas));
  garden(outside,true);
  return outside.finish().batches.garden;
}
export function firstSun(sun,limit,coarse){
  const camera=new T.OrthographicCamera(-22,22,17,-17,.1,89);
  const center=new T.Vector3(2,3,0);
  camera.position.copy(center).addScaledVector(sun,43);
  camera.lookAt(center);
  camera.updateMatrixWorld();
  const size=Math.min(coarse?2048:4096,limit);
  return {camera,w:size,h:size};
}
