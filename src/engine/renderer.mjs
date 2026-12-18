import * as T from 'three';
import { LENS,overscan,sensorUV,exposureTiming,insideGate } from './lens.mjs';
import { SUN,SUN_COLOR,POOL,M } from '../scene/palette.mjs';
import { randomSource } from '../scene/mesh.mjs';
import { waterline,bedHeight,DRIPS } from '../scene/bedding.mjs';
import { contactAt } from '../scene/paving.mjs';
import { scatter } from '../scene/scree.mjs';
import { granularLayers } from './scree.mjs';
import { early,firstGarden,firstSun } from './first-light.mjs';
import classicLens from '../shaders/classic-lens.frag.glsl';
import { loadTextures,lightmap } from './textures.mjs';
import { solarCamera } from './solar.mjs';
import { SKY_COLOR } from '../scene/daylight.mjs';
import { withDaylight } from './daylight.mjs';
import { captures,captureRooms } from './probes.mjs';
import surfaceVert from '../shaders/surface.vert.glsl';
import surfaceTemplate from '../shaders/surface.frag.glsl';
import masonry from '../shaders/masonry.glsl';
import ceramic from '../shaders/ceramic.glsl';
import marks from '../shaders/marks.glsl';
import paving from '../shaders/paving.glsl';
import mirror from '../shaders/mirror.glsl';
import sheetSource from '../shaders/sheet.frag.glsl';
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
import sprayVert from '../shaders/spray.vert.glsl';
import sprayFrag from '../shaders/spray.frag.glsl';
const sheetFrag=sheetSource.replace('/* MIRROR */',()=>mirror);
const late={
  surface:withDaylight(surfaceTemplate),sky:skyFrag,dust:withDaylight(dustVert),
  air:withDaylight(atmosphereFrag),exposure:withDaylight(meterFrag),finish:finishFrag,resolve:resolveFrag,
  sun:SUN,colour:SUN_COLOR,steps:[24,40,56,88]
};
const surfaceSource=source=>source
  .replace('/* MIRROR */',()=>mirror)
  .replace('/* PAVING */',()=>paving)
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
const glimmer={transparent:true,depthWrite:false,blending:T.CustomBlending,
  blendSrc:T.SrcAlphaFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor};
