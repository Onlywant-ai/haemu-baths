// Capture the same poses against two offline builds. The published viewer keeps
// its reference frames, so it can also be refreshed from the new build alone.
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { STOPS } from '../src/engine/navigation.mjs';
import assert from 'node:assert/strict';

const out=process.env.HAEMU_REVIEW_DIR||'preview';
const floors=process.argv[2]==='floors',sun=process.argv[2]==='sun';
const kind=sun?'sun':floors?'floors':'walls';
const target=out+'/'+kind+'.html',reference=process.argv[floors||sun?3:2];
const width=2560,height=1440;
const at=spot=>({spot,p:STOPS[spot-1].p,look:STOPS[spot-1].look,fov:STOPS[spot-1].fov??64});
const launch=shot=>'../index.html?spot='+shot.spot+(shot.wetness===0?'&dry=1':'');
const shots=sun?[
  {key:'aisle',name:'회랑',note:'수면에서 난간까지 이어지는 창틀 그림자와 햇빛',...at(5),focus:46},
  {key:'under',name:'계단 아래',note:'기둥 뒤로 길어진 그림자와 통로를 가로지른 오후의 볕',...at(18),focus:67},
  {key:'entry',name:'수조 입구',note:'어두운 계단과 창 사이로 비쳐 들어오는 빛줄기',...at(1),focus:35},
  {key:'shade',name:'반사광',note:'오른쪽 그늘의 벽 타일과 바닥에 내려앉은 푸른 하늘빛',...at(20),focus:60},
  {key:'mullion',name:'회벽',note:'벽까지의 거리에 따라 번지는 창살 그림자의 가장자리',...at(7),focus:59},
  {key:'grit',name:'구명환',note:'나무와 창틀이 만든 그림자 사이로 드러나는 파편',...at(19),focus:46},
  {key:'sun',name:'역광',note:'부분적으로 남은 유리와 창살 너머로 보이는 태양',...at(17),focus:52},
  {key:'vault',name:'천창',note:'천창을 지나 2층을 비스듬히 가르는 빛과 기둥 뒤의 그늘',...at(2),focus:59},
  {key:'tile',name:'타일',note:'볕이 닿은 타일과 그림자 속 유약의 질감 차이',...at(6),focus:50}
]:floors?[
  {key:'lane',name:'젖은 레인',note:'물에 잠긴 줄눈과 햇빛에 드러난 파편',...at(8),focus:48},
  {key:'drop',name:'물결',note:'물방울이 떨어진 뒤 둥글게 휘어지는 창틀',...at(9),focus:47},
  {key:'mural',name:'벽화',note:'다이빙대 너머로 팔을 뻗는 자유형 선수',...at(10),focus:54},
  {key:'notice',name:'레인 안내',note:'접힌 자국과 들뜬 종이 끝, 빛바랜 시설관리과 직인',...at(11),focus:56},
  {key:'dry',name:'마른 타일',note:'물을 뺀 바닥에 남은 타일 조각과 오래된 물때',...at(12),wetness:0,focus:53},
  {key:'rope',name:'레인 줄',note:'수면 가까이에서 본 레인 줄과 깨진 유약',...at(13),focus:39},
  {key:'deck',name:'창가 통로',note:'창가의 긴 물자국과 닳은 테라조 바닥',...at(14),focus:43},
  {key:'wash',name:'샤워실',note:'나무 벤치 아래로 이어지는 창문 반사',...at(15),focus:48},
  {key:'window',name:'역광',note:'낮은 시점에서 본 아치창의 반사와 수조의 깊이',...at(16),focus:49}
]:[
  {key:'basin',name:'수조 벽',note:'타일마다 다른 유약과 수면 자국',spot:6,p:STOPS[5].p,look:STOPS[5].look,fov:64},
  {key:'plaster',name:'회벽 단면',note:'벗겨진 도료 아래의 회반죽과 벽돌',spot:7,p:[10.69,4.576,6.488],look:[11.4,4.582,6.853],fov:68},
  {key:'grille',name:'배수구',note:'녹물이 흐른 자국과 깨진 타일 모서리',spot:6,p:[4.64,-.538,.379],look:[5.21,-.717,.593],fov:65},
  {key:'stairs',name:'계단',note:'창틀 그림자 속 갈라진 페인트와 옛 표지',spot:7,p:STOPS[6].p,look:STOPS[6].look,fov:64},
  {key:'west',name:'창가',note:'그늘에 남은 물때와 낮은 각도의 반사',spot:4,p:[-3.391,-.18,2.239],look:[-5.24,-.754,-.21],fov:63},
  {key:'shower',name:'샤워실',note:'칸막이에 비친 창과 배관 주변의 침전물',spot:3,p:[16.623,1.556,-10.271],look:[17.752,1.746,-9.184],fov:65}
];
if(floors||sun)for(const shot of shots)shot.time=11.42;
const signature=JSON.stringify([width,height,...shots.map(({key,p,look,fov,time,wetness})=>
  floors||sun?[key,p,look,fov,time,wetness??1]:[key,p,look,fov])]);
