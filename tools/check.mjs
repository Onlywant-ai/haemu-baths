// End-to-end smoke test on the same single file a visitor opens from disk.
import { chromium } from 'playwright-core';
import { STOPS } from '../src/engine/navigation.mjs';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,
  args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=d3d11']});
const url=pathToFileURL(resolve(process.env.HAEMU_FILE||'index.html')).href;
const errors=[];
const observe=page=>{
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('INVALID_'))errors.push(m.text().slice(0,400));});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('External asset '+r.url());});
  page.setDefaultTimeout(45000);
};
async function home(page){
  await page.goto(url);
  await page.waitForSelector('body[data-mode="home"]');
  await page.waitForTimeout(540);
}
try{
  const desktop=await browser.newPage({viewport:{width:1280,height:720}});
  observe(desktop);await home(desktop);
  const mode=()=>desktop.locator('body').getAttribute('data-mode');
  const count=STOPS.length;
  const pad=n=>String(n).padStart(2,'0');
  for(let i=0;i<count;i++){
    await desktop.click('#next');
    const index=(i+1)%count;
    assert.equal(await desktop.textContent('#counter'),pad(index+1)+' / '+pad(count));
    assert.equal(await desktop.textContent('#spot'),STOPS[index].name);
  }
  for(const number of [6,7,1]){
    await desktop.keyboard.press(String(number));
    assert.equal(await desktop.textContent('#spot'),STOPS[number-1].name);
  }
  await desktop.click('#compare');
  assert.equal(await mode(),'compare');
  await desktop.mouse.move(640,360);
  await desktop.mouse.down();
  await desktop.mouse.move(376,360,{steps:8});
  await desktop.mouse.up();
  assert.equal(await desktop.locator('#divider').getAttribute('aria-valuenow'),'29');
  await desktop.keyboard.press('ArrowRight');
  assert.equal(await desktop.locator('#divider').getAttribute('aria-valuenow'),'32');
  await desktop.keyboard.press('KeyB');
  assert.equal(await mode(),'home');
  for(let i=1;i<=6;i++){
    await desktop.keyboard.press('KeyN');
    assert.equal(await desktop.inputValue('#stage'),String(i%6));
  }
  const optics=await desktop.isChecked('#optics');
  await desktop.keyboard.press('KeyL');
  assert.equal(await desktop.isChecked('#optics'),!optics);
  await desktop.keyboard.press('KeyL');
  await desktop.click('#options');
  await desktop.click('#useGI');
  assert.equal(await desktop.isChecked('#useGI'),false);
  await desktop.selectOption('#quality','1');
  await desktop.click('#reset');assert.equal(await desktop.isChecked('#useGI'),true);
  assert.equal(await desktop.inputValue('#quality'),'2');
  const download=desktop.waitForEvent('download');
  await desktop.click('#saveFrame');
  assert.match((await download).suggestedFilename(),/\.png$/);
  await desktop.keyboard.press('Escape');
  await desktop.click('#audio');
  await desktop.waitForSelector('#audio[aria-pressed=true]');
  await desktop.click('#audio');
  await desktop.click('#explore');
  await desktop.waitForTimeout(300);assert.equal(await mode(),'walk');
  const locked=await desktop.evaluate(()=>!!document.pointerLockElement);
  for(const code of ['w','d']){
    await desktop.keyboard.down(code);await desktop.waitForTimeout(220);await desktop.keyboard.up(code);
  }
  for(const hot of ['f','g','v','r','c','4'])await desktop.keyboard.press(hot);
  for(const id of ['useGI','shafts','useMirror'])assert.equal(await desktop.isChecked('#'+id),false);
  assert.equal(await desktop.isChecked('#torchOn'),true);
  await desktop.keyboard.press('Escape');
  await desktop.waitForSelector('body[data-mode=home]');
  await desktop.click('#tour');
  await desktop.waitForTimeout(360);assert.equal(await mode(),'tour');
  await desktop.click('#playPause');
  const playhead=await desktop.inputValue('#scrub');
  await desktop.waitForTimeout(220);
  assert.equal(await desktop.inputValue('#scrub'),playhead);
  await desktop.locator('#scrub').evaluate(e=>{e.value=31.7;e.dispatchEvent(new Event('input'));});
  await desktop.locator('#scrub').focus();
  await desktop.keyboard.press('Space');
  await desktop.waitForSelector('body[data-mode=home]');
  console.log('Desktop navigation, '+(locked?'pointer lock':'drag fallback')+', switches, sound, photo, tour and replay OK');
  await desktop.close();

  const mobile=await browser.newPage({viewport:{width:393,height:851},isMobile:true,hasTouch:true});
  observe(mobile);await home(mobile);
  assert.ok(await mobile.evaluate(()=>document.body.scrollWidth<=innerWidth));
  await mobile.tap('#explore');await mobile.waitForSelector('#stick',{state:'visible'});
  const finger=await mobile.context().newCDPSession(mobile);
  const stick=await mobile.locator('#stick').boundingBox();
  const position=(x,y)=>[{id:1,x:stick.x+stick.width*x,y:stick.y+stick.height*y}];
  await finger.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:position(.5,.5)});
  await finger.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:position(.5,.11)});
  await mobile.waitForTimeout(240);
  assert.ok(await mobile.locator('#stick div').evaluate(el=>el.style.transform.includes('translate')));
  await finger.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await mobile.waitForTimeout(140);
  assert.ok(await mobile.locator('#stick div').evaluate(el=>el.style.transform===''));
  await mobile.tap('#flash');assert.equal(await mobile.isChecked('#torchOn'),true);
  await mobile.tap('#quit');
  await mobile.click('#options');
  assert.ok(await mobile.locator('#panel').evaluate(el=>el.scrollWidth===el.clientWidth));
  await mobile.close();
  console.log('Touch input, mobile layout and settings OK');

  const scene=await browser.newPage({viewport:{width:960,height:540}});
  observe(scene);
  await scene.goto(url+'?test=1');
  await scene.waitForFunction(()=>window.study);
  const stats=await scene.evaluate(()=>{
    const {engine,pose,tour}=window.study;
    const gl=engine.renderer.getContext();
    const {width:w,height:h}=gl.canvas;
    const pixels=new Uint8Array(w*h*4);
    function measure(){
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      let sum=0,black=0,bright=0;
      for(let i=0;i<pixels.length;i+=4){
        const y=pixels[i]*.23+pixels[i+1]*.67+pixels[i+2]*.1;
        sum+=y;if(y<9)black++;if(y>240)bright++;
      }
      return {mean:sum/(w*h),black:black/(w*h),bright:bright/(w*h)};
    }
    const tests={};
    const home=[[1.24,1.68,12.46],[-1.08,-.69,.4]];
    for(const [name,opts] of Object.entries({
      base:{},noBounce:{useGI:false},noFog:{shafts:false},dry:{useMirror:false},torch:{torchOn:true}
    })){
      for(let i=0;i<6;i++)pose(...home,opts);
      tests[name]=measure().mean;
    }
    for(let j=0;j<8;j++)pose(...home,{divider:.5});
    tests.comparison=measure().mean;
    const layers=[];
    for(let stage=1;stage<=5;stage++){
      pose(...home,{stage});
      layers.push(measure().mean);
    }
    pose(...home,{stage:5,wetness:0});
    const empty=measure().mean;
    const solar=[];
    for(const optics of [true,false]){
      for(let j=0;j<10;j++)pose([-.4,.02,-10],[-9,1.84,-13.5],{optics});
      const pixel=new Uint16Array(4);
      engine.renderer.readRenderTargetPixels(engine.uniforms.meter.value.renderTarget,0,0,1,1,pixel);
      solar.push(pixel[2]);
    }
    let maxi=0,mini=255,black=0;
    for(let j=0;j<64;j++){
      tour(j*.5);
      const a=measure();
      maxi=Math.max(maxi,a.mean);mini=Math.min(mini,a.mean);black=Math.max(black,a.black);
    }
    // Inspect the actual fragment output. A shader that merely loads the height
    // channels without applying parallax must not pass this test.
    const u=engine.uniforms;
    const dims=[u.wallMap.value.image.width,u.wallMap.value.image.depth,u.wallMarks.value.image.depth];
    const plaster=[[10.69,4.576,6.488],[11.4,4.582,6.853]];
    function wallFrame(active){
      // Start both sides of the test with the same subpixel sample and an
      // empty TAA history. Reusing the flat frame would hide most differences.
      engine.resize(w,h,2,1);
      u.wallRelief.value=active;
      pose(...plaster,{stage:1,fov:68,time:11});
      measure();
      return pixels.slice();
    }
    const flat=wallFrame(false),raised=wallFrame(true),repeat=wallFrame(false);
    function fractionChanged(other) {
      let shifted=0;
      for(let k=0;k<flat.length;k+=4){
        if(Math.abs(flat[k]-other[k])+Math.abs(flat[k+1]-other[k+1])+Math.abs(flat[k+2]-other[k+2])>7)shifted++;
      }
      return shifted/(w*h);
    }
    const wallStats={dims,shifted:fractionChanged(raised),control:fractionChanged(repeat)};
    return {tests,layers,empty,solar,mini,maxi,black,wallStats,gl:gl.getError()};
  });
  console.log('Luminance and rendering checks',stats);
  assert.equal(stats.gl,0);
  assert.deepEqual(stats.wallStats.dims,[2048,6,15]);
  assert.ok(stats.wallStats.control<.001,'The same wall pass should be repeatable');
  assert.ok(stats.wallStats.shifted>.04,'Missing height-dependent wall relief');
  assert.equal(new Set(stats.layers.map(x=>x.toFixed(1))).size,5);
  assert.ok(stats.layers.every(x=>x>.1&&x<251));
  assert.equal(stats.empty,0);
  assert.ok(stats.solar[0]>0&&stats.solar[1]===0);
  assert.ok(stats.mini>10 && stats.maxi<221 && stats.black<.84);
  assert.ok(stats.tests.base-stats.tests.noBounce>.75);
  assert.ok(stats.tests.base-stats.tests.noFog>1);
  assert.ok(Math.abs(stats.tests.dry-stats.tests.base)>.04);
  assert.ok(stats.tests.torch>stats.tests.base);
  assert.ok(stats.tests.comparison>stats.tests.noBounce && stats.tests.comparison<stats.tests.base);
  assert.deepEqual(errors,[]);
  console.log('64 views, 5 render passes, solar visibility, puddles and lighting comparisons OK. No console errors or network requests.');
}finally{
  if(errors.length)console.error(errors);
  await browser.close();
}
