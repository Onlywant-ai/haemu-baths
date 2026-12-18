// Check the edition viewer with local media or with the deployed files.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdirSync} from 'node:fs';
const base=new URL(process.argv[2]||pathToFileURL(resolve('preview/compare.html')));
const out=process.env.HAEMU_QA;
if(out)mkdirSync(out,{recursive:true});
const b=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true});
const p=await b.newPage({viewport:{width:1440,height:900},offline:base.protocol==='file:'});
const errors=[];
p.setDefaultTimeout(75000);
p.on('pageerror',e=>errors.push(e.message));
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240));});
const shot=async name=>{if(out)await p.screenshot({path:out+'/'+name+'.jpg',quality:95,fullPage:true});};
async function wait(index,fps){
  await p.waitForFunction(([i,f])=>{
    const v=document.querySelector('video');
    return v.paused&&!v.seeking&&v.readyState>=2&&Math.abs(v.currentTime-i/f)<=.95/f&&
      Math.abs(Number(document.querySelector('#seek').value)-i)<1&&document.getElementById('loading').hidden;
  },[index,fps]);
  await p.waitForTimeout(90);
}
const choose=key=>p.click('[data-case="'+key+'"]');
const layout=key=>p.click('[data-layout="'+key+'"]');
const canvas=()=>p.locator('#screen').screenshot({style:'.badge,#seam{visibility:hidden!important} #display{outline:none!important}'});
async function testSize(w,h){
  await p.setViewportSize({width:w,height:h});
  await p.waitForTimeout(140);
  const {ratio,expected,fits}=await p.evaluate(()=>{
    const c=document.querySelector('canvas'),r=c.getBoundingClientRect();
    return {ratio:r.width/r.height,expected:c.width/c.height,fits:document.documentElement.scrollWidth<=innerWidth+1};
  });
  assert.ok(Math.abs(ratio-expected)<.02&&fits,'layout '+w+' x '+h);
}
try{
  base.searchParams.set('view','walk');base.searchParams.set('t','2.27');
  await p.goto(base.href,{waitUntil:'domcontentloaded'});
  await wait(136,60);
  await shot('both');
  assert.equal(await p.locator('#marks button').count(),6);
  await layout('a');const a=await canvas();
  await layout('b');const other=await canvas();
  assert.ok((await p.getAttribute('#live','href')).includes('camera=body'));
  assert.ok(a.length>5000&&!a.equals(other));
  await layout('slide');
  await p.locator('#boundary').press('Home');assert.ok((await canvas()).equals(other));
  await p.locator('#boundary').press('End');assert.ok((await canvas()).equals(a));
  await p.locator('#boundary').evaluate(e=>{e.value=50;e.dispatchEvent(new Event('input'));});
  await p.click('#forward');await wait(137,60);await p.click('#back');await wait(136,60);
  await p.click('#speed');await p.click('#play');
  await p.waitForFunction(()=>document.getElementById('film').currentTime>2.52);
  await p.click('#play');assert.ok(await p.locator('#film').evaluate(v=>v.paused&&v.playbackRate===.5&&!v.loop));
  await choose('light');await wait(0,30);
  await p.click('[data-time="22.7"]');await wait(681,30);
  await shot('light');
  assert.ok((await p.getAttribute('#live','href')).includes('tour=1&t=22.7'));
  await layout('a');
  assert.ok((await p.getAttribute('#live','href')).includes('light=first'));
  await layout('slide');await shot('slide');
  if(base.protocol!=='file:'){
    const query=new URL(p.url()).searchParams;
    assert.equal(query.get('view'),'light');assert.equal(Number(query.get('t')),22.7);
    assert.equal(query.get('layout'),'slide');
  }
  await layout('both');
  for(const [w,h] of [[1220,720],[1024,768],[740,410],[600,800],[430,930],[390,844],[320,568]]){
    await testSize(w,h);if([390,320].includes(w))await shot('mobile-'+w);
  }
  await layout('slide');await testSize(390,844);await shot('mobile-slide');
  for(const name of ['tour','hall','light']){
    await choose(name);await wait(681,30);
    assert.equal(await p.getAttribute('[data-case="'+name+'"]','aria-pressed'),'true');
    await shot('phone-'+name);
  }
  await choose('walk');await wait(0,60);
  await p.click('[data-time="9.6"]');await wait(576,60);
  await choose('run');await wait(126,60);
  assert.equal(await p.textContent('#clock'),'09.60');
  assert.equal(await p.getAttribute('#seek','max'),'299');
  assert.equal(await p.textContent('#labelB'),'조정한 B');
  assert.match(await p.getAttribute('#live','href'),/tour=walk&t=9\.600&camera=body&review=run/);
  await shot('run-phone');
  await testSize(320,568);await shot('run-narrow');
  await testSize(1440,900);await shot('run');
  await layout('a');assert.ok((await p.getAttribute('#live','href')).includes('run=original'));
  await layout('b');assert.ok(!(await p.getAttribute('#live','href')).includes('run=original'));
  await layout('both');await p.click('[data-time="9.57"]');await wait(124,60);
  await p.click('[data-time="9.87"]');await wait(142,60);
  await p.locator('#seek').press('End');await wait(299,60);
  await p.locator('#seek').press('Home');await wait(0,60);
  await p.click('[data-time="8.25"]');await wait(45,60);
  await choose('walk');await wait(495,60);
  await choose('run-a');await wait(45,60);
  assert.equal(await p.textContent('#labelA'),'기존 A · 100%');
  assert.equal(await p.textContent('#labelB'),'조정한 A · 110%');
  await layout('a');assert.match(await p.getAttribute('#live','href'),/tour=walk&t=8\.250&review=run-a&run=original/);
  await layout('b');assert.doesNotMatch(await p.getAttribute('#live','href'),/camera=body|run=original/);
  await layout('both');await p.click('[data-time="9.6"]');await wait(126,60);await shot('tempo');
  await testSize(390,844);await shot('tempo-phone');
  await testSize(320,568);await shot('tempo-small');
  await testSize(1440,900);await choose('run');await wait(126,60);
  await choose('run-a');await wait(126,60);
  await choose('walk');await wait(576,60);
  await p.locator('#seek').press('End');await wait(1079,60);
  await p.locator('#seek').press('Home');await wait(0,60);
  base.searchParams.set('view','light');base.searchParams.set('t','22.7');
  await p.goto(base.href,{waitUntil:'domcontentloaded'});await wait(681,30);
  base.searchParams.set('view','run-a');base.searchParams.set('t','8.25');
  await p.goto(base.href,{waitUntil:'domcontentloaded'});await wait(45,60);
  await p.click('#play');
  await p.waitForFunction(()=>{
    const v=document.getElementById('film');
    return v.ended&&v.paused&&v.currentTime===v.duration&&v.duration===5;
  });
  assert.equal(await p.inputValue('#seek'),'299');
  assert.equal(await p.textContent('#clock'),'12.48');
  assert.deepEqual(errors,[]);console.log('Six comparisons, both sprint clocks, exact seek, 60/30 fps, dual view, slider, portrait and no autoplay OK');
}finally{if(errors.length)console.log(errors);await b.close()}
