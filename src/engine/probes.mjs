import * as T from 'three';

// Cube face convention of WebGL's samplerCube. The camera up axis points along +t.
const directions=[
  [[1,0,0],[0,-1,0]],[[-1,0,0],[0,-1,0]],
  [[0,1,0],[0,0,1]],[[0,-1,0],[0,0,-1]],
  [[0,0,1],[0,-1,0]],[[0,0,-1],[0,-1,0]]
];
export const captures={
  probeSouth:[0,1.58,6.04],probeNorth:[0,1.48,-6.293],
  probeTub:[.1,-.692,-.368],probeWash:[14.91,1.56,-8.78],probeGallery:[8.875,5.285,-3.61]
};

export function captureRooms(renderer,scene,u,size=192){
  const camera=new T.PerspectiveCamera(90,1,.042,125);
  const target=new T.Vector3();
  const maps={};
  // Do not sample any of these maps until all six faces of every capture exist.
  u.probesReady.value=false;
  u.useMirror.value=false;
  for(const [name,location] of Object.entries(captures)){
    const cube=new T.WebGLCubeRenderTarget(size,{
      type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,
      magFilter:T.LinearFilter,depthBuffer:true
    });
    camera.position.set(...location);
    u.eye.value.copy(camera.position);
    for(let i=0;i<6;i++){
      const [direction,up]=directions[i];
      camera.up.set(...up);camera.lookAt(target.set(...direction).add(camera.position));
      camera.updateMatrixWorld();
      u.invVP.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).invert();
      cube.texture.mipmapsAutoUpdate=i===5;
      renderer.setRenderTarget(cube,i);
      renderer.render(scene,camera);
    }
    maps[name]=cube;
  }
  renderer.setRenderTarget(null);
  for(const [name,map] of Object.entries(maps))u[name].value=map.texture;
  u.useMirror.value=true;
  u.probesReady.value=true;
  return maps;
}
