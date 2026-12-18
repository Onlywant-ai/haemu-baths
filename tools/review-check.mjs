// Verify the comparison offline, or pass the deployed camera.html URL.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const url=new URL(process.argv[2]||pathToFileURL(resolve('preview/camera.html')));
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true});
const errors=[];
try{
  const page=await browser.newPage({viewport:{width:1440,height:900},offline:url.protocol==='file:'});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,360));});
  page.setDefaultTimeout(75000);
  const clock=()=>page.locator('#film').evaluate(v=>({t:v.currentTime,w:v.videoWidth,h:v.videoHeight,
    paused:v.paused,rate:v.playbackRate,sound:!v.muted,duration:v.duration}));
  async function frame(n){
    await page.waitForFunction(n=>{
      const v=document.querySelector('#film');
      return !v.seeking&&v.readyState>=2&&Math.abs(v.currentTime-(n+.5)/60)<.009&&
        Number(document.getElementById('seek').value)===n;
    },n);
  }
  url.searchParams.delete('t');
  await page.goto(url.href,{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#loading',{state:'hidden'});
  assert.ok(await page.locator('#film').evaluate(v=>v.paused&&v.currentTime<.02&&!v.loop));
  assert.equal(await page.inputValue('#boundary'),'0');
  url.searchParams.set('t','2.97');
  await page.goto(url.href,{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#loading',{state:'hidden'});await frame(178);
  const meta=await clock();
  assert.ok(meta.paused&&meta.w===1920&&meta.h===1080&&Math.abs(meta.duration-18)<.05);
  assert.equal(await page.inputValue('#metric'),'yawRate');
  assert.ok(parseFloat(await page.textContent('#oldRoll'))>50);
  assert.equal(await page.textContent('#newRoll'),'0°/s');
  await page.selectOption('#metric','roll');
  assert.equal(await page.textContent('#oldRoll'),'+0.8°');
  assert.equal(await page.textContent('#newRoll'),'0.0°');
  assert.equal(await page.textContent('#foot'),'위 24걸음 · 아래 24걸음');
  // The upper and lower ticks point in opposite directions. Compare time and
  // length, retaining the distinction between wet and dry contacts.
  const ticks=async selector=>[...(await page.getAttribute(selector,'d')).matchAll(/M([\d.]+) \d+v(-?\d+)/g)]
    .map(([,x,len])=>[Number(x),Math.abs(Number(len))]);
  const oldSteps=await ticks('#oldSteps');
  assert.equal(oldSteps.length,24);
  assert.equal(oldSteps.filter(([,len])=>len===10).length,10);
  assert.deepEqual(oldSteps,await ticks('#newSteps'));
  const read=async key=>{
    await page.locator('#boundary').focus();
    await page.keyboard.press(key);
    // The composited screen can be cross-origin when opened with file://.
    // Compare the visual output through the same browser screenshot API.
    return page.locator('#screen').screenshot({type:'png',style:'.seam,.badge{visibility:hidden!important} #display:has(:focus-visible){outline:none!important}'});
  };
  const full=await read('End'),last=await read('Home');
  assert.ok(!full.equals(last)&&full.length>10000&&last.length>10000);
  await page.click('[data-pair="0,3"]');
  const first=await read('End');
  assert.ok(!first.equals(full)&&!first.equals(last));
  assert.ok((await read('Home')).equals(last));
  assert.equal(await page.textContent('#oldRoll'),'+0.1°');
  assert.equal(await page.textContent('#foot'),'위 29걸음 · 아래 24걸음');
  await page.click('[data-pair="0,1"]');
  const moving=await read('Home');
  assert.ok(!moving.equals(first)&&!moving.equals(last)&&!moving.equals(full));
  assert.ok((await read('End')).equals(first));
  await page.click('[data-pair="1,3"]');
  assert.equal(await page.getAttribute('#oldTrace','d'),await page.getAttribute('#newTrace','d'));
  assert.ok((await read('End')).equals(moving));
  assert.ok((await read('Home')).equals(last));
  await page.click('[data-pair="2,3"]');
  assert.ok((await read('End')).equals(full));
  await page.click('#forward');await frame(179);
  await page.click('#back');await frame(178);
  await page.click('#speed');assert.equal((await clock()).rate,.5);
  await page.click('#sound');assert.equal((await clock()).sound,true);
  await page.click('#sound');
  await page.click('#play');
  await page.waitForFunction(()=>document.getElementById('film').currentTime>3.13);
  await page.click('#play');assert.ok((await clock()).paused);
  const marks=await page.locator('#marks button').evaluateAll(b=>b.map(el=>+el.dataset.frame));
  assert.equal(marks.length,6);
  for(const n of marks){
    await page.click('[data-frame="'+n+'"]');await frame(n);
    assert.ok((await clock()).paused);
  }
  const focus=page.locator('#timeGraph');
  await focus.focus();await page.keyboard.press('End');await frame(1079);
  await page.keyboard.press('Home');await frame(0);
  for(const [width,height] of [[1440,900],[1280,720],[1024,768],[940,800],[844,390],[430,932],[390,844],[320,640]]){
    await page.setViewportSize({width,height});
    const clean=await page.evaluate(()=>{
      const get=s=>document.querySelector(s).getBoundingClientRect();
      const p=get('#display');
      return document.documentElement.scrollWidth<=innerWidth&&Math.abs(p.width/p.height-16/9)<.01&&
        get('#seek').width>26&&get('#boundary').height>130&&get('#marks button').width>190;
    });
    assert.ok(clean,width+' layout');
  }
  await page.close();
  const mobile=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844},
    offline:url.protocol==='file:',reducedMotion:'reduce'});
  mobile.on('pageerror',e=>errors.push(e.message));
  url.searchParams.delete('t');url.searchParams.set('part','lens');
  await mobile.goto(url.href,{waitUntil:'domcontentloaded'});
  await mobile.waitForSelector('#loading',{state:'hidden',timeout:75000});
  assert.equal(await mobile.getAttribute('[data-pair="1,3"]','aria-pressed'),'true');
  assert.ok(await mobile.locator('#film').evaluate(v=>v.paused&&v.currentTime<.02));
  await mobile.tap('[data-frame="847"]');
  await mobile.waitForFunction(()=>document.querySelector('#clock').textContent==='14.12');
  await mobile.tap('#play');
  await mobile.waitForFunction(()=>document.querySelector('#film').currentTime>14.35);
  await mobile.tap('#play');
  await mobile.close();
  assert.deepEqual(errors,[]);
  console.log('Four matched video views, six times, frame stepping, toggle, sound and touch OK');
}finally{
  if(errors.length)console.log(errors);
  await browser.close();
}