const platesLabel=()=>sun?'sun-comparison.jpg':floors?'floor-comparison.jpg, art-comparison.jpg':'wall-comparison.jpg';
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,
  args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=d3d11']});
const errors=[];
const fileURL=path=>pathToFileURL(resolve(path)).href;
function monitor(page){
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('INVALID_'))errors.push(m.text().slice(0,700));});
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Unexpected network request '+r.url());});
}
async function capture(file,stage=0){
  const page=await browser.newPage({viewport:{width,height}});
  monitor(page);
  try{
    await page.goto(fileURL(file)+'?test=1');
    await page.waitForFunction(()=>!!window.study,null,{timeout:90000});
    await page.evaluate(([w,h])=>study.engine.resize(w,h,3,.8),[width,height]);
    const urls=[];
    for(const config of shots){
      const data=await page.evaluate(({p,look,fov,time=11.025,wetness=1,stage})=>{
        const {pose,engine}=window.study;
        for(let i=0;i<24;i++)pose(p,look,{time,fov,wetness,stage});
        const c=engine.renderer.domElement;
        if(c.width!==2560||c.height!==1440)throw Error('Unexpected viewport');
        const image=c.toDataURL('image/webp',.946);
        if(engine.renderer.getContext().getError())throw Error('GL error during capture');
        return image;
      },{...config,stage});
      assert.ok(data.startsWith('data:image/webp;base64,')&&data.length>(stage?3000:100000));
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
    const plates=sun?[[0,'sun']]:floors?[[0,'floor'],[2,'art']]:[[0,'wall']];
    for(const [start,name] of plates){
      const jpeg=await page.evaluate(async start=>{
        const {before,after}=JSON.parse(document.querySelector('#dataset').textContent);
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
            const img=new Image();img.src=(col?after:before)[i+start];await img.decode();
            g.drawImage(img,x,head+i*(h+gap),w,h);
          }
        }
        return c.toDataURL('image/jpeg',.958).split(',')[1];
      },start);
      writeFileSync(out+'/'+name+'-comparison.jpg',Buffer.from(jpeg,'base64'));
    }
    for(let i=0;i<shots.length;i++){
      await page.locator('#shots button').nth(i).click();
      await page.waitForFunction(i=>document.querySelector('#photo').dataset.ready===String(i),i);
      assert.equal(await page.textContent('#note'),shots[i].note);
      assert.equal(await page.locator('#launch').getAttribute('href'),launch(shots[i]));
    }
    if(sun){
      for(const [layer,stage] of [['shadow',6],['air',7],['before',0]]){
        await page.click('#layers [data-layer="'+layer+'"]');
        await page.waitForFunction(k=>document.querySelector('#photo').dataset.layer===k,layer);
        assert.equal(await page.locator('#launch').getAttribute('href'),launch(shots.at(-1))+(stage?'&stage='+stage:''));
        assert.ok(await page.evaluate(()=>document.getElementById('old').naturalWidth===2560));
      }
    }
    const range=page.locator('#split'),box=await range.boundingBox();
    await page.mouse.click(box.x+box.width*.32,box.y+box.height*.5);
    assert.ok(Math.abs(Number(await range.inputValue())-32)<=2);
    await range.press('End');assert.equal(await range.inputValue(),'100');
    await range.press('Home');assert.equal(await range.inputValue(),'0');
    for(const [w,h] of [[390,844],[320,658],[900,640],[667,375],[1366,740]]){
      await page.setViewportSize({width:w,height:h});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
        Array.from(document.querySelectorAll('#shots button,#layers:not([hidden]) button')).every(b=>b.scrollWidth<=b.clientWidth+1)),w+'px overflow');
    }
    await page.keyboard.press('1');
    await page.waitForFunction(()=>document.querySelector('#photo').dataset.ready==='0');
    await page.keyboard.press(String(shots.length));
    await page.waitForFunction(i=>document.querySelector('#photo').dataset.ready===String(i),shots.length-1);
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
    return previous.before.map(uri=>{
      if(uri.startsWith('data:'))return uri;
      const path=uri.split('?')[0];
      assert.match(path,/^(walls|floors|sun)\/before-\d+\.webp$/);
      return 'data:image/webp;base64,'+readFileSync(out+'/'+path).toString('base64');
    });
  })();
  const build=process.env.HAEMU_FILE||'index.html';
  const after=await capture(build);
  const layers=sun?{shadow:await capture(build,6),air:await capture(build,7)}:{};
  assert.deepEqual(errors,[]);
  const html=readFileSync('tools/wall-review.html','utf8')
    .replaceAll('벽 재질 비교',sun?'햇빛과 그림자 비교':floors?'바닥과 물, 벽화 비교':'벽 재질 비교')
    .replace('/* FRAMES */',()=>JSON.stringify({signature,shots,before,after,...layers}));
  writeFileSync(target,html);
  await plate();
  assert.deepEqual(errors,[]);
  console.log('Compared '+shots.length+' pairs at '+width+'×'+height+'. Saved '+target+' and '+platesLabel());
}finally{await browser.close();}
