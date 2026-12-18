// Render the README's comparison plate from the same WebGL passes as the N key.
import {chromium} from 'playwright-core';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

mkdirSync('preview',{recursive:true});
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,
  args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=d3d11']});
const url=pathToFileURL(resolve(process.env.HAEMU_FILE||'index.html')).href;
try{
  const page=await browser.newPage({viewport:{width:1600,height:900}});
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,450));});
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url+'?test=1');
  await page.waitForFunction(()=>window.study,null,{timeout:45000});
  const result=await page.evaluate(()=>{
    const {engine,tour}=window.study;
    engine.resize(1600,900,3,.8);
    const sheet=document.createElement('canvas');
    const gap=16,pad=28,w=704,h=396,label=60;
    sheet.width=4*w+3*gap+2*pad;
    sheet.height=2*(h+label)+gap+pad;
    const ctx=sheet.getContext('2d',{alpha:false});
    ctx.fillStyle='#101918';
    ctx.fillRect(0,0,sheet.width,sheet.height);
    const canvas=document.getElementById('view');
    ctx.imageSmoothingEnabled=true;
    ctx.imageSmoothingQuality='high';
    const names=document.getElementById('stage').options;
    const order=[1,2,3,4,5,6,7,0];
    for(let i=0;i<order.length;i++){
      const x=pad+(w+gap)*(i%4),y=(h+label+gap)*Math.floor(i/4);
      const stage=order[i];
      ctx.fillStyle='#ebb97c';
      ctx.font='600 20px Bahnschrift, sans-serif';
      ctx.fillText('0'+stage,x,y+40);
      ctx.fillStyle='#fff7eb';
      ctx.font='600 24px "Malgun Gothic",sans-serif';
      ctx.fillText(names[stage].textContent,x+44,y+40);
      for(let j=0;j<19;j++)tour(22.687,{stage,optics:false});
      ctx.drawImage(canvas,x,y+label,w,h);
    }
    return sheet.toDataURL('image/jpeg',.94).split(',')[1];
  });
  if(errors.length)throw Error(errors.join('\n'));
  writeFileSync('preview/stages.jpg',Buffer.from(result,'base64'));
  await page.goto(url);
  await page.waitForSelector('body[data-mode=home]');
  await page.click('#compare');
  await page.keyboard.press('4');
  await page.waitForTimeout(800);
  await page.screenshot({path:'preview/compare.jpg',quality:94});
  if(errors.length)throw Error(errors.join('\n'));
  console.log('preview/stages.jpg and preview/compare.jpg');
}finally{await browser.close();}
