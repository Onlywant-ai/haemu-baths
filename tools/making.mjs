// Usage: node tools/making.mjs Hall.html Walls.html Floors.html Sun.html Camera.html
// The first seven pictures use geometry alone. Remaining pictures use the
// actual archived executables and their own baked illumination.
import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Walker,validFooting} from '../src/engine/navigation.mjs';
import {buildWorld} from '../src/scene/world.mjs';
import {PerspectiveCamera,Vector3} from 'three';
const [hall,walls,floors,sun,camera]=process.argv.slice(2);
const out='study/img',portrait='.work/making/frames';
for(const dir of [out,portrait])mkdirSync(dir,{recursive:true});
const wide={width:2560,height:1440,p:[1.24,1.68,12.46],look:[-1.08,-.69,.4],fov:61};
const tall={width:1296,height:2304,p:[2.86,1.75,13.7],look:[.48,1.4,0],fov:94};
const number=i=>('0'+i).slice(-2);
const errors=[];
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,
  args:['--ignore-gpu-blocklist','--use-angle=d3d11','--enable-gpu']});
// Begin on the very same tripod mark as the sixteen stills. Then walk the
// last 1.5 seconds in 3D with the interactive controller and lens.
async function walk(page){
  mkdirSync('.work/making/motion',{recursive:true});
  const world=buildWorld(true);
  const player=new Walker(world.colliders),cam=new PerspectiveCamera();
  player.place(tall);
  const start=player.yaw,pitch=player.pitch;
  const poses=[];
  for(let n=0;n<180;n++){
    const t=n/120;
    const smooth=v=>v<=0?0:v>=1?1:v*v*v*(10+v*(-15+6*v));
    const glance=smooth((t-.28)/1.14);
    const advance=smooth(t/.44);
    player.turn(player.yaw-start-.48*glance,player.pitch-pitch+.116*smooth(t/1.24));
    player.update(1/120,advance,0,false,false,1);
    player.apply(cam,1);
    if(!validFooting(player.x,player.z,player.floor,world.colliders))throw Error('Portrait path blocked at '+t);
    if(n%2===0)poses.push({p:cam.position.toArray(),look:cam.getWorldDirection(new Vector3()).add(cam.position).toArray(),time:11.42+t,roll:cam.rotation.z});
  }
  for(let j=0;j<45;j++){
    const bytes=await page.evaluate(({poses,tall})=>{
      const {pose,engine}=window.study;
      for(const v of poses)pose(v.p,v.look,{time:v.time,roll:v.roll,fov:tall.fov});
      const frame=document.createElement('canvas');
      frame.width=1080;frame.height=1920;
      const ctx=frame.getContext('2d',{alpha:false});
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(engine.renderer.domElement,0,0,frame.width,frame.height);
      return frame.toDataURL('image/png').split(',')[1];
    },{poses:poses.slice(2*j,2*j+2),tall});
    writeFileSync('.work/making/motion/'+number(j)+'.png',Buffer.from(bytes,'base64'));
  }
}
async function render(sources,wire){
  const page=await browser.newPage({viewport:{width:1280,height:720},offline:true});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,350))});
  try{
    if(wire){
      await page.setContent('<!doctype html><html lang="ko"><title>해무 수영장</title></html>');
      const bundle=await build({entryPoints:['tools/making-scene.mjs'],write:false,bundle:true,format:'iife',minify:true});
      await page.addScriptTag({content:bundle.outputFiles[0].text});
    }else{
      const file=sources[0];
      if(!file||!existsSync(file))throw Error('Supply the archived HTML for each stage');
      await page.goto(pathToFileURL(resolve(file)).href+'?test=1');
      await page.waitForFunction(()=>window.study,null,{timeout:80000});
    }
    for(const [id,options] of sources.slice(1)){
      for(const portraitMode of [false,true]){
        const data=await page.evaluate(({v,id,options,portraitMode,wire})=>{
          const {width,height,p,look,fov}=v;
          let canvas;
          if(wire)canvas=window.drawing(id,v);
          else{
            const {pose,engine}=window.study;
            engine.resize(width,height,3,.8);
            for(let i=0;i<20;i++)pose(p,look,{time:11.42,fov,...options});
            canvas=engine.renderer.domElement;
          }
          if(canvas.getContext('webgl2').getError())throw Error('Drawing failed at '+id);
          const photo=document.createElement('canvas');
          photo.width=portraitMode?1080:1600;photo.height=portraitMode?1920:900;
          const ctx=photo.getContext('2d',{alpha:false});
          ctx.imageSmoothingQuality='high';ctx.drawImage(canvas,0,0,photo.width,photo.height);
          return photo.toDataURL(portraitMode?'image/png':'image/webp',.952).split(',')[1];
        },{v:portraitMode?tall:wide,id,options,portraitMode,wire});
        const name=portraitMode?portrait+'/'+number(id)+'.png':out+'/'+number(id)+'.webp';
        writeFileSync(name,Buffer.from(data,'base64'));
      }
      if(id===15)await walk(page);
      if(errors.length)throw Error(errors.join(' '));
      console.log('stage '+number(id)+' rendered');
    }
  }finally{await page.close()}
}
try{
  if(!process.env.LAST_FRAME_ONLY){
    await render([null,...Array.from({length:7},(_,i)=>[i,{}])],true);
    const dry={wetness:0,useMirror:false,shafts:false,optics:false};
    await render([hall,[7,{stage:1}],[8,{...dry,useGI:false}],[9,dry],[10,{shafts:false,optics:false}],[11,{}]],false);
    await render([walls,[12,{}]],false);
    await render([floors,[13,{}]],false);
  }
  if(sun&&(!process.env.LAST_FRAME_ONLY||!camera))await render([sun,[14,{}]],false);
  if(camera)await render([camera,[15,{}]],false);
}finally{await browser.close()}
