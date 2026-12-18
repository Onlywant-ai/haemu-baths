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
const files=[];
p.on('request',r=>{
  const name=new URL(r.url()).pathname.split('/').at(-1);
  if(name.endsWith('.mp4'))files.push(name);
});
const single=async file=>{
  assert.equal(await p.getAttribute('#display','data-layout'),'single');
  for(const id of ['layouts','boundary','left','right','notes'])assert.ok(await p.isHidden('#'+id),id);
  assert.equal((await p.getAttribute('#film','src')).split('?')[0],file);
  assert.doesNotMatch(await p.getAttribute('#live','href'),/camera=|run=|review=run/);
  for(const k of ['2','1','0'])await p.keyboard.press(k);
  assert.equal(await p.getAttribute('#display','data-layout'),'single');
  assert.ok(await p.locator('#screen').evaluate(c=>c.width*9===c.height*16));
};
async function visit(view,t=null,layout=null){
  const u=new URL(base);
  u.searchParams.set('view',view);
  if(t!==null)u.searchParams.set('t',t);
  if(layout)u.searchParams.set('layout',layout);
  await p.goto(u.href,{waitUntil:'domcontentloaded'});
}
try{
  await visit('run-a',9.6,'b');await wait(576,60);
  await single('classic-18s.mp4');
  assert.deepEqual(await p.locator('[data-case]').evaluateAll(xs=>xs.map(x=>x.dataset.case)),['walk','tour','light','hall']);
  assert.equal(await p.textContent('#clock'),'09.60');
  assert.equal(await p.locator('#marks button').count(),6);
  assert.match(await p.getAttribute('#live','href'),/tour=walk&t=9\.600/);
  await shot('walk');
  await p.click('#forward');await wait(577,60);await p.click('#back');await wait(576,60);
  await p.click('[data-time="8.25"]');await wait(495,60);
  await p.click('#speed');await p.click('#play');
  await p.waitForFunction(()=>document.getElementById('film').currentTime>8.9);
  await p.click('#play');assert.ok(await p.locator('#film').evaluate(v=>v.paused&&v.playbackRate===.5&&!v.loop));
  await p.click('#speed');
  await choose('tour');await wait(0,30);await single('haemu-32s.mp4');
  await p.click('[data-time="22.7"]');await wait(681,30);await shot('tour');
  assert.match(await p.getAttribute('#live','href'),/tour=1&t=22\.700/);
  await choose('light');await wait(681,30);
  await shot('light');
  assert.ok(await p.isVisible('#layouts')&&await p.isVisible('#notes'));
  await layout('a');const a=await canvas();
  assert.ok((await p.getAttribute('#live','href')).includes('light=first'));
  await layout('b');const other=await canvas();
  assert.ok(!(await p.getAttribute('#live','href')).includes('light=first'));
  assert.ok(a.length>5000&&!a.equals(other));
  await layout('slide');
  await p.locator('#boundary').press('Home');assert.ok((await canvas()).equals(other));
  await p.locator('#boundary').press('End');assert.ok((await canvas()).equals(a));
  await p.locator('#boundary').evaluate(e=>{e.value=50;e.dispatchEvent(new Event('input'));});
  await shot('slide');
  if(base.protocol!=='file:'){
    const query=new URL(p.url()).searchParams;
    assert.equal(query.get('view'),'light');assert.equal(Number(query.get('t')),22.7);
    assert.equal(query.get('layout'),'slide');
  }
  await layout('both');
  for(const [w,h] of [[1220,720],[1024,768],[740,410],[600,800],[430,930],[390,844],[320,568]]){
    await testSize(w,h);
    if([390,320].includes(w))await shot('light-'+w);
  }
  await choose('hall');await wait(681,30);await shot('hall-phone');
  assert.match(await p.getAttribute('#live','href'),/review=hall/);
  await choose('tour');await wait(681,30);await single('haemu-32s.mp4');await shot('tour-phone');
  await choose('walk');await wait(0,60);await single('classic-18s.mp4');
  await p.click('[data-time="9.6"]');await wait(576,60);await shot('walk-small');
  for(const [w,h] of [[390,844],[600,800],[740,410],[1440,900]]){
    await testSize(w,h);if(w===390)await shot('walk-phone');
  }
  await p.locator('#seek').press('End');await wait(1079,60);
  await p.locator('#seek').press('Home');await wait(0,60);
  await visit('run',null,'b');await wait(495,60);await single('classic-18s.mp4');
  await visit('walk',17.3,'slide');await wait(1038,60);await single('classic-18s.mp4');
  await p.click('#play');
  await p.waitForFunction(()=>{
    const v=document.getElementById('film');
    return v.ended&&v.paused&&v.currentTime===v.duration&&v.duration===18;
  });
  assert.equal(await p.inputValue('#seek'),'1079');assert.equal(await p.textContent('#clock'),'17.98');
  await visit('tour',6.8,'b');await wait(204,30);await single('haemu-32s.mp4');
  await visit('light',22.7);await wait(681,30);
  assert.deepEqual([...new Set(files)].sort(),['classic-18s.mp4','compare-hall.mp4','haemu-32s.mp4']);
  assert.deepEqual(errors,[]);
  console.log('Only A films and lighting / hall pairs, legacy links, seek, slider, phone and playback OK');
}finally{if(errors.length)console.log(errors);await b.close()}
