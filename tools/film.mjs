// npm run film. The camera, shaders, motion and audio are all from the HTML build.
// The clock is advanced explicitly, so recording does not depend on real-time frame rate.
import { chromium } from 'playwright-core';
import { mkdirSync,writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import {STOPS,ClassicWalker,Walker,ARCHIVE_RUN_RATE} from '../src/engine/navigation.mjs';
import { duration,SHOTS,classicTourAt,CLASSIC_STEPS } from '../src/engine/tour.mjs';
import { soundtrack } from './ambience.mjs';
import { wallCuts,wallDuration,wallPose } from './wall-film.mjs';
import { floorCuts,floorDuration,floorPose } from './floor-film.mjs';
import { sunCuts,sunDuration,sunPose } from './sun-film.mjs';

import {buildWorld} from '../src/scene/world.mjs';
import {recordTake,takeAt,takeDuration} from '../src/engine/walk-take.mjs';

const run=process.argv[2]||'film';
const camera=run==='camera'||run==='run',fps=camera?60:30;
const prior=process.env.HAEMU_PRIOR;
const modern=run==='run'||process.argv.includes('--body')||process.env.HAEMU_CAMERA==='body',first=process.env.HAEMU_LIGHT==='first';
const originalRun=process.argv.includes('--original-run')||process.env.HAEMU_RUN==='original';
const tempo=camera&&!modern&&(process.argv.includes('--tempo')||process.env.HAEMU_RUN==='tempo');
const controller=camera&&prior?(await import(pathToFileURL(resolve(prior,'src/engine/navigation.mjs')))).Walker:modern?Walker:ClassicWalker;
const take=camera?recordTake(buildWorld(true).colliders,controller,originalRun?0:1,tempo?ARCHIVE_RUN_RATE:undefined):null;
// Keep archived camera renders and their stills separate from the selected films.
const preview=process.env.HAEMU_PREVIEW_DIR||((modern||tempo)?'.work/film-archive':'preview');
const url=pathToFileURL(resolve(process.env.HAEMU_FILE||'index.html')).href+'?test=1'+(modern?'&capture=body':'')+(first?'&light=first':'');
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,
  args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=d3d11','--disable-background-timer-throttling']});
const errors=[];
const sample=run==='sample',walls=run==='walls',floors=run==='floors',sun=run==='sun';
const detail=walls||floors||sun||camera,detailPose=camera?t=>takeAt(take,t):sun?sunPose:floors?floorPose:wallPose;
const poster=run==='poster';
const w=poster?3840:sample?1280:2560,h=poster?2160:sample?720:1440;
const seconds=camera?takeDuration:sample?3:sun?sunDuration:floors?floorDuration:walls?wallDuration:duration;
const audio=camera?'.work/take-room.pcm':sun?'.work/sun-room.pcm':floors?'.work/floor-room.pcm':walls?'.work/wall-room.pcm':'.work/room.pcm';
const temporalSamples=camera?1:sample?2:sun?4:3;
mkdirSync(preview,{recursive:true});
mkdirSync('.work',{recursive:true});
try{
  const page=await browser.newPage({viewport:{width:w,height:h}});
  page.on('pageerror',e=>{errors.push(e.message);});
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,512));});
  await page.goto(url);
  await page.waitForFunction(()=>window.study,null,{timeout:60000});
  await page.evaluate(([W,H])=>window.study.engine.resize(W,H,3,.8),[w,h]);
  if(poster||run==='stills'||run==='film'){
    // The web cover and the 4K print share the camera of the fifth stop.
    const image=await page.evaluate(({s,poster,w,h})=>{
      const {pose,engine}=window.study;
      for(let i=0;i<32;i++)pose(s.p,s.look,{time:11.42,fov:s.fov??64});
      const c=engine.renderer.domElement;
      if(c.width!==w||c.height!==h||c.getContext('webgl2').getError())throw Error('Cover render failed');
      return c.toDataURL(poster?'image/png':'image/jpeg',.969).split(',')[1];
    },{s:STOPS[4],poster,w,h});
    writeFileSync(preview+(poster?'/Haemu-4K.png':'/afternoon.jpg'),Buffer.from(image,'base64'));
  }
  if(detail)await soundtrack(page,{seconds,pose:detailPose,steps:take?.steps??[],output:audio});
  if(run==='audio'||run==='film'||sample)await soundtrack(page,modern?{}:{pose:classicTourAt,steps:CLASSIC_STEPS});
  if(run==='stills'||run==='film'){
    // Uncropped, no UI. Settle the subpixel sequence for the stills.
    const poses=[['entrance',.62],['gallery',6.787],['washroom',13.84],['sunlight',17.28],['deck',22.687],['reflections',30.617]];
    for(const [name,t] of poses) {
      const data=await page.evaluate(time=>{
        const {tour}=window.study;
        for(let k=0;k<21;k++)tour(time);
        return document.getElementById('view').toDataURL('image/jpeg',.961).split(',')[1];
      },t);
      writeFileSync(preview+'/'+name+'.jpg',Buffer.from(data,'base64'));
    }
  }
  if(detail||sample||run==='film'){
    const output=sample?'.work/sample.mp4':preview+'/'+(camera?(modern?(originalRun?'bodycam-18s.mp4':'run-18s.mp4'):(tempo?'tempo-18s.mp4':'classic-18s.mp4')):sun?'sun-20s.mp4':floors?'floors-18s.mp4':walls?'walls-12s.mp4':modern?'body-32s.mp4':'haemu-32s.mp4');
    const encoder=spawn('ffmpeg',[
      '-loglevel','error','-y','-framerate',String(fps),'-f','image2pipe','-vcodec','mjpeg','-i','pipe:0',
      '-f','s16le','-ar','48000','-ac','2','-i',audio,
      '-vf','scale='+(sample?'1280:720':'1920:1080')+':flags=lanczos:in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p',
      '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart',
      '-c:v','libx264','-crf',sample?'18':'16','-preset',sample?'fast':'medium',
      '-threads','6','-af','volume=9dB','-c:a','aac','-b:a','224k','-t',String(seconds),
      '-metadata',camera?'title=해무 수영장 · 계단에서 서쪽 창까지':sun?'title=해무 수영장 · 창을 통과한 오후의 빛':floors?'title=해무 수영장 · 물에 비친 창':walls?'title=해무 수영장 · 벽의 질감':'title=해무 수영장 · HAEMU','-metadata','comment=Rendered from the interactive WebGL project',output
    ],{stdio:['pipe','ignore','inherit']});
    const finished=once(encoder,'exit');
    const start=performance.now();
    const cuts=new Set((camera?[0]:sun?sunCuts:floors?floorCuts:walls?wallCuts:SHOTS.map(s=>s.start)).map(t=>Math.round(t*fps)));
    for(let i=0;i<fps*seconds;i++){
      const poses=detail?Array.from({length:temporalSamples},(_,j)=>detailPose((i+.175+.65*(j+.5)/temporalSamples)/fps)):null;
      const impacts=camera?take.steps.filter(s=>s.wet&&poses[0].time>=s.time&&poses[0].time-s.time<2.18):null;
      const jpg=await page.evaluate(({i,fps,n,cut,poses,impacts})=>{
        if(impacts){
          window.study.engine.clearSplashes();
          for(const {x,y,z,time} of impacts)window.study.engine.splash(x,y,z,time);
        }
        const draw=j=>{
          if(poses){
            const {p,look,time,fov,roll}=poses[j];
            window.study.pose(p,look,{time,fov,roll});
          }else window.study.tour((i+.175+.65*(j+.5)/n)/fps);
        };
        if(cut)for(let j=0;j<10;j++)draw(0);
        for(let j=0;j<n;j++)draw(j);
        return document.getElementById('view').toDataURL('image/jpeg',.977).split(',')[1];
      },{i,fps,n:temporalSamples,cut:cuts.has(i),poses,impacts});
      if(errors.length)throw Error(errors[0]);
      if(!encoder.stdin.write(Buffer.from(jpg,'base64')))await once(encoder.stdin,'drain');
      if((i+1)%60===0){
        const elapsed=(performance.now()-start)/1000;
        console.log((i+1)+' / '+fps*seconds+', '+((i+1)/elapsed).toFixed(2)+' fps, '+elapsed.toFixed(0)+' s');
      }
    }
    encoder.stdin.end();
    const [code]=await finished;
    if(code!==0)throw Error('ffmpeg exit '+code);
    console.log(output);
  }
  if(errors.length)throw Error(errors[0]);
}finally{await browser.close();}
