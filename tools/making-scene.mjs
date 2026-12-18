// A reconstruction from the same metre-scale mesh builders used by the scene.
// Only the study camera uses this neutral material and grid.
import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import { World } from '../src/scene/mesh.mjs';
import { basin, perimeter, roof, gallery } from '../src/scene/hall.mjs';
import { fittings } from '../src/scene/fittings.mjs';
import { annex } from '../src/scene/annex.mjs';
import { garden } from '../src/scene/garden.mjs';
import { weathering } from '../src/scene/weather.mjs';
import { POOL } from '../src/scene/palette.mjs';

const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFShadowMap;
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=.98;
const camera=new T.PerspectiveCamera(62,16/9,.055,105);
const scene=new T.Scene();
const hemi=new T.HemisphereLight(0xe8f4ff,0x9f8a72,1.08);
const sun=new T.DirectionalLight(0xffe7c8,4.55);
sun.position.set(-18,12,-7.8);
sun.castShadow=true;
sun.shadow.mapSize.set(3072,3072);
Object.assign(sun.shadow.camera,{top:21,bottom:-16,left:-22,right:22,near:.03,far:57});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias=-.00017;
sun.shadow.normalBias=.012;
sun.shadow.radius=2.5;
scene.add(hemi,sun,sun.target);
const buffer=new T.WebGLRenderTarget(640,360,{type:T.HalfFloatType,samples:4});
const composer=new EffectComposer(renderer,buffer);
composer.addPass(new RenderPass(scene,camera));
const ao=new GTAOPass(scene,camera,640,360,undefined,
 {radius:.827,distanceFallOff:1.36,distanceExponent:2.,thickness:.75,samples:24}, {radius:9,samples:20});
ao.blendIntensity=1.17;
composer.addPass(ao);
composer.addPass(new OutputPass());
const ground=new T.GridHelper(100,100,0x8dbba9,0x376677);
ground.position.y=POOL.bottom-.01;
scene.add(ground);
const chalk=new T.MeshStandardMaterial({color:0xcac9bc,roughness:.84,side:T.DoubleSide});
const trim=new T.MeshStandardMaterial({color:0x7b9895,roughness:.685,side:T.DoubleSide});
const trees=new T.MeshStandardMaterial({color:0x778a7a,roughness:.9,side:T.DoubleSide});
let root;
function line(points,c){
  const geo=new T.BufferGeometry().setFromPoints(points.map(p=>new T.Vector3(...p)));
  const m=new T.Line(geo,new T.LineBasicMaterial({color:c}));
  root.add(m);
}
function plan(){
  const {wall:x,end:z,bottom:y,halfStair:s,tread,steps}=POOL;
  for(const h of [y,0])
    line([[-x,h,z],[x,h,z],[x,h,-z],[-x,h,-z],[-x,h,z]],0xffcf77);
  for(const sign of [-1,1]){
    for(const a of [-x,x])line([[a,y,sign*z],[a,0,sign*z]],0xffcf77);
    let path=[];
    for(let i=0;i<=steps;i++){
      const h=i*y/steps,k=z-i*tread;
      if(i>0)path.push([s*sign,h-y/steps,k]);
      path.push([s*sign,h,k]);
      line([[-s,h,k],[s,h,k]],0xa4ddce);
    }
    line(path,0xa4ddce);
  }
  for(const a of [-2.875,0,2.875])line([[a,y,z-steps*tread],[a,y,-z]],0x8dbbae);
}
function model(stage){
  if(root){
    root.traverse(node=>{
      node.geometry?.dispose();
      if(node.isLine)node.material.dispose();
    });
    scene.remove(root);
  }
  root=new T.Group();scene.add(root);
  scene.background=new T.Color(stage?0xb5c8c9:0x12282e);
  scene.fog=new T.FogExp2(stage?0xb8cacb:0x12282e,stage?.008:.014);
  ground.visible=stage<2;
  if(!stage){plan();return}
  const world=new World();
  for(const build of [basin,perimeter,roof,gallery,fittings,garden].slice(0,stage)){
    if(build===garden)annex(world);
    build(world);
  }
  if(stage===6)weathering(world);
  const {batches}=world.finish();
  for(const name of ['building','detail','garden','loose']){
    const b=batches[name];
    if(!b.index.length)continue;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(b.position,3));
    g.setAttribute('normal',new T.BufferAttribute(b.normal,3));
    g.setIndex(new T.BufferAttribute(b.index,1));
    const mesh=new T.Mesh(g,name==='building'?chalk:name==='garden'?trees:trim);
    mesh.castShadow=mesh.receiveShadow=true;
    root.add(mesh);
    if(name==='building'){
      const edge=new T.LineSegments(new T.EdgesGeometry(g,42),new T.LineBasicMaterial({
        color:0x183237,transparent:true,opacity:.231,depthWrite:false
      }));
      root.add(edge);
    }
  }
}
let last=-1;
window.drawing=(stage,{width,height,p,look,fov})=>{
  if(last!==stage){model(stage);last=stage}
  renderer.setSize(width,height,false);
  camera.fov=fov;camera.aspect=width/height;
  camera.position.set(...p);camera.lookAt(...look);
  camera.updateProjectionMatrix();
  if(stage===0)renderer.render(scene,camera);
  else {
    composer.setSize(width,height);
    composer.render();
  }
  return renderer.domElement;
};
