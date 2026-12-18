// Verify the live camera is original A on every route. Light switching stays independent.
import {buildWorld} from '../src/scene/world.mjs';
import {recordTake,takeAt} from '../src/engine/walk-take.mjs';
import {ClassicWalker} from '../src/engine/navigation.mjs';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdirSync} from 'node:fs';

const url=process.argv[2]||pathToFileURL(resolve(process.env.HAEMU_FILE||'index.html')).href;
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,
  args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=d3d11']});
const output=process.env.HAEMU_QA,errors=[];
if(output)mkdirSync(output,{recursive:true});
async function open(query='',settings={}){
  const p=await browser.newPage({viewport:{width:1280,height:720},offline:url.startsWith('file:'),
    reducedMotion:'no-preference',...settings});
  p.setDefaultTimeout(60000);
  p.on('pageerror',e=>errors.push(e.message.slice(0,200)));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,360))});
  await p.goto(url+query,{waitUntil:'domcontentloaded'});
  await p.waitForSelector('body:not([data-mode=loading])');
  return p;
}
const shot=(p,name)=>output&&p.screenshot({path:output+'/'+name+'.jpg',quality:94});
const pressed=async (p,id)=>p.waitForSelector('#'+id+'[aria-pressed=true]');
const setTime=(p,t)=>p.locator('#scrub').evaluate((e,t)=>{e.value=t;e.dispatchEvent(new Event('input'));},t);
async function onlyA(p){
  assert.equal(await p.locator('#classic,#bodycam,#rateRow,#runRow,#runRate,#runMix').count(),0);
  for(const key of ['lateral','motionBlur','sway'])assert.equal(await p.inputValue('#'+key),'100');
}
try{
  const p=await open();
  await onlyA(p);await pressed(p,'lateLight');
  for(const [width,height] of [[1440,900],[1165,800],[1024,768],[768,920],[696,390],[568,320],[390,844],[320,580]]){
    await p.setViewportSize({width,height});
    const ok=await p.evaluate(()=>{
      const active=['#process','#tools','#versions','#welcome','#locations'].map(s=>document.querySelector(s))
        .filter(Boolean).map(el=>el.getBoundingClientRect());
      return active.every((a,i)=>a.top>=0&&a.left>=0&&a.bottom<=innerHeight+1&&a.right<=innerWidth+1&&
        active.every((b,j)=>i===j||a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top));
    });
    if(!ok||[1440,390,320].includes(width)){await p.waitForTimeout(350);await shot(p,'classic-'+width);}
    assert.ok(ok,'Live controls overlap at '+width+' x '+height);
  }
  await p.setViewportSize({width:1280,height:720});
  await p.keyboard.press('5');await p.keyboard.press('q');
  await pressed(p,'firstLight');assert.equal(await p.textContent('#spot'),'햇살 회랑');
  const web=await p.locator('#sideBySide').count()>0;
  if(web)assert.match(await p.getAttribute('#sideBySide','href'),/view=light&t=22\.7/);
  assert.equal(await p.locator('#stage option:disabled').count(),2);
  await p.click('#lateLight');await pressed(p,'lateLight');
  await p.click('#take');await p.waitForSelector('#playPause[aria-label="일시정지"]');
  await p.click('#playPause');await setTime(p,9.6);
  await p.waitForFunction(()=>document.getElementById('tourTime').textContent==='09 / 18');
  for(const key of ['i','x'])await p.keyboard.press(key);
  await onlyA(p);
  await p.click('#tourOptions');await shot(p,'classic-panel');await p.click('#reset');
  await onlyA(p);await p.click('#shut');
  assert.equal(await p.inputValue('#scrub'),'9.6');
  if(web){
    await p.focus('#sideBySide');
    assert.match(await p.getAttribute('#sideBySide','href'),/view=walk&t=9\.600/);
  }
  await shot(p,'first-take');await p.click('#tourWalk');await p.waitForSelector('body[data-mode=walk]');
  await p.keyboard.down('Shift');await p.keyboard.down('w');
  await p.keyboard.press('i');await p.keyboard.press('x');
  await p.waitForTimeout(350);await p.keyboard.up('w');await p.keyboard.up('Shift');
  await onlyA(p);assert.equal(await p.getAttribute('body','data-mode'),'walk');
  await p.close();
  const q=await open('?test=1&camera=body&review=run-a');
  const report=await q.evaluate(async()=>{
    const s=window.study,{engine:e}=s;
    e.resize(840,472,2,1);
    const ctx=e.renderer.getContext(),px=new Uint8Array(840*472*4);
    const sample=()=>{
      for(let k=0;k<22;k++)s.tour(22.7);
      ctx.readPixels(0,0,840,472,ctx.RGBA,ctx.UNSIGNED_BYTE,px);
      return {p:e.camera.matrixWorld.toArray(),bytes:new Uint8Array(px)};
    };
    const delta=(a,b)=>a.bytes.reduce((sum,v,i)=>sum+Math.abs(v-b.bytes[i]),0)/a.bytes.length;
    const now=sample(),rooms=e.rooms;
    await s.changeLight(true);const then=sample(),early=e.rooms;
    await s.changeLight(false);const again=sample();
    const cached=rooms===e.rooms;
    await s.changeLight(true);
    return {fixed:now.p.every((v,i)=>v===then.p[i]&&v===again.p[i]),light:delta(now,then),
      repeat:delta(now,again),cached:cached&&early===e.rooms&&rooms!==early,gl:ctx.getError()};
  });
  console.log('Same-pose switch',report);
  assert.ok(report.fixed&&report.light>4&&report.repeat<1&&report.cached);
  assert.equal(report.gl,0);
  const times=[0,2.275,6,8.25,8.8,9.6,10.5,11.2,14.125,18];
  const result=await q.evaluate(times=>{
    const s=window.study;
    const shots=times.map(t=>s.tour(t,{oneTake:true}));
    return {rate:s.player.runRate,shots,gl:s.engine.renderer.getContext().getError()};
  },times);
  assert.equal(result.rate,1);assert.equal(result.gl,0);
  const take=recordTake(buildWorld(true).colliders,ClassicWalker,0,1);
  for(const [i,t] of times.entries()){
    const actual=result.shots[i],expected=takeAt(take,t);
    for(const k of ['p','look'])actual[k].forEach((v,j)=>assert.ok(Math.abs(v-expected[k][j])<1e-8));
    assert.ok(Math.abs(actual.roll-expected.roll)<1e-8);
  }
  await q.close();
  const mobile=await open('?light=first&tour=1&t=22.7',{hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
  await pressed(mobile,'firstLight');await onlyA(mobile);
  await mobile.waitForSelector('#playPause[aria-label="재생"]');
  assert.equal(await mobile.inputValue('#scrub'),'22.7');
  await mobile.tap('#lateLight');await pressed(mobile,'lateLight');
  await shot(mobile,'phone-tour');await mobile.tap('#tourOptions');await onlyA(mobile);
  await mobile.tap('#shut');await mobile.tap('#tourWalk');await mobile.waitForSelector('#stick');
  await mobile.close();
  const old=await open('?tour=walk&camera=body&t=9.6&review=run&run=original',
    {hasTouch:true,isMobile:true,viewport:{width:320,height:580}});
  await onlyA(old);await old.tap('#tourOptions');await shot(old,'walk-phone');
  await old.tap('#shut');assert.equal(await old.inputValue('#scrub'),'9.6');
  if(web){
    await old.focus('#sideBySide');
    assert.match(await old.getAttribute('#sideBySide','href'),/view=walk&t=9\.600/);
  }
  await old.close();
  assert.deepEqual(errors,[]);
  console.log('A at 100%, 10 positions, no camera switches, old links, two lights, desktop and phone OK');
}finally{await browser.close();if(errors.length)console.error(errors);}
