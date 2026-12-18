import * as T from 'three';
import { SUN,SUN_COLOR,POOL } from '../scene/palette.mjs';
import { randomSource } from '../scene/mesh.mjs';
import { loadTextures } from './textures.mjs';
import { captures,captureRooms } from './probes.mjs';
import surfaceVert from '../shaders/surface.vert.glsl';
import surfaceTemplate from '../shaders/surface.frag.glsl';
import masonry from '../shaders/masonry.glsl';
import ceramic from '../shaders/ceramic.glsl';
import marks from '../shaders/marks.glsl';
import skyFrag from '../shaders/sky.frag.glsl';
import shadowVert from '../shaders/shadow.vert.glsl';
import shadowFrag from '../shaders/shadow.frag.glsl';
import screenVert from '../shaders/quad.vert.glsl';
import atmosphereFrag from '../shaders/atmosphere.frag.glsl';
import finishFrag from '../shaders/finish.frag.glsl';
import resolveFrag from '../shaders/resolve.frag.glsl';
import lensFrag from '../shaders/lens.frag.glsl';
import dustVert from '../shaders/dust.vert.glsl';
import dustFrag from '../shaders/dust.frag.glsl';
import meterFrag from '../shaders/exposure.frag.glsl';
import dropsVert from '../shaders/drops.vert.glsl';
import dropsFrag from '../shaders/drops.frag.glsl';
const surfaceFrag=surfaceTemplate
  .replace('/* MARKS */',()=>marks)
  .replace('/* MASONRY */',()=>masonry)
  .replace('/* CERAMIC */',()=>ceramic);

function hdrTarget(width,height,depth=true,mips=true) {
  const rt=new T.WebGLRenderTarget(width,height,{
    type:T.HalfFloatType,depthBuffer:depth,stencilBuffer:false,
    generateMipmaps:mips,minFilter:mips?T.LinearMipmapLinearFilter:T.NearestFilter,
    magFilter:mips?T.LinearFilter:T.NearestFilter
  });
  return rt;
}
function depthTexture(width,height){
  const depth=new T.DepthTexture(width,height,T.UnsignedIntType);
  depth.magFilter=depth.minFilter=T.NearestFilter;
  return depth;
}
function shader(v,f,uniforms,extra={}) {
  return new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:v,fragmentShader:f,uniforms,side:T.DoubleSide,...extra});
}
function screen(f,u) {
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),shader(screenVert,f,u,{depthWrite:false,depthTest:false}));
  mesh.frustumCulled=false;
  return mesh;
}
function airborne(u){
  const random=randomSource(38214),n=8400;
  const geometry=new T.BufferGeometry();
  const points=new Float32Array(3*n),seed=new Float32Array(n);
  for(let i=0;i<n;i++){
    points[3*i]=random(-8.2,10.9);
    points[3*i+1]=random(.07,9.);
    points[3*i+2]=random(-15.2,15.2);
    seed[i]=random();
  }
  geometry.setAttribute('position',new T.BufferAttribute(points,3));
  geometry.setAttribute('seed',new T.BufferAttribute(seed,1));
  const dust=new T.Points(geometry,shader(dustVert,dustFrag,u,{
    transparent:true,blending:T.AdditiveBlending,depthWrite:false
  }));
  dust.renderOrder=4;
  return dust;
}
function halton(n,b){
  let k=1,v=0;
  for(;n>0;n=Math.floor(n/b)){k/=b;v+=(n%b)*k;}
  return v-.5;
}
function leaks(u){
  const positions=[],timing=[];
  function emitter(x,y,z,ground,period,phase) {
    for(let j=0;j<2;j++){
      positions.push(x,y,z);
      timing.push(period,phase,ground,j);
    }
  }
  emitter(-2.13,11.69,3.8,POOL.bottom,3.7,.3);
  emitter(2.7,12.1,-6.3,POOL.bottom,4.3,2.1);
  emitter(14.5,4.74,-8.2,0,2.7,1.);
  const r=randomSource(103481);
  for(let j=0;j<12;j++){
    emitter(17.309+r(-.09,.09),2.268,-8.527+r(-.085,.085),0,r(.872,1.652),r(.04,1.8));
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('timing',new T.Float32BufferAttribute(timing,4));
  const mesh=new T.LineSegments(geometry,shader(dropsVert,dropsFrag,u,{
    transparent:true,blending:T.AdditiveBlending,depthWrite:false
  }));
  mesh.frustumCulled=false;
  return mesh;
}
function geometry(batch) {
  const geo=new T.BufferGeometry();
  for(const [name,buffer,size] of [['position',batch.position,3],['normal',batch.normal,3],['style',batch.color,4],['chart',batch.uv,4]])
    geo.setAttribute(name,new T.BufferAttribute(buffer,size));
  geo.setIndex(new T.BufferAttribute(batch.index,1));
  geo.computeBoundingSphere();
  return geo;
}
const vec=(...a)=>new T.Vector3(...a);
const matrix=()=>new T.Matrix4();
const setVP=(out,camera)=>out.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);

