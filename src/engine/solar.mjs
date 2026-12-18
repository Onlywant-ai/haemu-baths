import * as T from 'three';
import {GLASS_X,PANE_HEIGHT,PANE_WIDTH,SUN_RADIUS} from '../scene/daylight.mjs';

// Fit the receiver volume, not the distant backdrop. A guard band around the
// volume covers the full angular kernel even at the far end of the gallery.
export function solarCamera(sun,world,limit=8192,coarse=false){
  const center=new T.Vector3(3.8,4.25,0);
  const camera=new T.OrthographicCamera(-1,1,1,-1,.25,88.25);
  camera.position.copy(center).addScaledVector(sun,49);
  camera.lookAt(center);
  camera.updateMatrixWorld();
  const axisX=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0);
  const axisY=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,1);
  const p=new T.Vector3(),bounds=new T.Box3();
  for(const [name,batch] of Object.entries(world.batches)){
    // Off-camera leaves may CAST shadows, but they need not receive them
    // beyond the silhouette of the building. Never crop the cast pass itself.
    if(name==='vista'||name==='garden')continue;
    const positions=batch.position;
    for(let i=0;i<positions.length;i+=3)
      bounds.expandByPoint(p.fromArray(positions,i).applyMatrix4(camera.matrixWorldInverse));
  }
  bounds.expandByScalar(.39);
  camera.left=bounds.min.x;camera.right=bounds.max.x;
  camera.bottom=bounds.min.y;camera.top=bounds.max.y;
  const width=camera.right-camera.left,height=camera.top-camera.bottom;
  camera.updateProjectionMatrix();
  const w=Math.min(limit,coarse?3072:8192);
  const h=Math.min(limit,Math.ceil((w*height/width)/128)*128);
  const footprint=new T.Vector4(width/w,height/h,camera.far-camera.near,SUN_RADIUS);
  const pane=new T.Vector4(GLASS_X,1/PANE_WIDTH,1/PANE_HEIGHT,12);
  return {camera,w,h,axisX,axisY,footprint,pane};
}
