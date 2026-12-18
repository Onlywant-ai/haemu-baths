import * as T from 'three';
import { withDaylight } from './daylight.mjs';
import firstVertex from '../shaders/first/grit.vert.glsl';
import firstFragment from '../shaders/first/grit.frag.glsl';
import chipVertex from '../shaders/grit.vert.glsl';
import chipFragment from '../shaders/grit.frag.glsl';
import depth from '../shaders/shadow.frag.glsl';

// Grain, fractured aggregate, and a bevelled ceramic shard. Local x/y describe
// the footprint; z describes thickness. The vertex shader places the long edge
// and varies outlines per instance while preserving a flat glazed top.
function piece(type){
  const vertices=[],indices=[];
  const push=(x,y,z,w=0)=>vertices.push(x,y,z,w);
  if(type===0){
    push(-1,-.52,-.336);push(.635,-.778,-.297);push(.539,.886,-.26);
    push(-.047,-.034,.975,1);
    indices.push(0,1,3,1,2,3,2,0,3);
  }else{
    const tile=type===2;
    const outline=tile?[[-1,-.913],[-.091,-.95],[.985,-.136],[.888,.953],[-.813,.986]]:
      [[-1,.04],[-.54,-.86],[.436,-.762],[1,.005],[.46,.817],[-.491,.792]];
    push(0,0,1,1);
    for(const [x,y] of outline){
      push(x*(tile?.928:.528),y*(tile?.928:.528),tile?.995:.786,1);
      push(x,y,tile?.767:.39,.46);
      push(x*.962,y*.947,tile?-.078:-.249,0);
    }
    for(let j=0;j<outline.length;j++){
      const a=1+3*j,b=1+3*((j+1)%outline.length);
      indices.push(0,a,b,a,a+1,b+1,a,b+1,b,a+1,a+2,b+2,a+1,b+2,b+1);
    }
  }
  return {vertices:new T.Float32BufferAttribute(vertices,4),index:new T.Uint16BufferAttribute(indices,1)};
}

export function granularLayers(scatter,u,first=false){
  const group=new T.Group(),entries=[];
  group.name='tile fragments and sand';
  const shapes=[0,1,2].map(piece);
  const settings={glslVersion:T.GLSL3,uniforms:u,vertexShader:first?firstVertex:chipVertex,side:T.DoubleSide};
  const visible=new T.RawShaderMaterial({...settings,fragmentShader:first?firstFragment:withDaylight(chipFragment)});
  const caster=new T.RawShaderMaterial({...settings,fragmentShader:depth});
  for(const item of scatter.bins.values()){
    const {mode,points,minX,maxX,minZ,maxZ,y}=item;
    const geometry=new T.InstancedBufferGeometry();
    const mesh=new T.Mesh(geometry,visible);
    const streams=new T.InstancedInterleavedBuffer(points,16,1);
    geometry.setAttribute('stone',shapes[mode].vertices);
    for(const [index,id] of ['site','axis','paint','bake'].entries())
      geometry.setAttribute(id,new T.InterleavedBufferAttribute(streams,4,4*index));
    geometry.setIndex(shapes[mode].index);
    geometry.instanceCount=points.length/16;
    const center=new T.Vector3(.5*(minX+maxX),y+.081,.5*(minZ+maxZ));
    const radius=.524*Math.hypot(maxX-minX,maxZ-minZ)+.294;
    geometry.boundingSphere=new T.Sphere(center,radius);
    geometry.boundingBox=new T.Box3(new T.Vector3(minX-.21,y-.05,minZ-.21),
                                     new T.Vector3(maxX+.21,y+.392,maxZ+.21));
    mesh.name='granules-'+mode;
    group.add(mesh);
    entries.push({mesh,mode,box:geometry.boundingBox,region:item.region});
  }
  function cast(renderer,light){
    const pre=new T.Scene();
    for(const e of entries)e.mesh.visible=e.mode>0;
    pre.add(group);pre.overrideMaterial=caster;
    renderer.autoClear=false;
    try{renderer.render(pre,light)}finally{renderer.autoClear=true;pre.remove(group)}
  }
  function select(eye,quality,pass){
    const factor=[.639,.855,1.,1.23][quality];
    for(const {mesh,mode,box,region} of entries){
      // The deck reflector clips out the basin. The lower reflector still
      // sees stones and broken glazed edges emerging through its own plane.
      if((pass===0&&region===3) || (pass>=0&&mode===0) ||
          (region===18&&eye.x<4.6) || (region===3&&eye.x>12.2)){
        mesh.visible=false;
        continue;
      }
      const cutoff=([5.16,14.42,23.28][mode])*factor*(pass===-1?1.:.77);
      mesh.visible=box.distanceToPoint(eye)<cutoff;
    }
  }
  return {group,cast,select};
}