export async function createEngine(canvas,world) {
  const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:true});
  if(!renderer.extensions.has('EXT_color_buffer_float'))throw Error('이 기기에서는 WebGL 2 HDR 렌더링을 지원하지 않습니다.');
  renderer.debug.onShaderError=(gl,program,vert,frag)=>{
    console.error(gl.getProgramInfoLog(program),gl.getShaderInfoLog(vert),gl.getShaderInfoLog(frag));
    throw Error('그래픽 드라이버에서 셰이더를 준비하지 못했습니다. 하드웨어 가속이 켜진 최신 Chrome 또는 Edge에서 열어 주세요.');
  };
  const textures=await loadTextures(world);
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(64,1,.055,160);
  camera.rotation.order='YXZ';
  const mirrorCam=camera.clone();
  const light=new T.OrthographicCamera(-22,22,17,-17,.1,89);
  const sun=vec(...SUN).normalize();
  const center=vec(2,3,0);
  light.position.copy(center).addScaledVector(sun,43);
  light.lookAt(center);
  light.updateMatrixWorld();
  const shadowSize=Math.min(matchMedia('(pointer:coarse)').matches?2048:4096,renderer.capabilities.maxTextureSize);
  const shadows=new T.WebGLRenderTarget(shadowSize,shadowSize,{format:T.RedFormat});
  shadows.depthTexture=depthTexture(shadowSize,shadowSize);
  const torchCam=new T.PerspectiveCamera(76,1,.048,19);
  const torchShadow=new T.WebGLRenderTarget(1024,1024,{format:T.RedFormat});
  torchShadow.depthTexture=depthTexture(1024,1024);
  const main=hdrTarget(1,1);
  main.depthTexture=depthTexture(1,1);
  const pool=hdrTarget(1,1),deck=hdrTarget(1,1);
  const volume=hdrTarget(1,1,false,false);
  const grade=hdrTarget(1,1,false,false);
  let history=hdrTarget(1,1,false,false),resolved=hdrTarget(1,1,false,false);
  let meterA=hdrTarget(1,1,false,false),meterB=hdrTarget(1,1,false,false),lastTime=0;
  for(const rt of [history,resolved])rt.texture.minFilter=rt.texture.magFilter=T.LinearFilter;
  const values={
    ...textures,eye:vec(),sun,sunlight:vec(...SUN_COLOR),lightVP:setVP(matrix(),light),invVP:matrix(),clipPlane:-200.,
    sunDisk:new T.Vector4(-1,-1,0,0),optics:true,wallRelief:false,
    basinVP:matrix(),deckVP:matrix(),basinMirror:null,deckMirror:null,shadowMap:shadows.depthTexture,
    shadowPixel:1/shadowSize,wetness:1,useGI:true,useMirror:true,torchOn:false,
    torchPos:vec(),torchDir:vec(),torchBounce:vec(),time:0,
    torchMap:torchShadow.depthTexture,torchVP:matrix(),bounceTint:vec(),
    stepsInWater:Array.from({length:6},()=>new T.Vector4(0,0,0,-100)),
    resolution:new T.Vector2(),image:main.texture,zBuffer:main.depthTexture,fog:volume.texture,
    exposure:.89,bloom:.58,fade:1,steps:48,shafts:true,occlusion:true,jitter:.5,
    cut:true,seconds:0,priorMeter:null,meter:null,divider:-1,passWidth:1,stage:0,
    grade:grade.texture,history:null,resolved:null,previousVP:matrix(),stableInverse:matrix(),fresh:true,probesReady:false
  };
  for(const [name,point] of Object.entries(captures)){
    values[name]=null;
    values[name+'Pos']=vec(...point);
  }
  const u=Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value}]));
  const opaque=shader(surfaceVert,surfaceFrag,u);
  const transparent=shader(surfaceVert,surfaceFrag,u,{transparent:true,depthWrite:false});
  const models={};
  for(const [name,batch] of Object.entries(world.batches)){
    if(!batch.position.length)continue;
    const m=new T.Mesh(geometry(batch),name==='glazing'?transparent:opaque);
    m.name=name;
    scene.add(m);
    models[name]=m;
  }
  // Static sun, so only one rasterization is needed for the whole walkthrough.
  if(models.glazing)models.glazing.visible=false;
  if(models.vista)models.vista.visible=false;
  const depthMaterial=shader(shadowVert,shadowFrag,{});
  scene.overrideMaterial=depthMaterial;
  renderer.setRenderTarget(shadows);
  renderer.render(scene,light);
  scene.overrideMaterial=null;
  if(models.glazing)models.glazing.visible=true;
  if(models.vista)models.vista.visible=true;
  const sky=screen(skyFrag,u);
  sky.renderOrder=-150;
  scene.add(sky);
  const rooms=captureRooms(renderer,scene,u,matchMedia('(pointer:coarse)').matches?96:256);
  const atmosphere=screen(atmosphereFrag,u);
  const meter=screen(meterFrag,u);
  const finish=screen(finishFrag,u);
  const temporal=screen(resolveFrag,u);
  const lens=screen(lensFrag,u);
  const dust=airborne(u);
  const drops=leaks(u);
  scene.add(dust,drops);
  let quality=2;
  let frame=0,previousFlags='';
  function resize(width,height,level=quality,density=window.devicePixelRatio){
    quality=level;
    const scale=Math.min(density*[.72,1,1,1.25][level],Math.sqrt([1050000,2100000,4050000,8900000][level]/(width*height)));
    const W=Math.max(2,Math.round(width*scale)),H=Math.max(2,Math.round(height*scale));
    renderer.setSize(W,H,false);main.setSize(W,H);
    const f=[.3,.43,.63,.87][level];
    pool.setSize(Math.ceil(f*W),Math.ceil(f*H));
    deck.setSize(Math.ceil(.77*f*W),Math.ceil(.77*f*H));
    volume.setSize(Math.ceil(W/(level<2?3:2)),Math.ceil(H/(level<2?3:2)));
    for(const rt of [grade,history,resolved])rt.setSize(level===0?1:W,level===0?1:H);
    frame=0;
    u.steps.value=[20,36,52,76][level];
    u.wallRelief.value=level>=2;
    u.resolution.value.set(W,H);
    camera.aspect=width/height;
    camera.updateProjectionMatrix();
  }
  function view(cam,rt,height){
    cam.updateMatrixWorld();
    u.eye.value.copy(cam.position);
    u.clipPlane.value=height;
    u.passWidth.value=rt.width;
    setVP(u.invVP.value,cam).invert();
    renderer.setRenderTarget(rt);
    renderer.render(scene,cam);
  }
  const dir=vec(),target=vec(),raycaster=new T.Raycaster();
  function reflect(height,rt,projection) {
    mirrorCam.copy(camera);
    mirrorCam.position.y=height*2-camera.position.y;
    target.copy(dir);target.y=-target.y;
    target.add(mirrorCam.position);
    mirrorCam.up.set(0,-1,0);
    mirrorCam.lookAt(target);
    view(mirrorCam,rt,height);
    setVP(projection,mirrorCam);
  }
  let lastTorch=-1,splashIndex=0;
  function clearSplashes(){
    for(const step of u.stepsInWater.value)step.w=-100;
    splashIndex=0;
  }
  function splash(x,y,z,t){
    const step=u.stepsInWater.value[splashIndex++%6];
    step.set(x,z,y,t);
  }
  const previousEye=vec(),previousDir=vec(),stableVP=matrix(),sunClip=new T.Vector4();
  function render(t,settings={}) {
    u.time.value=t;
    u.divider.value=settings.divider??-1;
    u.stage.value=settings.stage??0;
    for(const k of ['useGI','useMirror','wetness','torchOn','exposure','bloom','fade','shafts','occlusion','optics']){
      if(k in settings)u[k].value=settings[k];
    }
    camera.updateMatrixWorld();
    camera.getWorldDirection(dir);
    dust.visible=false;
    if(u.torchOn.value){
      const pos=u.torchPos.value.set(.127,-.098,.023).applyQuaternion(camera.quaternion).add(camera.position);
      u.torchDir.value.copy(dir);
      torchCam.position.copy(pos);
      torchCam.quaternion.copy(camera.quaternion);
      torchCam.updateMatrixWorld();
      setVP(u.torchVP.value,torchCam);
      drops.visible=sky.visible=models.glazing.visible=models.vista.visible=false;
      scene.overrideMaterial=depthMaterial;
      renderer.setRenderTarget(torchShadow);
      renderer.render(scene,torchCam);
      scene.overrideMaterial=null;
      drops.visible=sky.visible=models.glazing.visible=models.vista.visible=true;
      if(t-lastTorch>.08 || t<lastTorch) {
        lastTorch=t;
        raycaster.set(camera.position,dir);
        raycaster.far=12;
        const hit=raycaster.intersectObjects([models.building,models.detail],false)[0];
        u.torchBounce.value.copy(camera.position).addScaledVector(dir,hit?hit.distance-.24:12);
        const tint=u.bounceTint.value.set(0,0,0);
        if(hit){
          const attr=hit.object.geometry.getAttribute('style');
          const index=hit.face.a;
          tint.set(attr.getX(index),attr.getY(index)*.91,attr.getZ(index)*.71);
          tint.multiplyScalar(1.7/(1+.063*hit.distance*hit.distance));
        }
      }
    }
    u.basinMirror.value=u.deckMirror.value=null;
    sky.visible=drops.visible=models.glazing.visible=u.stage.value===0;
    if(!u.stage.value && u.useMirror.value && u.wetness.value>.002) {
      if(camera.position.x<12)reflect(POOL.bottom,pool,u.basinVP.value);
      if(camera.position.y>0)reflect(0,deck,u.deckVP.value);
    }
    u.basinMirror.value=pool.texture;
    u.deckMirror.value=deck.texture;
    dust.visible=u.shafts.value && !u.stage.value;
    const flags=[u.useGI.value,u.useMirror.value,u.torchOn.value,u.shafts.value,u.wetness.value,u.divider.value>=0,u.stage.value,u.optics.value].join(',');
    const cut=frame===0||previousEye.distanceTo(camera.position)>.85||previousDir.dot(dir)<.93;
    const reset=cut||flags!==previousFlags;
    u.cut.value=cut;
    u.seconds.value=Math.max(0,Math.min(.102,t-lastTime));
    lastTime=t;
    u.fresh.value=reset;
    if(reset)frame=0;
    previousFlags=flags;
    previousEye.copy(camera.position);
    previousDir.copy(dir);
    setVP(stableVP,camera);
    u.stableInverse.value.copy(stableVP).invert();
    // Direction at infinity. Carry the angular radius of the sun into screen UV space.
    sunClip.set(sun.x,sun.y,sun.z,0).applyMatrix4(stableVP);
    if(sunClip.w>.05){
      const r=.00465*.5*camera.projectionMatrix.elements[5]/sunClip.w;
      u.sunDisk.value.set(.5+sunClip.x*.5/sunClip.w,.5+sunClip.y*.5/sunClip.w,r/camera.aspect,r);
    }else u.sunDisk.value.set(-1,-1,0,0);
    const sub=(frame%16)+1;
    if(quality>0) {
      camera.projectionMatrix.elements[8]=2*halton(sub,2)/main.width;
      camera.projectionMatrix.elements[9]=2*halton(sub,3)/main.height;
      u.jitter.value=halton(sub,5);
    }else u.jitter.value=0;
    view(camera,main,-200.);
    camera.projectionMatrix.elements[8]=camera.projectionMatrix.elements[9]=0;
    u.priorMeter.value=meterA.texture;
    renderer.setRenderTarget(meterB);
    renderer.render(meter,camera);
    u.meter.value=meterB.texture;
    [meterA,meterB]=[meterB,meterA];
    renderer.setRenderTarget(volume);
    renderer.render(atmosphere,camera);
    renderer.setRenderTarget(quality>0?grade:null);
    renderer.render(finish,camera);
    if(quality>0){
      renderer.setRenderTarget(resolved);
      u.history.value=history.texture;
      renderer.render(temporal,camera);
      u.resolved.value=resolved.texture;
      renderer.setRenderTarget(null);
      renderer.render(lens,camera);
      [history,resolved]=[resolved,history];
    }
    u.previousVP.value.copy(stableVP);
    frame++;
  }
  renderer.setRenderTarget(null);
  return {camera,renderer,resize,render,uniforms:u,rooms,splash,clearSplashes};
}
