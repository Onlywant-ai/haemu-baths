import * as T from 'three';
import media from 'virtual:media';
import { PANE_RES,paneSheet } from '../scene/daylight.mjs';
import { randomSource } from '../scene/mesh.mjs';
import { createArtwork } from '../scene/art.mjs';
import { wallPaint } from '../scene/wall-marks.mjs';

const online=media.light.startsWith('./assets/');
const total=media.images.length+media.walls.flat().length+media.floors.flat().length+2;
let completed=0;
function advance(){
  if(!online)return;
  const status=document.getElementById('status');
  completed++;
  if(status)status.textContent=completed===total?'그림자와 반사를 준비하는 중':
    '빛과 재질을 불러오는 중 · '+completed+' / '+total;
}
async function download(src){
  const res=await fetch(src);
  if(!res.ok)throw Error('재질과 조명을 불러올 수 없습니다. 연결을 확인한 뒤 새로고침하세요.');
  const blob=await res.blob();
  advance();
  return blob;
}
async function decode(img){
  await img.decode();
  advance();
}

// Store albedo + roughness and normal XY + height + ambient occlusion as two
// array layers per scan. All data channels remain linear, without sRGB decoding.
async function packedScans(images,contact=null){
  const size=matchMedia('(pointer:coarse)').matches?1024:2048;
  const stride=size*size*4,blocks=images.length;
  const layers=2*blocks+(contact?1:0);
  const out=new Uint8Array(stride*layers);
  if(contact)out.set(contact,stride*blocks*2);
  const c=document.createElement('canvas');
  c.width=c.height=size;
  const ctx=c.getContext('2d',{alpha:false,willReadFrequently:true});
  ctx.setTransform(1,0,0,-1,0,size);
  // Overlap network requests. Only one decoded 2K bitmap per set is live.
  const imagesByURL=online?new Map(await Promise.all(images.flat().map(async src=>[src,await download(src)]))):null;
  const read=async src=>{
    const bitmap=await createImageBitmap(online?imagesByURL.get(src):await download(src),{colorSpaceConversion:'none'});
    ctx.drawImage(bitmap,0,0,size,size);
    bitmap.close();
    imagesByURL?.delete(src);
    return ctx.getImageData(0,0,size,size).data;
  };
  for(let k=0;k<blocks;k++){
    const [rgb,normal,har]=images[k];
    const start=k*stride,geom=start+blocks*stride;
    out.set(await read(rgb),start);
    out.set(await read(normal),geom);
    const aux=await read(har);
    for(let i=0;i<stride;i+=4){
      out[start+i+3]=aux[i+2];
      out[geom+i+2]=aux[i];
      out[geom+i+3]=aux[i+1];
    }
  }
  const maps=new T.DataArrayTexture(out,size,size,layers);
  maps.wrapS=maps.wrapT=T.RepeatWrapping;
  maps.generateMipmaps=true;
  maps.minFilter=T.LinearMipmapLinearFilter;
  maps.magFilter=T.LinearFilter;
  maps.anisotropy=8;
  maps.needsUpdate=true;
  return maps;
}

async function surfaces(world){
  const size=PANE_RES;
  const data=new Uint8Array(size*size*4*(media.images.length+1));
  data.set(paneSheet(world),size*size*4*media.images.length);
  const c=document.createElement('canvas');
  c.width=c.height=size;
  const ctx=c.getContext('2d',{willReadFrequently:true});
  ctx.setTransform(1,0,0,-1,0,size);
  await Promise.all(media.images.map(async (src,i)=>{
    const img=new Image();
    img.src=src;
    await decode(img);
    ctx.drawImage(img,0,0,size,size);
    data.set(ctx.getImageData(0,0,size,size).data,i*size*size*4);
  }));
  const tex=new T.DataArrayTexture(data,size,size,media.images.length+1);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.generateMipmaps=true;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.magFilter=T.LinearFilter;
  tex.anisotropy=4;
  tex.needsUpdate=true;
  return tex;
}
function noise(){
  const size=512;
  const data=new Uint8Array(size*size*4);
  const r=randomSource(4732);
  const smooth=x=>x*x*(3-2*x);
  for(let i=0;i<4;i++){
    const n=[6,15,45,170][i];
    const coarse=Array.from({length:n*n},()=>r(0,255));
    const at=(u,v)=>coarse[(v%n)*n+(u%n)];
    for(let y=0;y<size;y++){
      for(let x=0;x<size;x++){
        const a=x*n/size,b=y*n/size,u=Math.floor(a),v=Math.floor(b),dx=smooth(a-u),dy=smooth(b-v);
        data[(y*size+x)*4+i]=
          (at(u,v)*(1-dx)+at(u+1,v)*dx)*(1-dy)+(at(u,v+1)*(1-dx)+at(u+1,v+1)*dx)*dy;
      }
    }
  }
  const tex=new T.DataTexture(data,size,size);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.generateMipmaps=true;tex.magFilter=T.LinearFilter;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true;
  return tex;
}
export async function lightmap(world,first=false) {
  const {width,height,samples,layers=1}=first?media.firstBake:media.bake;
  const source=first?media.firstLight:media.light;
  if(world.height!==height||world.samples!==samples)throw Error('장면이 변경되어 조명을 다시 계산해야 합니다. npm run bake');
  let packed;
  if(online)packed=new Uint8Array(await (await download(source)).arrayBuffer());
  else{
    const raw=atob(source);
    packed=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)packed[i]=raw.charCodeAt(i);
  }
  const gzip=packed[0]===31&&packed[1]===139;
  const bytes=gzip?new Uint8Array(await new Response(new Blob([packed]).stream().pipeThrough(
    new DecompressionStream('gzip'))).arrayBuffer()):packed;
  if(layers!==(first?1:2)||bytes.length!==width*height*4*layers) throw Error('조명 데이터의 길이가 맞지 않습니다.');
  const tex=first?new T.DataTexture(bytes,width,height):new T.DataArrayTexture(bytes,width,height,layers);
  tex.magFilter=tex.minFilter=T.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}
export async function loadTextures(world,contact,first=false) {
  const mural=new Image();
  mural.src=media.mural;
  const [scans,irradiance,wallMap,floorMap]=await Promise.all([
    surfaces(world),lightmap(world,first),packedScans(media.walls),packedScans(media.floors,contact),decode(mural)
  ]);
  const artMap=new T.CanvasTexture(createArtwork(mural));
  artMap.anisotropy=8;
  const {pixels,w,h,layers}=wallPaint();
  const wallMarks=new T.DataArrayTexture(pixels,w,h,layers);
  wallMarks.generateMipmaps=true;
  wallMarks.minFilter=T.LinearMipmapLinearFilter;
  wallMarks.magFilter=T.LinearFilter;
  wallMarks.anisotropy=4;
  wallMarks.needsUpdate=true;
  return {scans,irradiance,wallMap,floorMap,wallMarks,noiseTex:noise(),artMap,
    atlasSize:new T.Vector2(media.bake.width,media.bake.height)};
}
