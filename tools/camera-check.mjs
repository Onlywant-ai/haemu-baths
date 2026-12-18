// Browser checks for the built project. Exercise the real framebuffer and UI.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdirSync} from 'node:fs';
import {sensorUV} from '../src/engine/lens.mjs';

const source=pathToFileURL(resolve(process.env.HAEMU_FILE||'index.html')).href;
const output=process.env.HAEMU_QA;
if(output)mkdirSync(output,{recursive:true});
const shot=(page,name)=>output&&page.screenshot({path:output+'/'+name+'.jpg',quality:91});
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,
  args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=d3d11','--disable-background-timer-throttling']});
const errors=[];
const open=async(params='',opts={})=>{
  const page=await browser.newPage({viewport:{width:1280,height:720},offline:true,...opts});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,320));});
  page.setDefaultTimeout(50000);
  // Exercise B's preserved capture shader in test mode and A in all live views.
  await page.goto(source+params+(params.includes('test=1')?'&capture=body':''));
  await page.waitForSelector('body:not([data-mode=loading])');
  return page;
};
try{
  const page=await open('?test=1');
  const stats=await page.evaluate(()=>{
    const {pose,engine,tour}=window.study;
    const {renderer,uniforms:u}=engine;
    const gl=renderer.getContext(),w=960,h=540;
    const read=()=>{
      const b=new Uint8Array(w*h*4);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,b);
      return b;
    };
    function testFrame(move,blur,optics=true,cut=false){
      engine.resize(w,h,2,1);
      const p=[6.08,1.655,8.122];
      for(let n=0;n<=4;n++){
        const a=.58+(move?(n-4)*.031:0);
        pose(p,[p[0]-Math.sin(a),p[1]-.093,p[2]-Math.cos(a)],
          {time:5+n/60,fov:64,motionBlur:blur,optics,cut:cut&&n===4});
      }
      return read();
    }
    function diff(a,b){
      let d=0,k=0;
      for(let i=0;i<a.length;i+=4){const g=Math.abs(a[i+1]-b[i+1]);if(g>4)d++;k+=g;}
      return {fraction:d/(w*h),mean:k/(w*h)};
    }
    const sharp=testFrame(false,0),steady=testFrame(false,1);
    const noBlur=testFrame(true,0),motion=testFrame(true,1);
    const pans=u.sensorTime.value.toArray();
    const cut=diff(testFrame(true,1,true,true),testFrame(true,0,true,true));
    const raw=testFrame(false,0,false);
    const gate=b=>[0,w-1,w*(h-1),w*h-1].map(i=>b[i*4+1]);
    const still=diff(sharp,steady),moving=diff(noBlur,motion),lens=diff(sharp,raw);
    const gateOn=gate(sharp),gateOff=gate(raw);
    tour(1.25);tour(1.27);
    const baseline=u.sensorTime.value.toArray().slice(0,2); // Actual readout and shutter, excluding their caps.
    const optIn={motionBlur:1};
    tour(1.32,optIn);tour(1.34,optIn);
    const advancing=u.sensorTime.value.y;
    tour(1.34,optIn);const frozen=u.sensorTime.value.y;
    tour(1.23,optIn);const backward=u.sensorTime.value.y;
    tour(5.19,optIn);tour(5.21,optIn);const shot=u.sensorTime.value.y;
    tour(9.2,{oneTake:true});const a=engine.camera.matrixWorld.toArray();
    tour(12.06,{oneTake:true});tour(9.2,{oneTake:true});
    const b=engine.camera.matrixWorld.toArray();
    const lateral=[];
    for(const oneTake of [true,false]){
      const roll=[];
      for(const k of [undefined,0,1,.4]){
        tour(2.97,{oneTake,lateral:k});
        roll.push(engine.camera.rotation.z);
      }
      lateral.push(roll);
    }
    tour(10);for(let i=0;i<20;i++)tour(10);
    const stillFrames=u.steadyFrames.value;
    engine.camera.rotation.z+=.012;engine.render(10.01);
    const rolling=u.steadyFrames.value;
    return {baseline,lateral,still,moving,lens,gateOn,gateOff,pans,cut,advancing,frozen,backward,shot,
      seek:a.every((v,i)=>Math.abs(v-b[i])<1e-10),stillFrames,rolling,gl:gl.getError()};
  });
  console.log('Frame comparison',stats);
  assert.equal(stats.gl,0);
  assert.deepEqual(stats.baseline,[0,0]);
  for(const [normal,zero,full,custom] of stats.lateral){
    assert.ok(Math.abs(full)>.03&&zero===0);
    assert.ok(normal===0&&Math.abs(custom-.4*full)<1e-9);
  }
  assert.ok(stats.still.mean<.01&&stats.cut.mean<.01,'Ghosting at rest or across a cut');
  assert.ok(stats.moving.fraction>.10&&stats.moving.mean>2,'Motion integration did not alter the fast pan');
  assert.ok(stats.lens.fraction>.26&&Math.max(...stats.gateOn)<2&&Math.max(...stats.gateOff)>15);
  assert.ok(stats.pans[0]>0&&stats.pans[1]>0&&stats.advancing>0&&stats.seek);
  assert.equal(stats.frozen+stats.backward+stats.shot+stats.rolling,0);
  assert.ok(stats.stillFrames>15);
  // Project each impact back into the jittered depth pass. Its pixel must
  // match the visible sensor ray even under rolling shutter, on both axes.
  for(const [width,height,quality] of [[960,540,2],[430,844,0]]){
    const {hits,w,h,matrix,readout,gate,gl}=await page.evaluate(({width,height,quality})=>{
      const {pose,engine}=window.study;
      engine.resize(width,height,quality,quality===0?1/.72:1);
      const u=engine.uniforms,p=[-1.093,-.687,4.385];
      for(let i=0;i<4;i++)pose(p,[-2.223+(i-3)*.059,-1.437,3.71],{time:7+i/60,fov:60,motionBlur:1});
      const [w,h]=u.resolution.value.toArray(),hits=[];
      for(const x of [.11,.31,.5,.69,.89])for(const y of [.25,.45,.65,.82]){
        engine.clearSplashes();
        if(!engine.disturb(x,y))continue;
        const step=u.stepsInWater.value[0];
        const q=engine.camera.position.clone().set(step.x,step.z+u.levelY.value,step.y).applyMatrix4(u.rasterVP.value);
        hits.push({x,y,u:q.x*.5+.5,v:q.y*.5+.5});
      }
      const gl=engine.renderer.getContext(),pixel=new Uint8Array(4);
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      return {hits,w,h,matrix:u.turnVP.value.toArray(),readout:u.sensorTime.value.x,gate:pixel[1],gl:gl.getError()};
    },{width,height,quality});
    const residuals=hits.map(({x,y,u,v})=>{
      const [a,b]=sensorUV(x,y,w,h,true,{elements:matrix},readout);
      return Math.max(Math.abs(a-u)*w,Math.abs(b-v)*h);
    });
    console.log('Water pick',w,h,hits.length,Math.max(...residuals),'px');
    assert.ok(readout>0&&hits.length>=3&&gate<2&&gl===0);
    assert.ok(residuals.every(v=>v<=.501),'Incorrect point on distorted water');
  }
  await page.close();
  const ui=await open();
  await ui.waitForTimeout(550);
  await shot(ui,'home');
  await ui.click('#options');await ui.waitForTimeout(360);await shot(ui,'panel');
  assert.equal(await ui.inputValue('#lateral'),'100');
  for(const k of ['sway','lateral','motionBlur']){
    await ui.locator('#'+k).evaluate(e=>{e.value=45;e.dispatchEvent(new Event('input'));});
    assert.equal(await ui.textContent('#'+k+'Level'),'45%');
  }
  await ui.keyboard.press('Escape');
  for(const [code,id] of [['j','sway'],['u','lateral'],['k','motionBlur']]){
    await ui.keyboard.press(code);assert.equal(await ui.inputValue('#'+id),'0');
    await ui.keyboard.press(code);assert.equal(await ui.inputValue('#'+id),'45');
  }
  await ui.click('#take');
  await ui.waitForSelector('body[data-mode=tour] #playPause');
  assert.equal(await ui.getAttribute('#scrub','max'),'18');
  await ui.click('#playPause');
  await ui.click('#tourSound');await ui.waitForSelector('#tourSound[aria-pressed=true]');
  await ui.locator('#scrub').evaluate(e=>{e.value=12.4;e.dispatchEvent(new Event('input'));});
  await ui.waitForFunction(()=>document.getElementById('tourTime').textContent==='12 / 18');
  await shot(ui,'take');
  await ui.keyboard.down('w');await ui.waitForSelector('body[data-mode=walk]');await ui.keyboard.up('w');
  await ui.keyboard.press('Escape');await ui.waitForSelector('body[data-mode=home]');
  await ui.keyboard.press('y');await ui.waitForSelector('body[data-mode=tour] #playPause');
  await ui.click('#tourOptions');await ui.click('#reset');
  assert.equal(await ui.inputValue('#motionBlur'),'100');
  assert.equal(await ui.inputValue('#lateral'),'100');
  assert.equal(await ui.inputValue('#sway'),'100');
  await ui.keyboard.press('Escape');
  await ui.keyboard.press('k');assert.equal(await ui.inputValue('#motionBlur'),'0');
  await ui.keyboard.press('k');assert.equal(await ui.inputValue('#motionBlur'),'100');
  await ui.keyboard.press('u');
  assert.equal(await ui.inputValue('#lateral'),'0');
  assert.equal(await ui.inputValue('#sway'),'100');
  await ui.keyboard.press('t');assert.equal(await ui.getAttribute('#scrub','max'),'32');
  await ui.keyboard.press('u');
  assert.equal(await ui.inputValue('#lateral'),'100');
  await ui.keyboard.press('y');assert.equal(await ui.getAttribute('#scrub','max'),'18');
  await ui.keyboard.press('y');await ui.waitForSelector('body[data-mode=home]');
  for(const [width,height] of [[1920,1080],[910,690],[711,510],[696,390],[620,380],[480,822],[390,844],[320,640]]){
    await ui.setViewportSize({width,height});
    const ok=await ui.evaluate(()=>{
      const b=id=>document.getElementById(id).getBoundingClientRect();
      const row=b('take'),places=b('locations');
      return row.right<innerWidth&&row.left>=0&&row.bottom<=innerHeight&&
        (row.bottom<=places.top||row.right<=places.left||row.top>=places.bottom||row.left>=places.right);
    });
    assert.ok(ok,'Overlapping controls at '+width+'x'+height);
    if(output&&(width===320||width===696)){
      await ui.waitForTimeout(470);
      await shot(ui,'home-'+width);
    }
  }
  await ui.close();
  for(const query of ['?tour=body','?tour=1&comfort=1']){
    const linked=await open(query);
    await linked.waitForSelector('body[data-mode=tour] #playPause[aria-label="재생"]');
    await linked.waitForTimeout(460);
    assert.equal(await linked.inputValue('#scrub'),'0');
    assert.equal(await linked.inputValue('#sway'),query.includes('comfort')?'0':'100');
    assert.equal(await linked.isChecked('#optics'),!query.includes('comfort'));
    for(const id of ['motionBlur','lateral'])assert.equal(await linked.inputValue('#'+id),query.includes('comfort')?'0':'100');
    await linked.close();
  }
  const phone=await open('?tour=body',{isMobile:true,hasTouch:true,reducedMotion:'reduce',viewport:{width:390,height:844}});
  await phone.waitForSelector('body[data-mode=tour] #playPause[aria-label="재생"]');
  await phone.waitForTimeout(630);
  await shot(phone,'reduced');
  assert.equal(await phone.inputValue('#scrub'),'0');
  await phone.tap('#tourOptions');
  for(const id of ['sway','lateral','motionBlur'])assert.equal(await phone.inputValue('#'+id),'0');
  assert.equal(await phone.isChecked('#optics'),false);
  await shot(phone,'mobile-panel');
  await phone.tap('#shut');
  await phone.locator('#scrub').evaluate(e=>{e.value=9.6;e.dispatchEvent(new Event('input'));});
  await phone.waitForFunction(()=>document.getElementById('tourTime').textContent==='09 / 18');
  await phone.tap('#tourWalk');await phone.waitForSelector('#stick');
  const pad=await phone.locator('#stick').boundingBox();
  const finger=await phone.context().newCDPSession(phone);
  const move=(type,y)=>finger.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[
    {id:42,x:pad.x+pad.width/2,y:pad.y+pad.height*y}]});
  await move('touchStart',.5);await move('touchMove',.12);
  assert.equal(await phone.locator('#stick.run').count(),0);
  await move('touchMove',-.1);await phone.waitForSelector('#stick.run');
  await move('touchEnd',0);await phone.waitForSelector('#stick.run',{state:'detached'});
  await phone.close();
  assert.deepEqual(errors,[]);
  console.log('Lens, shutter, replay, desktop and touch camera controls OK');
}finally{
  if(errors.length)console.log(errors);
  await browser.close();
}
