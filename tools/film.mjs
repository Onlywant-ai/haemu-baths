// npm run film. The camera, shaders, motion and audio are all from the HTML build.
// The clock is advanced explicitly, so recording does not depend on real-time frame rate.
import { chromium } from 'playwright-core';
import { mkdirSync,writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { duration,SHOTS } from '../src/engine/tour.mjs';
import { soundtrack } from './ambience.mjs';
import { wallCuts,wallDuration,wallPose } from './wall-film.mjs';
import { floorCuts,floorDuration,floorPose } from './floor-film.mjs';

const fps=30;
const preview=process.env.HAEMU_PREVIEW_DIR||'preview';
const url=pathToFileURL(resolve(process.env.HAEMU_FILE||'index.html')).href+'?test=1';
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,
  args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=d3d11','--disable-background-timer-throttling']});
const errors=[];
const run=process.argv[2]||'film';
const sample=run==='sample',walls=run==='walls',floors=run==='floors';
const detail=walls||floors,detailPose=floors?floorPose:wallPose;
const poster=run==='poster';
const w=poster?3840:sample?1280:2560,h=poster?2160:sample?720:1440;
const seconds=sample?3:floors?floorDuration:walls?wallDuration:duration;
const audio=floors?'.work/floor-room.pcm':walls?'.work/wall-room.pcm':'.work/room.pcm';
const temporalSamples=sample?2:3;
mkdirSync(preview,{recursive:true});
mkdirSync('.work',{recursive:true});
try{
  const page=await browser.newPage({viewport:{width:w,height:h}});
  page.on('pageerror',e=>{errors.push(e.message);});
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,512));});
  await page.goto(url);
  await page.waitForFunction(()=>window.study,null,{timeout:60000});
  await page.evaluate(([W,H])=>window.study.engine.resize(W,H,3,.8),[w,h]);
  if(poster){
    const data=await page.evaluate(()=>{
      const {pose,engine}=window.study;
      for(let i=0;i<32;i++)pose([1.24,1.68,12.46],[-1.08,-.69,.4],{time:11.42,fov:61});
      const c=engine.renderer.domElement;
      if(c.width!==3840||c.height!==2160||c.getContext('webgl2').getError())throw Error('4K render failed');
      return c.toDataURL('image/png').split(',')[1];
    });
    writeFileSync(preview+'/Haemu-4K.png',Buffer.from(data,'base64'));
  }
  if(detail)await soundtrack(page,{seconds,pose:detailPose,steps:[],output:audio});
  if(run==='audio'||run==='film'||sample)await soundtrack(page);
  if(run==='stills'||run==='film'){
    // Uncropped, no UI. Settle the subpixel sequence for the stills.
    const poses=[['entrance',.62],['gallery',6.787],['washroom',14.021],['sunlight',17.121],['deck',22.687],['reflections',30.617]];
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
    const output=sample?'.work/sample.mp4':preview+'/'+(floors?'floors-18s.mp4':walls?'walls-12s.mp4':'haemu-32s.mp4');
    const encoder=spawn('ffmpeg',[
      '-loglevel','error','-y','-framerate',String(fps),'-f','image2pipe','-vcodec','mjpeg','-i','pipe:0',
      '-f','s16le','-ar','48000','-ac','2','-i',audio,
      '-vf','scale='+(sample?'1280:720':'1920:1080')+':flags=lanczos:in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p',
      '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart',
      '-c:v','libx264','-crf',sample?'18':'16','-preset',sample?'fast':'medium',
      '-threads','6','-af','volume=9dB','-c:a','aac','-b:a','224k','-t',String(seconds),
      '-metadata',floors?'title=해무 수영장 · 물에 비친 창':walls?'title=해무 수영장 · 벽의 질감':'title=해무 수영장 · HAEMU','-metadata','comment=Rendered from the interactive WebGL project',output
    ],{stdio:['pipe','ignore','inherit']});
    const finished=once(encoder,'exit');
    const start=performance.now();
    const cuts=new Set((floors?floorCuts:walls?wallCuts:SHOTS.map(s=>s.start)).map(t=>Math.round(t*fps)));
    for(let i=0;i<fps*seconds;i++){
      const poses=detail?Array.from({length:temporalSamples},(_,j)=>detailPose((i+.175+.65*(j+.5)/temporalSamples)/fps)):null;
      const jpg=await page.evaluate(({i,fps,n,cut,poses})=>{
        const draw=j=>{
          if(poses){
            const {p,look,time,fov}=poses[j];
            window.study.pose(p,look,{time,fov});
          }else window.study.tour((i+.175+.65*(j+.5)/n)/fps);
        };
        if(cut)for(let j=0;j<10;j++)draw(0);
        for(let j=0;j<n;j++)draw(j);
        return document.getElementById('view').toDataURL('image/jpeg',.977).split(',')[1];
      },{i,fps,n:temporalSamples,cut:cuts.has(i),poses});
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
