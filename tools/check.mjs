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
  for(const number of [6,7,8,9,10,11,1]){
    await desktop.keyboard.press(number===11?'-':String(number%10));
    assert.equal(await desktop.textContent('#spot'),STOPS[number-1].name);
  }
  await desktop.keyboard.press('9');
  await desktop.waitForTimeout(220);
  await desktop.keyboard.press('e');
  assert.ok(!(await desktop.locator('#toast').evaluate(el=>el.classList.contains('show'))),
    'The puddle at stop 9 must receive the keyboard gesture');
  await desktop.keyboard.press('0');
  await desktop.waitForTimeout(180);
  await desktop.keyboard.press('e');
  assert.match(await desktop.textContent('#toast'),/물웅덩이/);
  await desktop.keyboard.press('1');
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
  for(let i=1;i<=8;i++){
    await desktop.keyboard.press('KeyN');
    assert.equal(await desktop.inputValue('#stage'),String(i%8));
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
  await desktop.waitForFunction(()=>document.getElementById('scrub').value==='32');
  await desktop.waitForSelector('#playPause[aria-label="재생"]');
  await desktop.click('#playPause');
  await desktop.waitForFunction(()=>+document.getElementById('scrub').value<2);
  await desktop.click('#tourExit');
  await desktop.waitForSelector('body[data-mode=home]');
  console.log('Desktop navigation, '+(locked?'pointer lock':'drag fallback')+', switches, sound, photo, tour and replay OK');
  await desktop.close();

  const mobile=await browser.newPage({viewport:{width:393,height:851},isMobile:true,hasTouch:true});
  observe(mobile);await home(mobile);
  assert.ok(await mobile.evaluate(()=>document.body.scrollWidth<=innerWidth));
  await mobile.keyboard.press('9');
  await mobile.tap('#explore');await mobile.waitForSelector('#stick',{state:'visible'});
  await mobile.waitForTimeout(250);
  await mobile.touchscreen.tap(196,425);
  assert.ok(!(await mobile.locator('#toast').evaluate(el=>el.classList.contains('show'))),
    'Tapping a puddle on touch devices should disturb the water');
  await mobile.keyboard.press('1');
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
    for(let stage=1;stage<=7;stage++){
      pose(...home,{stage});
      layers.push(measure().mean);
    }
    pose(...home,{stage:5,wetness:0});
    const empty=measure().mean;
    // The upper middle of this frame is in full structural shadow. Earlier
    // sub-pixel bevels leaked pinpoints of daylight into it at oblique angles.
    for(let j=0;j<20;j++)pose([1.263,-.207,-6.947],[-.131,-1.54,-5.896],{stage:6,fov:61,time:11.42});
    measure();
    let leaks=0,tested=0;
    for(let y=Math.ceil(.79*h);y<.925*h;y++)for(let x=Math.ceil(.335*w);x<.70*w;x++){
      if(pixels[4*(x+y*w)]>80)leaks++;
      tested++;
    }
    const shadowLeaks=leaks/tested;
    const solar=[];
    // Stay pointed at the astronomical sun. A masonry pier, or switching off
    // camera effects, must extinguish the glare even while its centre is on screen.
    for(const [z,optics] of [[-10,true],[-10,false],[-6.42,true],[-9.44,true],[-10,true]]){
      const samples=[];
      for(let j=0;j<16;j++){
        pose([-.4,.02,z],[-9,1.84,z-3.5],{optics,time:14+j/60});
        const pixel=new Uint16Array(4);
        engine.renderer.readRenderTargetPixels(engine.uniforms.meter.value.renderTarget,0,0,1,1,pixel);
        samples.push(pixel[2]);
      }
      // Positive binary16 values in the meter's blue channel.
      const decode=v=>v===0?0:(1+(v&1023)/1024)*2**((v>>10)-15);
      solar.push([decode(Math.min(...samples)),decode(Math.max(...samples))]);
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
    function fractionChanged(other,reference=flat) {
      let shifted=0;
      for(let k=0;k<reference.length;k+=4){
        if(Math.abs(reference[k]-other[k])+Math.abs(reference[k+1]-other[k+1])+Math.abs(reference[k+2]-other[k+2])>7)shifted++;
      }
      return shifted/(w*h);
    }
    const wallStats={dims,shifted:fractionChanged(raised),control:fractionChanged(repeat)};
    // Compare the very same pose, waterline, jitter and sun. The only moving
    // contribution in the second pair is a fresh footfall at the drip site.
    const near=[[-1.093,-.687,4.385],[-2.223,-1.437,3.71]];
    const wash=[[15.253,.941,-6.367],[14.817,.104,-9.422]];
    function waterFrame(where,extra={}){
      engine.resize(w,h,2,1);
      pose(...where,{fov:60,time:11.42,optics:false,...extra});
      measure();
      return pixels.slice();
    }
    const still=waterFrame(near),repeatStill=waterFrame(near);
    const off=waterFrame(near,{useMirror:false});
    const noWater=waterFrame(near,{wetness:0});
    const dryAgain=waterFrame(near,{wetness:0,useMirror:false});
    const shower=waterFrame(wash),noShower=waterFrame(wash,{useMirror:false});
    engine.splash(-2.13,-1.62,3.8,11.13);
    const step=waterFrame(near);
    engine.clearSplashes();
    const clear=waterFrame(near);
    const aimHit=engine.disturb();
    const moved=waterFrame(near,{time:11.75});
    engine.clearSplashes();
    const noHit=waterFrame(near,{time:11.75});
    waterFrame(near,{wetness:0});
    const dryHit=engine.disturb();
    waterFrame([[2.522,1.623,-14.36],[2.161,1.474,-15.26]]);
    const wallHit=engine.disturb();
    const fill=[0,.5,1,1.5,2].map(wetness=>{
      const mask=waterFrame(near,{stage:5,wetness});
      let water=0;
      for(let i=2;i<mask.length;i+=4)water+=mask[i];
      return water/(w*h*255);
    });
    const floorStats={
      dims:[u.floorMap.value.image.width,u.floorMap.value.image.depth],
      drops:u.emitters.value.length,fragments:window.study.world.scatterStats.count,fill,
      reflection:fractionChanged(off,still),shower:fractionChanged(noShower,shower),
      aimHit,dryHit,wallHit,manual:fractionChanged(moved,noHit),
      splash:fractionChanged(step,still),clear:fractionChanged(clear,still),
      repeat:fractionChanged(repeatStill,still),dry:fractionChanged(dryAgain,noWater)
    };
    // Lock the clock and camera. Measure temporal variation across the sunlit
    // strip on the deck below the steps, then move the camera by one cm.
    engine.resize(1280,720,2,1);
    const width=560,height=330,n=width*height;
    const readout=new Uint8Array(n*4);
    const means=new Float32Array(n),squares=new Float32Array(n);
    const draw=(dx=0)=>pose([6.3+dx,1.627,11.85],[7.33+dx,1.09,2.34],{time:12.451,fov:66});
    for(let j=0;j<32;j++)draw();
    for(let j=0;j<32;j++){
      draw();
      gl.readPixels(628,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,readout);
      for(let i=0;i<n;i++){
        const luma=.2126*readout[i*4]+.7152*readout[i*4+1]+.0722*readout[i*4+2];
        means[i]+=luma/32;
        squares[i]+=luma*luma/32;
      }
    }
    const stdev=squares.map((m,i)=>Math.sqrt(Math.max(0,m-means[i]**2))).sort();
    const flicker={mean:stdev.reduce((a,b)=>a+b,0)/n,p99:stdev[Math.floor(n*.99)],still:u.steadyFrames.value};
    draw(.01);
    flicker.moving=u.steadyFrames.value;
    return {tests,layers,empty,solar,shadowLeaks,mini,maxi,black,wallStats,floorStats,flicker,gl:gl.getError()};
  });
  console.log('Luminance and rendering checks',stats);
  assert.equal(stats.gl,0);
  assert.deepEqual(stats.wallStats.dims,[2048,6,15]);
  assert.ok(stats.wallStats.control<.001,'The same wall pass should be repeatable');
  assert.ok(stats.wallStats.shifted>.04,'Missing height-dependent wall relief');
  const floor=stats.floorStats;
  assert.deepEqual(floor.dims,[2048,7]);
  assert.equal(floor.drops,15);
  assert.ok(floor.fragments>150000);
  assert.ok(floor.repeat<.001 && floor.clear<.001 && floor.dry<.001);
  assert.ok(floor.reflection>.1 && floor.shower>.018,'Both mirror cameras must affect visible water');
  assert.ok(floor.splash>.003,'A local disturbance must bend the reflected window');
  assert.ok(floor.aimHit && !floor.dryHit && !floor.wallHit && floor.manual>.001,
    'Screen-space water picking must respect visible depth');
  assert.equal(floor.fill[0],0);
  assert.ok(floor.fill.slice(1).every((v,i)=>v>floor.fill[i]));
  assert.equal(stats.layers.length,7);
  assert.equal(new Set(stats.layers.map(x=>x.toFixed(1))).size,stats.layers.length);
  assert.ok(stats.layers.every(x=>x>.1&&x<251));
  assert.equal(stats.empty,0);
  assert.ok(stats.flicker.still>=16 && stats.flicker.moving===0,'Camera history not released after movement');
  assert.ok(stats.flicker.mean<.65 && stats.flicker.p99<4.5,'Unstable light below the staircase');
  assert.ok(stats.shadowLeaks<.002,'Light leaking through narrow tile bevels');
  assert.ok(stats.solar[0][0]>.94 && stats.solar[4][1]>.94,'Unobstructed sun is invisible');
  assert.equal(stats.solar[1][1],0,'Disabling lens effects did not suppress the flare');
  assert.equal(stats.solar[2][1],0,'Sun leaks through the west pier');
  assert.ok(stats.solar[3][0]>.7 && stats.solar[3][1]<.91,'West glass must attenuate light through the lens');
  assert.ok(stats.mini>10 && stats.maxi<221 && stats.black<.84);
  assert.ok(stats.tests.base-stats.tests.noBounce>.75);
  assert.ok(stats.tests.base-stats.tests.noFog>1);
  assert.ok(Math.abs(stats.tests.dry-stats.tests.base)>.04);
  assert.ok(stats.tests.torch>stats.tests.base);
  assert.ok(stats.tests.comparison>stats.tests.noBounce && stats.tests.comparison<stats.tests.base);
  assert.deepEqual(errors,[]);
  console.log('64 views, 7 render passes, solar visibility, frame stability, puddles and lighting comparisons OK. No console errors or network requests.');
}finally{
  if(errors.length)console.error(errors);
  await browser.close();
}
