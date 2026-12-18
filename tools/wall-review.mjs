// Capture the same poses against two offline builds. The published viewer keeps
// its reference frames, so it can also be refreshed from the new build alone.
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { STOPS } from '../src/engine/navigation.mjs';
import assert from 'node:assert/strict';

const out=process.env.HAEMU_REVIEW_DIR||'preview';
const target=out+'/walls.html',reference=process.argv[2];
const width=2560,height=1440;
const shots=[
  {key:'basin',name:'수조 벽',note:'타일마다 다른 유약과 수면 자국',spot:6,p:STOPS[5].p,look:STOPS[5].look,fov:64},
  {key:'plaster',name:'회벽 단면',note:'벗겨진 도료 아래의 회반죽과 벽돌',spot:7,p:[10.69,4.576,6.488],look:[11.4,4.582,6.853],fov:68},
  {key:'grille',name:'배수구',note:'녹물이 흐른 자국과 깨진 타일 모서리',spot:6,p:[4.64,-.538,.379],look:[5.21,-.717,.593],fov:65},
  {key:'stairs',name:'계단',note:'창틀 그림자 속 갈라진 페인트와 옛 표지',spot:7,p:STOPS[6].p,look:STOPS[6].look,fov:64},
  {key:'west',name:'창가',note:'그늘에 남은 물때와 낮은 각도의 반사',spot:4,p:[-3.391,-.18,2.239],look:[-5.24,-.754,-.21],fov:63},
  {key:'shower',name:'샤워실',note:'칸막이에 비친 창과 배관 주변의 침전물',spot:3,p:[16.623,1.556,-10.271],look:[17.752,1.746,-9.184],fov:65}
];
const signature=JSON.stringify([width,height,...shots.map(({key,p,look,fov})=>[key,p,look,fov])]);
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,
  args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=d3d11']});
const errors=[];
const fileURL=path=>pathToFileURL(resolve(path)).href;
function monitor(page){
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('INVALID_'))errors.push(m.text().slice(0,700));});
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Unexpected network request '+r.url());});
}
async function capture(file){
  const page=await browser.newPage({viewport:{width,height}});
  monitor(page);
  try{
    await page.goto(fileURL(file)+'?test=1');
    await page.waitForFunction(()=>!!window.study,null,{timeout:90000});
    await page.evaluate(([w,h])=>study.engine.resize(w,h,3,.8),[width,height]);
    const urls=[];
    for(const config of shots){
      const data=await page.evaluate(({p,look,fov})=>{
        const {pose,engine}=window.study;
        for(let i=0;i<24;i++)pose(p,look,{time:11.025,fov});
        const c=engine.renderer.domElement;
        if(c.width!==2560||c.height!==1440)throw Error('Unexpected viewport');
        const image=c.toDataURL('image/webp',.946);
        if(engine.renderer.getContext().getError())throw Error('GL error during capture');
        return image;
      },config);
      assert.ok(data.startsWith('data:image/webp;base64,')&&data.length>100000);
      urls.push(data);
    }
    return urls;
  }finally{await page.close();}
}
async function plate(){
  const page=await browser.newPage({viewport:{width:1536,height:960}});
  monitor(page);
  try{
    await page.goto(fileURL(target));
    const jpeg=await page.evaluate(async ()=>{
      const {shots,before,after}=JSON.parse(document.querySelector('#dataset').textContent);
      const c=document.createElement('canvas'),g=c.getContext('2d',{alpha:false});
      const w=1200,h=675,pad=40,gap=15,head=102;
      c.width=2*w+2*pad+gap;c.height=2*h+pad+head+gap;
      g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
      g.fillStyle='#101b1c';g.fillRect(0,0,c.width,c.height);
      for(let col=0;col<2;col++){
        const x=pad+col*(w+gap);
        g.font='bold 32px "Malgun Gothic",sans-serif';
        g.fillStyle=col?'#f1cf96':'#cfdbd9';g.fillText(col?'개선 후':'개선 전',x,67);
        g.fillStyle=col?'#e4c486':'#91a5a3';g.fillRect(x+148,55,w-148,1);
        for(let i=0;i<2;i++){
          const img=new Image();img.src=(col?after:before)[i];await img.decode();
          g.drawImage(img,x,head+i*(h+gap),w,h);
        }
      }
      return c.toDataURL('image/jpeg',.958).split(',')[1];
    });
    writeFileSync(out+'/wall-comparison.jpg',Buffer.from(jpeg,'base64'));
    for(let i=0;i<shots.length;i++){
      await page.locator('#shots button').nth(i).click();
      await page.waitForFunction(i=>document.querySelector('#photo').dataset.ready===String(i),i);
      assert.equal(await page.textContent('#note'),shots[i].note);
      assert.equal(await page.locator('#launch').getAttribute('href'),'../index.html?spot='+shots[i].spot);
    }
    const range=page.locator('#split'),box=await range.boundingBox();
    await page.mouse.click(box.x+box.width*.32,box.y+box.height*.5);
    assert.ok(Math.abs(Number(await range.inputValue())-32)<=2);
    await range.press('End');assert.equal(await range.inputValue(),'100');
    await range.press('Home');assert.equal(await range.inputValue(),'0');
    await page.setViewportSize({width:390,height:844});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }finally{await page.close();}
}
mkdirSync(out,{recursive:true});
try{
  const before=await (async()=>{
    if(reference)return capture(reference);
    if(!existsSync(target))throw Error('Supply the original HTML as the first argument');
    const saved=readFileSync(target,'utf8').match(/<script id="dataset" type="application\/json">([\s\S]+?)<\/script>/);
    const previous=JSON.parse(saved[1]);
    assert.equal(previous.signature,signature,'Recapture the original build after a pose change');
    return previous.before;
  })();
  const after=await capture(process.env.HAEMU_FILE||'index.html');
  assert.deepEqual(errors,[]);
  const html=readFileSync('tools/wall-review.html','utf8').replace('/* FRAMES */',()=>JSON.stringify({signature,shots,before,after}));
  writeFileSync(target,html);
  await plate();
  assert.deepEqual(errors,[]);
  console.log('Compared '+shots.length+' pairs at '+width+'×'+height+'. Saved '+target+' and wall-comparison.jpg');
}finally{await browser.close();}