function airborne(u,vertex){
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
  const dust=new T.Points(geometry,shader(vertex,dustFrag,u,glimmer));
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
    u.emitters.value.push(new T.Vector4(x,z,period,phase));
    u.emitterGround.value.push(bedHeight(x,z,ground<-.5?3:18));
    for(let j=0;j<2;j++){
      positions.push(x,y,z);
      timing.push(period,phase,ground,j);
    }
  }
  for(const source of DRIPS)emitter(...source);
  const r=randomSource(103481);
  for(let j=0;j<12;j++){
    emitter(17.309+r(-.09,.09),2.268,-8.527+r(-.085,.085),0,r(.872,1.652),r(.04,1.8));
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('timing',new T.Float32BufferAttribute(timing,4));
  const mesh=new T.LineSegments(geometry,shader(dropsVert,dropsFrag,u,glimmer));
  mesh.frustumCulled=false;
  // The same sources drive the line streak, the impact, and the capillary wave.
  const sites=[];
  for(let i=0;i<21;i++)for(let k=0;k<(i>=15?23:i>=3?4:11);k++)
    sites.push(i,r(),r(0,Math.PI*2));
  const sprayGeo=new T.BufferGeometry();
  sprayGeo.setAttribute('position',new T.Float32BufferAttribute(sites,3));
  const spray=new T.Points(sprayGeo,shader(sprayVert,sprayFrag,u,glimmer));
  spray.frustumCulled=false;
  mesh.add(spray);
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

export async function createEngine(canvas,world,initialFirst=false) {
  const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:true});
  if(!renderer.extensions.has('EXT_color_buffer_float'))throw Error('이 기기에서는 WebGL 2 HDR 렌더링을 지원하지 않습니다.');
  renderer.debug.onShaderError=(gl,program,vert,frag)=>{
    console.error(gl.getProgramInfoLog(program),gl.getShaderInfoLog(vert),gl.getShaderInfoLog(frag));
    throw Error('그래픽 드라이버에서 셰이더를 준비하지 못했습니다. 하드웨어 가속이 켜진 최신 Chrome 또는 Edge에서 열어 주세요.');
  };
  const coarse=matchMedia('(pointer:coarse)').matches;
  const fragments=scatter(world,coarse?1024:2048,coarse);
  world.scatterStats={tally:fragments.tally,count:fragments.count,cells:fragments.bins.size};
  const {irradiance,...textures}=await loadTextures(world,fragments.mask,initialFirst);
  fragments.mask=null;
  const geometryCache=new Map();
  const stepsInWater=Array.from({length:6},()=>new T.Vector4(0,0,0,-100));
  const camera=new T.PerspectiveCamera(64,1,.055,160);
  camera.rotation.order='YXZ';
  const mirrorCam=camera.clone();
  const gl=renderer.getContext();
  const limit=Math.min(renderer.capabilities.maxTextureSize,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
    ...gl.getParameter(gl.MAX_VIEWPORT_DIMS));
  const torchCam=new T.PerspectiveCamera(76,1,.048,19);
  const torchShadow=new T.WebGLRenderTarget(1024,1024,{format:T.RedFormat});
  torchShadow.depthTexture=depthTexture(1024,1024);
  const main=hdrTarget(1,1,true,false);
  main.texture.minFilter=main.texture.magFilter=T.LinearFilter;
  const combined=hdrTarget(1,1,false,true);
  main.depthTexture=depthTexture(1,1);
  const pool=hdrTarget(1,1),deck=hdrTarget(1,1);
  const volume=hdrTarget(1,1,false,false);
  const grade=hdrTarget(1,1,false,false);
  let history=hdrTarget(1,1,false,false),resolved=hdrTarget(1,1,false,false);
  let meterA=hdrTarget(1,1,false,false),meterB=hdrTarget(1,1,false,false),lastTime=0;
  for(const rt of [grade,history,resolved])rt.texture.minFilter=rt.texture.magFilter=T.LinearFilter;
  // Compile the alternate lighting only when requested. The two versions use
  // one WebGL context, the same indoor buffers and a single set of HDR targets.
  // Cast shadows and capture the room probes once for each sun and tree canopy.
  function lighting(first,map){
    const profile=first?early:late;
    const sun=vec(...profile.sun).normalize(),scene=new T.Scene();
    const solar=first?firstSun(sun,limit,coarse):solarCamera(sun,world,limit,coarse);
    const {camera:light,w,h}=solar;
    const shadows=new T.WebGLRenderTarget(w,h,{format:T.RedFormat,generateMipmaps:false});
    shadows.depthTexture=depthTexture(w,h);
    const values={
      ...textures,irradiance:map,eye:vec(),sun,sunlight:vec(...profile.colour),skylight:vec(...SKY_COLOR),lightVP:setVP(matrix(),light),invVP:matrix(),clipPlane:-200.,
      shadowPixel:1/w,sunDisk:first?new T.Vector4(-1,-1,0,0):new T.Vector2(-1,-1),classicShutter:1,optics:true,wallRelief:false,
      distortion:vec(overscan,LENS.radial,LENS.quartic),turnVP:matrix(),
      sensorTime:new T.Vector4(0,0,LENS.maxReadout,LENS.maxTravel),
      rasterVP:matrix(),dryImage:main.texture,levelY:waterline(1),fineWater:true,emitters:[],emitterGround:[],
      basinVP:matrix(),deckVP:matrix(),basinMirror:null,deckMirror:null,shadowMap:shadows.depthTexture,
      solarRight:solar.axisX,solarUp:solar.axisY,solarScale:solar.footprint,pane:solar.pane,
      shadowQuality:coarse?0:1,wetness:1,useGI:true,useMirror:true,torchOn:false,
      torchPos:vec(),torchDir:vec(),torchBounce:vec(),time:0,
      torchMap:torchShadow.depthTexture,torchVP:matrix(),bounceTint:vec(),
      stepsInWater,
      depthFactors:new T.Vector2(camera.near*camera.far/(camera.far-camera.near),camera.far/(camera.far-camera.near)),
      resolution:new T.Vector2(),image:combined.texture,zBuffer:main.depthTexture,fog:volume.texture,
      exposure:.89,bloom:.58,fade:1,steps:48,shafts:true,occlusion:true,jitter:.5,
      cut:true,seconds:0,priorMeter:null,meter:null,divider:-1,passWidth:1,stage:0,
      grade:grade.texture,history:null,resolved:null,steadyFrames:0,previousVP:matrix(),stableInverse:matrix(),fresh:true,probesReady:false
    };
    for(const [name,point] of Object.entries(captures)){
      values[name]=null;
      values[name+'Pos']=vec(...point);
    }
    const u=Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value}]));
    const surfaceFrag=surfaceSource(profile.surface);
    const opaque=shader(surfaceVert,surfaceFrag,u);
    const transparent=shader(surfaceVert,surfaceFrag,u,{transparent:true,depthWrite:false,
      blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
      blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor
    });
    const models={};
    for(const [name,batch] of Object.entries(world.batches)){
      if(!batch.position.length)continue;
      const key=first&&name==='garden'?'firstGarden':name;
      if(!geometryCache.has(key))geometryCache.set(key,geometry(key==='firstGarden'?firstGarden(world):batch));
      const m=new T.Mesh(geometryCache.get(key),name==='glazing'?transparent:opaque);
      m.name=name;
      scene.add(m);
      models[name]=m;
    }
    const gravel=granularLayers(fragments,u,first);
    // Static sun, so only one rasterization is needed for the whole walkthrough.
    if(models.glazing)models.glazing.visible=false;
    if(models.vista)models.vista.visible=false;
    const depthMaterial=shader(shadowVert,shadowFrag,{});
    scene.overrideMaterial=depthMaterial;
    renderer.setRenderTarget(shadows);
    renderer.render(scene,light);
    scene.overrideMaterial=null;
    gravel.cast(renderer,light);
    if(models.glazing)models.glazing.visible=true;
    if(models.vista)models.vista.visible=true;
    const sky=screen(profile.sky,u);
    sky.renderOrder=-150;
    scene.add(sky);
    const rooms=captureRooms(renderer,scene,u,matchMedia('(pointer:coarse)').matches?96:256);
    const puddles=screen(sheetFrag,u);
    const atmosphere=screen(profile.air,u);
    const meter=screen(profile.exposure,u);
    const finish=screen(profile.finish,u);
    const temporal=screen(profile.resolve,u);
    const lens=screen(lensFrag,u),original=screen(classicLens,u);
    const dust=airborne(u,profile.dust);
    const drops=leaks(u);
    scene.add(dust,drops,gravel.group);
    return {scene,sun,models,u,depthMaterial,gravel,sky,rooms,puddles,atmosphere,meter,finish,temporal,lens,original,dust,drops};
  }
  const cache=new Map();
  let first=initialFirst,classic=true;
  const initial=lighting(first,irradiance);
  cache.set(first,initial);
  let {scene,sun,models,u,depthMaterial,gravel,sky,rooms,puddles,atmosphere,meter,finish,temporal,lens,original,dust,drops}=initial;
  let quality=2;
  let frame=0,previousFlags='';
  function configure(){
    frame=0;
    u.steps.value=(first?early:late).steps[quality];
    u.shadowQuality.value=quality;
    u.wallRelief.value=u.fineWater.value=quality>=2;
    u.resolution.value.set(main.width,main.height);
  }
  async function setLight(next){
    if(next===first)return;
    if(!cache.has(next))cache.set(next,lighting(next,await lightmap(world,next)));
    ({scene,sun,models,u,depthMaterial,gravel,sky,rooms,puddles,atmosphere,meter,finish,temporal,lens,original,dust,drops}=cache.get(next));
    first=next;
    configure();
    lastTorch=-1;
    renderer.setRenderTarget(null);
  }
  function resize(width,height,level=quality,density=window.devicePixelRatio){
    quality=level;
    const scale=Math.min(density*[.72,1,1,1.25][level],Math.sqrt([1050000,2100000,4050000,8900000][level]/(width*height)));
    const W=Math.max(2,Math.round(width*scale)),H=Math.max(2,Math.round(height*scale));
    renderer.setSize(W,H,false);main.setSize(W,H);
    combined.setSize(W,H);
    const f=[.38,.57,.814,1.062][level];
    pool.setSize(Math.ceil(f*W),Math.ceil(f*H));
    deck.setSize(Math.ceil(.918*f*W),Math.ceil(.918*f*H));
    volume.setSize(Math.ceil(W/(level<2?3:2)),Math.ceil(H/(level<2?3:2)));
    grade.setSize(W,H);
    for(const rt of [history,resolved])rt.setSize(level===0?1:W,level===0?1:H);
    configure();
    camera.aspect=width/height;
    camera.updateProjectionMatrix();
  }
  function view(cam,rt,height){
    gravel.select(cam.position,quality,height< -10?-1:height< -1.?1:0);
    cam.updateMatrixWorld();
    u.eye.value.copy(cam.position);
    u.clipPlane.value=height;
    u.passWidth.value=rt.width;
    setVP(u.rasterVP.value,cam);
    u.invVP.value.copy(u.rasterVP.value).invert();
    renderer.setRenderTarget(rt);
    renderer.render(scene,cam);
  }
  const dir=vec(),target=vec(),raycaster=new T.Raycaster();
  const torchModels=[models.building,models.detail];
  // The beam's diffuse bounce is broad. Solve its centre against the actual
  // bedding height without testing half a million individual bevel faces.
  function torchHit(){
    const origin=camera.position;
    raycaster.set(origin,dir);
    raycaster.far=12;
    const hit=raycaster.intersectObjects(torchModels,false)[0];
    let distance=hit?hit.distance:12;
    const tint=u.bounceTint.value.set(0,0,0);
    if(hit){
      const attr=hit.object.geometry.getAttribute('style'),i=hit.face.a;
      tint.set(attr.getX(i),attr.getY(i),attr.getZ(i));
    }
    if(dir.y<-.001)for(const q of world.floors){
      let t=(q.a[1]-origin.y)/dir.y;
      if(t<0||t>=distance+.1)continue;
      const x=origin.x+t*dir.x,z=origin.z+t*dir.z;
      if(x<q.a[0]||x>q.b[0]||z<q.d[2]||z>q.a[2])continue;
      t=(contactAt(q,x,z).y-origin.y)/dir.y;
      if(t<=0||t>=distance)continue;
      distance=t;
      tint.fromArray(q.zone===3?M.basin:q.zone===18?M.showerFloor:M.deck);
    }
    u.torchBounce.value.copy(origin).addScaledVector(dir,Math.max(.02,distance-.24));
    tint.y*=.91;tint.z*=.71;
    tint.multiplyScalar(1.7/(1+.063*distance*distance));
  }
  // Cull the two reflectors by projected floor bounds. A doorway in another
  // room may still give a clear view of the basin.
  const frustum=new T.Frustum(),boundsVP=matrix();
  const receivers=world.floors.filter(q=>q.zone!==31).map(q=>({
    pool:q.zone===3,box:new T.Box3(vec(...q.d),vec(...q.b)).expandByScalar(.07)
  }));
  const visible=pool=>receivers.some(r=>r.pool===pool&&frustum.intersectsBox(r.box));
  function reflect(height,rt,projection) {
    mirrorCam.copy(camera);
    mirrorCam.position.y=height*2-camera.position.y;
    target.copy(dir);target.y=-target.y;
    target.add(mirrorCam.position);
    // Preserve the roll of the handheld camera and allow perturbed rays
    // to reach a little beyond the four screen edges.
    mirrorCam.up.set(0,1,0).applyQuaternion(camera.quaternion);
    mirrorCam.up.y*=-1;
    mirrorCam.lookAt(target);
    mirrorCam.projectionMatrix.elements[0]*=.928;
    mirrorCam.projectionMatrix.elements[5]*=.928;
    if(quality>0){
      mirrorCam.projectionMatrix.elements[8]=2.*halton(1+frame%16,3)/rt.width;
      mirrorCam.projectionMatrix.elements[9]=2.*halton(1+frame%16,2)/rt.height;
    }
    mirrorCam.projectionMatrixInverse.copy(mirrorCam.projectionMatrix).invert();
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
  // Read the actual visible water tag just once per user gesture. A ray to
  // the nominal pool plane alone could hit water through a wall or a chair.
  const touch=new Uint16Array(4),ray=vec(),hitPoint=vec();
  function disturb(x=.5,y=.5){
    if(!frame||u.stage.value||u.wetness.value<.002)return false;
    const masked=u.optics.value&&u.divider.value<0;
    if(!classic&&masked&&!insideGate(x,y,main.width,main.height))return false;
    const a=2*x-1,b=1-2*y,warp=quality&&masked?.488+.006*(a*a+b*b):.5;
    const [s,t]=classic?[.5+a*warp,.5+b*warp]:
      sensorUV(x,y,main.width,main.height,masked,u.turnVP.value,u.sensorTime.value.x);
    const i=Math.floor(s*main.width),j=Math.floor(t*main.height);
    if(i<0||j<0||i>=main.width||j>=main.height)return false;
    renderer.readRenderTargetPixels(main,i,j,1,1,touch);
    if(!(T.DataUtils.fromHalfFloat(touch[3])< -1.18))return false;
    ray.set(2*(i+.5)/main.width-1,2*(j+.5)/main.height-1,0);
    ray.applyMatrix4(u.invVP.value).sub(u.eye.value).normalize();
    if(ray.y>=-.001)return false;
    for(const level of [0,POOL.bottom]){
      const t=(level+u.levelY.value-u.eye.value.y)/ray.y;
      if(t<=0||t>32)continue;
      hitPoint.copy(u.eye.value).addScaledVector(ray,t);
      if(!world.floors.some(q=>q.a[1]===level && hitPoint.x>=q.a[0] && hitPoint.x<=q.b[0] &&
          hitPoint.z<=q.a[2] && hitPoint.z>=q.d[2]))continue;
      splash(hitPoint.x,level,hitPoint.z,u.time.value);
      return true;
    }
    return false;
  }
  const previousEye=vec(),previousDir=vec(),stableVP=matrix(),sunClip=new T.Vector4();
  const previousRotation=new T.Quaternion(),translate=matrix();
  let previousFov=0;
  function render(t,settings={}) {
    u.time.value=t;
    u.divider.value=settings.divider??-1;
    u.stage.value=settings.stage??0;
    for(const k of ['useGI','useMirror','wetness','torchOn','exposure','bloom','fade','shafts','occlusion','optics']){
      if(k in settings)u[k].value=settings[k];
    }
    classic=settings.classic??true;
    const zoom=!classic&&u.optics.value&&u.divider.value<0?overscan:1;
    if(zoom!==camera.zoom){
      camera.zoom=zoom;
      camera.updateProjectionMatrix();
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
      gravel.group.visible=drops.visible=sky.visible=models.glazing.visible=models.vista.visible=false;
      scene.overrideMaterial=depthMaterial;
      renderer.setRenderTarget(torchShadow);
      renderer.render(scene,torchCam);
      scene.overrideMaterial=null;
      gravel.group.visible=drops.visible=sky.visible=models.glazing.visible=models.vista.visible=true;
      if(t-lastTorch>.08 || t<lastTorch) {
        lastTorch=t;
        torchHit();
      }
    }
    const levelY=waterline(u.wetness.value);
    u.levelY.value=levelY;
    u.basinMirror.value=u.deckMirror.value=null;
    sky.visible=drops.visible=models.glazing.visible=u.stage.value===0;
    if(!u.stage.value && u.useMirror.value && u.wetness.value>.002) {
      frustum.setFromProjectionMatrix(setVP(boundsVP,camera));
      if(camera.position.y>POOL.bottom+levelY && visible(true))reflect(POOL.bottom+levelY,pool,u.basinVP.value);
      if(camera.position.y>levelY && visible(false))reflect(levelY,deck,u.deckVP.value);
    }
    u.basinMirror.value=pool.texture;
    u.deckMirror.value=deck.texture;
    dust.visible=u.shafts.value && !u.stage.value;
    const flags=[classic,u.useGI.value,u.useMirror.value,u.torchOn.value,u.shafts.value,u.wetness.value,u.divider.value>=0,u.stage.value,u.optics.value,u.exposure.value,u.bloom.value].join(',');
    const cut=!!settings.cut||frame===0||t<lastTime||t-lastTime>.125||
      previousEye.distanceTo(camera.position)>.85||previousDir.dot(dir)<.93||Math.abs(camera.fov-previousFov)>5;
    const reset=cut||flags!==previousFlags;
    u.cut.value=cut;
    u.seconds.value=Math.max(0,Math.min(.125,t-lastTime));
    const motion=u.divider.value<0&&!u.stage.value?(settings.motionBlur??1):0;
    u.classicShutter.value=motion;
    const [readout,shutter]=exposureTiming(u.seconds.value,reset,classic?0:motion);
    u.sensorTime.value.x=readout;
    u.sensorTime.value.y=shutter;
    lastTime=t;
    u.fresh.value=reset;
    // A static camera can integrate a longer sequence of soft shadow samples.
    // Leave the moving camera and animated puddles on their shorter history.
    const still=!reset&&u.divider.value<0&&previousEye.distanceToSquared(camera.position)<1e-10&&
      1-Math.abs(previousRotation.dot(camera.quaternion))<1e-13&&previousFov===camera.fov;
    if(still){u.sensorTime.value.x=0;u.sensorTime.value.y=0;}
    u.steadyFrames.value=still?Math.min(28,u.steadyFrames.value+1):0;
    if(reset)frame=0;
    previousFlags=flags;
    setVP(stableVP,camera);
    u.stableInverse.value.copy(stableVP).invert();
    // The shutter scan follows angular motion only. Remove translation here so
    // a railing cannot break in two at a jump in the depth buffer.
    if(u.sensorTime.value.x){
      translate.makeTranslation(previousEye.x-camera.position.x,previousEye.y-camera.position.y,previousEye.z-camera.position.z);
      u.turnVP.value.copy(u.previousVP.value).multiply(translate).multiply(u.stableInverse.value);
    }
    previousEye.copy(camera.position);
    previousDir.copy(dir);
    previousRotation.copy(camera.quaternion);
    previousFov=camera.fov;
    // Keep the lens flare anchored to the stable direction at infinity.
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
    if(!u.stage.value){
      renderer.setRenderTarget(combined);
      renderer.render(puddles,camera);
      u.image.value=combined.texture;
    }else u.image.value=main.texture;
    u.priorMeter.value=meterA.texture;
    renderer.setRenderTarget(meterB);
    renderer.render(meter,camera);
    u.meter.value=meterB.texture;
    [meterA,meterB]=[meterB,meterA];
    renderer.setRenderTarget(volume);
    renderer.render(atmosphere,camera);
    // The original lightweight path finishes directly on the display.
    const direct=classic&&quality===0;
    renderer.setRenderTarget(direct?null:grade);
    renderer.render(finish,camera);
    if(quality>0){
      renderer.setRenderTarget(resolved);
      u.history.value=history.texture;
      renderer.render(temporal,camera);
      u.resolved.value=resolved.texture;
      [history,resolved]=[resolved,history];
    }else u.resolved.value=grade.texture;
    if(!direct){
      renderer.setRenderTarget(null);
      renderer.render(classic?original:lens,camera);
    }
    u.previousVP.value.copy(stableVP);
    frame++;
  }
  renderer.setRenderTarget(null);
  return {camera,renderer,resize,render,setLight,splash,clearSplashes,disturb,
    get firstLight(){return first;},get uniforms(){return u;},get rooms(){return rooms;}};
}
