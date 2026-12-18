// Browser regression checks for the two independent live selectors.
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
try{
  const p=await open();
  await pressed(p,'classic');await pressed(p,'lateLight');
  assert.equal(await p.inputValue('#runRate'),'110');
  for(const key of ['lateral','motionBlur','sway'])assert.equal(await p.inputValue('#'+key),'100');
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
  await p.keyboard.press('i');await pressed(p,'bodycam');
  for(const key of ['lateral','motionBlur'])assert.equal(await p.inputValue('#'+key),'0');
  await pressed(p,'firstLight');
  await p.click('#lateLight');await pressed(p,'lateLight');
  await p.click('#classic');await pressed(p,'classic');
  await p.click('#take');await p.waitForSelector('#playPause[aria-label="일시정지"]');
  await p.click('#bodycam');await p.waitForSelector('#playPause[aria-label="재생"]');
  await setTime(p,9.6);await p.waitForFunction(()=>document.getElementById('tourTime').textContent==='09 / 18');
  assert.equal(await p.inputValue('#runMix'),'100');
  await p.keyboard.press('x');assert.equal(await p.inputValue('#runMix'),'0');
  assert.equal(await p.inputValue('#scrub'),'9.6');
  await p.keyboard.press('x');assert.equal(await p.inputValue('#runMix'),'100');
  await p.click('#tourOptions');
  assert.ok(await p.isVisible('#runRow')&&await p.isHidden('#rateRow'));await shot(p,'sprint-panel');
  await p.locator('#runMix').evaluate(e=>{e.value=60;e.dispatchEvent(new Event('input'));});
  await p.click('#shut');await p.click('#classic');
  assert.equal(await p.inputValue('#runMix'),'0');
  await p.click('#bodycam');assert.equal(await p.inputValue('#runMix'),'60');
  await p.click('#classic');await p.click('#firstLight');await pressed(p,'firstLight');
  await p.keyboard.press('x');assert.equal(await p.inputValue('#runRate'),'100');
  await p.keyboard.press('x');assert.equal(await p.inputValue('#runRate'),'110');
  await p.click('#tourOptions');
  assert.ok(await p.isVisible('#rateRow')&&await p.isHidden('#runRow'));
  await shot(p,'tempo-panel');
  await p.locator('#runRate').evaluate(e=>{e.value=115;e.dispatchEvent(new Event('input'));});
  await p.click('#shut');await p.click('#bodycam');
  assert.equal(await p.inputValue('#runMix'),'60');
  await p.click('#classic');await p.keyboard.press('x');assert.equal(await p.inputValue('#runRate'),'100');
  await p.keyboard.press('x');assert.equal(await p.inputValue('#runRate'),'115');
  assert.equal(await p.inputValue('#scrub'),'9.6');
  if(web){
    await p.focus('#sideBySide');
    assert.match(await p.getAttribute('#sideBySide','href'),/view=walk&t=9\.600/);
  }
  await shot(p,'first-take');
  await p.click('#tourWalk');await p.waitForSelector('body[data-mode=walk]');
  await p.keyboard.down('w');await p.keyboard.press('i');await p.keyboard.press('q');
  await p.waitForTimeout(350);await p.keyboard.up('w');
  assert.equal(await p.getAttribute('body','data-mode'),'walk');
  assert.equal(await p.getAttribute('#bodycam','aria-pressed'),'true');
  assert.equal(await p.getAttribute('#lateLight','aria-pressed'),'true');
  await p.close();
  const q=await open('?test=1');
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
    s.changeCamera(false);const body=sample();
    s.changeCamera(true);await s.changeLight(false);const again=sample();
    const cached=rooms===e.rooms;
    await s.changeLight(true);
    return {fixed:now.p.every((v,i)=>v===then.p[i]&&v===again.p[i]),light:delta(now,then),
      camera:delta(then,body),repeat:delta(now,again),cached:cached&&early===e.rooms&&rooms!==early,gl:ctx.getError()};
  });
  console.log('Same-pose switch',report);
  assert.ok(report.fixed&&report.light>4&&report.camera>3&&report.repeat<1&&report.cached);
  assert.equal(report.gl,0);
  const run=await q.evaluate(()=>{
    const s=window.study;
    s.changeCamera(false);
    const at=(t,value,oneTake=true)=>{
      s.options.runMix=value;
      return s.tour(t,{oneTake});
    };
    const delta=(x,y)=>Math.hypot(...x.map((v,i)=>v-y[i]));
    const aim=p=>p.look.map((v,i)=>v-p.p[i]);
    const old=at(9.57,0),now=at(9.57,1);
    const dx=now.p[0]-old.p[0],dz=now.p[2]-old.p[2];
    return {side:Math.hypot(dx,dz),view:delta(aim(old),aim(now)),roll:now.roll,
      walkthrough:delta(at(2.27,0).p,at(2.27,1).p),tour:delta(at(8.8,0,false).p,at(8.8,1,false).p)};
  });
  assert.ok(run.side>.01&&run.side<=.0181&&run.view<1e-9);
  assert.ok(run.roll===0&&run.walkthrough===0&&run.tour===0);
  console.log('Live sprint mix',run);
  const tempo=await q.evaluate(()=>{
    const s=window.study;
    s.changeCamera(true);
    const at=(t,rate,oneTake=true)=>{
      s.options.runRate=rate;
      return s.tour(t,{oneTake});
    };
    const a=at(9.6,1),b=at(9.6,1.1),c=at(9.6,1.2);
    const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
    return {height:Math.abs(a.p[1]-b.p[1]),second:Math.abs(b.p[1]-c.p[1]),
      stable:a.p[0]===b.p[0]&&a.p[2]===b.p[2]&&a.roll===b.roll,
      repeat:same(at(9.6,1),a),walk:same(at(2,1),at(2,1.1)),tour:same(at(9.6,1,false),at(9.6,1.1,false))};
  });
  console.log('Classic sprint rate',tempo);
  assert.ok(tempo.height>.001&&tempo.second>.001&&tempo.stable&&tempo.repeat&&tempo.walk&&tempo.tour);
  await q.close();
  const mobile=await open('?light=first&tour=1&t=22.7',{hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
  await pressed(mobile,'firstLight');await pressed(mobile,'classic');
  await mobile.waitForSelector('#playPause[aria-label="재생"]');
  assert.equal(await mobile.inputValue('#scrub'),'22.7');
  await mobile.tap('#lateLight');await pressed(mobile,'lateLight');
  await mobile.tap('#bodycam');await pressed(mobile,'bodycam');
  await shot(mobile,'phone-take');
  await mobile.tap('#tourOptions');
  assert.ok(await mobile.isHidden('#runRow')&&await mobile.isHidden('#rateRow'));
  await mobile.tap('#shut');
  await mobile.tap('#classic');await mobile.tap('#tourWalk');await mobile.waitForSelector('#stick');
  await mobile.close();
  const older=await open('?tour=walk&camera=body&t=9.6&review=run&run=original',
    {hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
  await pressed(older,'bodycam');assert.equal(await older.inputValue('#runMix'),'0');
  await older.tap('#tourOptions');assert.ok(await older.isVisible('#runRow'));
  await older.locator('#runMix').evaluate(e=>{e.value=100;e.dispatchEvent(new Event('input'));});
  assert.equal(await older.textContent('#runMixLevel'),'100%');
  await shot(older,'sprint-panel-phone');await older.tap('#shut');
  assert.equal(await older.inputValue('#scrub'),'9.6');
  if(web){
    await older.focus('#sideBySide');
    assert.match(await older.getAttribute('#sideBySide','href'),/view=run&t=9\.600/);
  }
  await older.close();
  const firstA=await open('?tour=walk&t=9.6&review=run-a&run=original',
    {hasTouch:true,isMobile:true,viewport:{width:320,height:580}});
  await pressed(firstA,'classic');assert.equal(await firstA.inputValue('#runRate'),'100');
  await firstA.tap('#tourOptions');
  assert.ok(await firstA.isVisible('#rateRow')&&await firstA.isHidden('#runRow'));
  await firstA.locator('#runRate').evaluate(e=>{e.value=110;e.dispatchEvent(new Event('input'));});
  assert.equal(await firstA.textContent('#runRateLevel'),'110%');
  assert.ok(await firstA.locator('#rateRow').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  await shot(firstA,'tempo-phone');await firstA.tap('#shut');
  if(web){
    await firstA.focus('#sideBySide');
    assert.match(await firstA.getAttribute('#sideBySide','href'),/view=run-a&t=9\.600/);
  }
  await firstA.tap('#bodycam');assert.equal(await firstA.inputValue('#runMix'),'100');
  await firstA.close();
  assert.deepEqual(errors,[]);
  console.log('Camera and light switches, sprint controls, pause, handoff and touch OK');
}finally{await browser.close();if(errors.length)console.error(errors);}
