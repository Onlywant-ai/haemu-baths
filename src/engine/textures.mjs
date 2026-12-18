import * as T from 'three';
import media from 'virtual:media';
import { randomSource } from '../scene/mesh.mjs';
import { createArtwork } from '../scene/art.mjs';

async function surfaces(){
  const size=1024;
  const data=new Uint8Array(size*size*4*media.images.length);
  const c=document.createElement('canvas');
  c.width=c.height=size;
  const ctx=c.getContext('2d',{willReadFrequently:true});
  ctx.setTransform(1,0,0,-1,0,size);
  await Promise.all(media.images.map(async (src,i)=>{
    const img=new Image();
    img.src=src;
    await img.decode();
    ctx.drawImage(img,0,0,size,size);
    data.set(ctx.getImageData(0,0,size,size).data,i*size*size*4);
  }));
  const tex=new T.DataArrayTexture(data,size,size,media.images.length);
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
async function lightmap(world) {
  const {width,height,samples}=media.bake;
  if(world.height!==height||world.samples!==samples)throw Error('장면이 변경되어 조명을 다시 계산해야 합니다. npm run bake');
  const raw=atob(media.light);
  const packed=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)packed[i]=raw.charCodeAt(i);
  const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'));
  const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
  if(bytes.length!==width*height*4) throw Error('조명 데이터의 길이가 맞지 않습니다.');
  const tex=new T.DataTexture(bytes,width,height);
  tex.magFilter=tex.minFilter=T.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}
export async function loadTextures(world) {
  const [scans,irradiance]=await Promise.all([surfaces(),lightmap(world)]);
  const artMap=new T.CanvasTexture(createArtwork());
  artMap.anisotropy=8;
  return {scans,irradiance,noiseTex:noise(),artMap,
    atlasSize:new T.Vector2(media.bake.width,media.bake.height)};
}
