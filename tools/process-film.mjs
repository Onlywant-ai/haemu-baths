// Reuse the actual portrait renders, with a separate, readable caption layer.
import { chromium } from 'playwright-core';
import { readFileSync,writeFileSync,mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import '../study/steps.js';
const steps=globalThis.haemuSteps;
const dir='.work/making/captions';
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true});
try{
  const page=await browser.newPage({offline:true});
  for(const [i,[title,cue,,,edition]] of steps.entries()){
    const file=('0'+i).slice(-2)+'.png';
    const frame=readFileSync('.work/making/frames/'+file).toString('base64');
    const result=await page.evaluate(async ({frame,title,cue,n,i,plan,moving})=>{
      const canvas=document.createElement('canvas');
      canvas.width=1080;canvas.height=1920;
      const g=canvas.getContext('2d',{alpha:moving});
      const img=new Image();
      img.src='data:image/png;base64,'+frame;
      await img.decode();
      if(!moving)g.drawImage(img,0,0);
      const fade=g.createLinearGradient(0,0,0,1920);
      for(const [k,a] of [[0,.81],[.21,0],[.61,0],[.827,.83],[.953,.97],[1,.99]])
        fade.addColorStop(k,'rgba(7,22,24,'+a+')');
      g.fillStyle=fade;g.fillRect(0,0,1080,1920);
      const white='#f7f4e9',gold='#ecc083';
      function label(text,x,y,size,weight=500,color=white){
        g.font=weight+' '+size+'px "Malgun Gothic","Apple SD Gothic Neo",sans-serif';
        if(g.measureText(text).width>924) throw Error('Caption too wide: '+text);
        g.fillStyle=color;g.fillText(text,x,y);
      }
      g.strokeStyle=gold;g.lineWidth=4;
      for(let r=14;r<=38;r+=12){g.beginPath();g.arc(115,164,r,Math.PI,Math.PI*2);g.stroke()}
      for(let i=0;i<=1;i++){
        g.beginPath();g.moveTo(74,173+i*11);g.lineTo(156,173+i*11);g.stroke();
      }
      label('해무 수영장',184,177,46,700);
      g.textAlign='right';label('제작 기록',1004,174,35);g.textAlign='left';
      label(String(i+1).padStart(2,'0')+'  /  '+n+'     '+(plan?'구조 재구성':'저장본 렌더'),76,1470,36,600,gold);
      label(title,70,1584,82,700);
      label(cue,76,1667,42);
      const w=(928-8*(n-1))/n;
      for(let j=0;j<n;j++){
        g.fillStyle=j<=i?gold:'#ffffff44';g.fillRect(76+j*(w+8),1730,w,6);
      }
      return canvas.toDataURL().split(',')[1];
    },{frame,title,cue,n:steps.length,i,plan:edition==='plan',moving:edition==='camera'});
    writeFileSync(dir+'/'+(edition==='camera'?'motion.png':file),Buffer.from(result,'base64'));
  }
}finally{await browser.close()}
const stillCount=(steps.length-1)*45;
const filter='[0:v]fps=30,trim=end_frame='+stillCount+',setpts=PTS-STARTPTS,format=yuv420p[stills];'+
  '[1:v][2:v]overlay=0:0:format=auto:repeatlast=1,trim=end_frame=45,setpts=PTS-STARTPTS,format=yuv420p[moving];'+
  '[stills][moving]concat=n=2:v=1:a=0[out]';
execFileSync(process.env.FFMPEG||'ffmpeg',['-hide_banner','-v','error','-y',
    '-framerate','2/3','-start_number','0','-i',dir+'/%02d.png',
    '-framerate','30','-start_number','0','-i','.work/making/motion/%02d.png','-i',dir+'/motion.png',
    '-filter_complex',filter,'-map','[out]','-r','30','-frames:v',String(steps.length*45),
    '-an','-c:v','libx264','-threads','8','-preset','medium','-crf','15','-movflags','+faststart','study/process.mp4'],{stdio:'inherit'});
console.log(steps.length+' steps, '+steps.length*1.5+' s, portrait 1080 × 1920');
