import {buildWorld} from './scene/world.mjs';
import {inundated} from './scene/bedding.mjs';
import {createEngine} from './engine/renderer.mjs';
import {clamp,STOPS,Walker,validFooting} from './engine/navigation.mjs';
import {BODY} from './engine/bodycam.mjs';
import {tourAt,resumeTour,duration,FOOTFALLS} from './engine/tour.mjs';
import {recordTake,resumeTake,takeAt,takeDuration} from './engine/walk-take.mjs';
import {Sound,createAmbience} from './engine/audio.mjs';

const $=id=>document.getElementById(id);
const canvas=$('view'),body=document.body;
const params=new URLSearchParams(location.search);
const testMode=params.get('test')==='1';
const pad=n=>String(n).padStart(2,'0');
const labels={useGI:'간접광',useMirror:'물 반사',shafts:'빛줄기',torchOn:'손전등',optics:'바디캠 렌즈'};
const levels={sway:'몸 움직임',lateral:'좌우 흔들림',motionBlur:'모션 블러'};
const gains={sway:1,lateral:BODY.lateral,motionBlur:0};
const onLevels={sway:1,lateral:.05,motionBlur:1};
const restore={...onLevels};
const touch=matchMedia('(pointer:coarse)').matches;
const reduced=params.get('comfort')==='1'||matchMedia('(prefers-reduced-motion: reduce)').matches;
const defaults={useGI:true,useMirror:true,shafts:true,torchOn:false,...(reduced?{sway:0,lateral:0,motionBlur:0}:gains),optics:!reduced,ev:0,wetness:1,quality:touch?0:2,stage:0};
const options={...defaults},sound=new Sound();
let mode='loading',resume=false,stop=0,playing=false,playhead=0,t=0,last=0;
let showUntil=0,toastTimer,hintTimer,viewDrag=null,moved=false;
let divider=.5,discontinuity=true,previousShot=-1;
let take=null,oneTake=false,calm=false,walkingFov=64;
const lengthOfTour=()=>oneTake?takeDuration:duration;
const footfalls=()=>oneTake?take.steps:FOOTFALLS;
function poseAt(time,strength,lateral=options.lateral){
  return oneTake?takeAt(take,time,strength,lateral,calm):tourAt(time,strength,calm,lateral);
}
const keys=new Set(),stick={x:0,z:0,run:false};
let world,engine,camera,player;

function fail(error) {
  console.error(error);
  body.dataset.mode='loading';
  $('status').textContent=error.message.includes('WebGL')?
    'WebGL 2를 시작하지 못했습니다. 하드웨어 가속을 켠 최신 Chrome 또는 Edge에서 열어 주세요.':error.message;
  document.querySelector('.loadline').hidden=true;
}
function toast(msg){
  clearTimeout(toastTimer);
  $('toast').textContent=msg;$('toast').classList.add('show');
  toastTimer=setTimeout(()=>$('toast').classList.remove('show'),1850);
}
function hint(msg){
  clearTimeout(hintTimer);
  $('hint').classList.toggle('show',!!msg);$('hint').textContent=msg;
  if(msg)hintTimer=setTimeout(()=>$('hint').classList.remove('show'),4400);
}
function icon(id,name,label,key=''){
  const e=$(id);
  e.querySelector('use').setAttribute('href','#'+name);
  e.title=label+(key?' · '+key:'');e.setAttribute('aria-label',label);
}
function renderTools(){
  for(const k of Object.keys(labels))$(k).checked=options[k];
  for(const k of Object.keys(levels)){
    $(k).value=Math.round(100*options[k]);
    $(k+'Level').textContent=$(k).value+'%';
  }
  $('exposure').value=options.ev;
  $('ev').textContent=(options.ev>0?'+':'')+Number(options.ev).toFixed(2)+' EV';
  $('wetness').value=Math.round(options.wetness*100);
  $('amount').textContent=Math.round(options.wetness*100)+'%';
  $('quality').value=options.quality;
  $('stage').value=options.stage;
  $('flash').setAttribute('aria-pressed',String(options.torchOn));
}
function toggle(k){
  options.stage=0;
  options[k]=!options[k];
  renderTools();
  if(!$('panel').open)toast(labels[k]+(options[k]?' 켬':' 끔'));
}
function toggleLevel(k){
  if(options[k]>0){restore[k]=options[k];options[k]=0;}
  else options[k]=restore[k];
  if(k==='sway'||k==='lateral')discontinuity=true;
  renderTools();
  toast(levels[k]+' '+Math.round(100*options[k])+'%');
}
async function audio(){
  try{
    await sound.enable(!sound.enabled);
    for(const id of ['audio','tourSound']){
      $(id).setAttribute('aria-pressed',sound.enabled);
      icon(id,sound.enabled?'volume':'mute',sound.enabled?'소리 끄기':'소리 켜기','M');
    }
    if(mode!=='home')toast(sound.enabled?'소리 켬':'소리 끔');
  }catch{toast('이 브라우저에서 소리를 켤 수 없습니다.');}
}
function resize(){
  engine.resize(innerWidth,innerHeight,options.quality);
  if(mode==='compare')divide(divider);
}
function viewpoint(fov,roll=0){
  const angle=camera.aspect<1?Math.min(89,fov+(1-camera.aspect)*44):fov;
  if(camera.fov!==angle){camera.fov=angle;camera.updateProjectionMatrix();}
  camera.rotation.z=roll;
}
function setPose(p,look,fov=63,roll=0){
  camera.position.set(...p);
  camera.lookAt(...look);
  viewpoint(fov,roll);
}
function selectStop(index,announce=false){
  stop=(index+STOPS.length)%STOPS.length;
  const info=STOPS[stop];
  player.place(info);
  discontinuity=true;
  walkingFov=64;
  resume=false;
  $('counter').textContent=pad(stop+1)+' / '+pad(STOPS.length);
  $('spot').textContent=info.name;
  $('explore').querySelector('span').textContent='직접 걷기';
  if(announce)toast(info.name);
}
function clearMotion(){
  keys.clear();stick.x=stick.z=0;stick.run=false;
  $('stick').classList.remove('run');
  $('stick').firstElementChild.style.transform='';
  player.brake();
}
function setMode(next){
  const seamless=mode==='tour'&&next==='walk';
  if(!seamless){
    if(mode==='tour'||next==='tour')engine.clearSplashes();
    discontinuity=true;
  }
  previousShot=-1;
  mode=next;body.dataset.mode=next;
  body.classList.remove('hide','interact','fallback');
  clearMotion();hint('');
  $('toast').classList.remove('show');
  viewDrag=null;
  if(next!=='walk' && document.pointerLockElement===canvas)document.exitPointerLock();
}
function home(keep=false){
  const previous=mode;
  setMode('home');
  playing=false;
  if(previous==='walk' && keep){
    resume=true;
    $('explore').querySelector('span').textContent='계속 걷기';
    $('spot').textContent='현재 위치';
    $('counter').textContent='자유 탐색';
  }else if(!keep)selectStop(stop);
}
async function explore(lock=true){
  const fromTour=mode==='tour';
  setMode('walk');
  walkingFov=64;
  if(fromTour){
    playing=false;
    if(oneTake)resumeTake(player,playhead,calm);
    else walkingFov=resumeTour(player,playhead,calm);
    if(!validFooting(player.x,player.z,player.floor,world.colliders))selectStop(poseAt(playhead,0).stop);
  }
  canvas.focus({preventScroll:true});
  if(!touch && lock && canvas.requestPointerLock){
    try{await canvas.requestPointerLock();}
    catch{body.classList.add('fallback');}
  }else if(!touch)body.classList.add('fallback');
  if(mode==='walk'){
    const view=body.classList.contains('fallback')?'드래그':'마우스';
    hint(touch?'왼쪽 스틱을 끝까지 밀면 달리기 · 오른쪽으로 둘러보기':'WASD 이동　·　'+view+' 시선　·　Shift 달리기　·　J 상하 움직임　·　Esc 돌아가기');
  }
}
function wakeBar(){
  showUntil=performance.now()+2300;
  body.classList.add('interact');
}
function play(active){
  if(active&&playhead>=lengthOfTour()){playhead=0;discontinuity=true;}
  playing=active;
  $('tourWalk').hidden=playing;
  icon('playPause',playing?'pause':'play',playing?'일시정지':'재생');
  wakeBar();
}
function beginTour(single=false,autoPlay=true){
  options.stage=0;renderTools();
  oneTake=single;
  if(single)take??=recordTake(world.colliders);
  // Lock the view per shot when entering without bob. Do not snap to a new
  // heading if J is pressed in the middle of a shot.
  calm=options.sway===0;
  setMode('tour');
  canvas.focus({preventScroll:true});
  $('scrub').max=lengthOfTour();
  playhead=0;play(autoPlay);
}
function tourPose(time,motion=1,lateral=options.lateral){
  const s=poseAt(time,motion,lateral);
  if(previousShot!==s.idx)discontinuity=true;
  previousShot=s.idx;
  setPose(s.p,s.look,s.fov,s.roll);
  engine.clearSplashes();
  for(const step of footfalls()){
    if(step.time>time)break;
    if(s.idx===step.idx && time-step.time<2.18 && inundated(step.x,step.y,step.z,options.wetness))
      engine.splash(step.x,step.y,step.z,step.time);
  }
  return s;
}
function divide(at) {
  divider=clamp(at,.05,.95);
  $('comparison').style.setProperty('--divider',(100*divider)+'%');
  $('divider').setAttribute('aria-valuenow',Math.round(divider*100));
  $('compareOff').hidden=divider*innerWidth<158;
  $('compareOn').hidden=(1-divider)*innerWidth<192;
}
function compare(){
  if(mode==='compare'){home(true);return;}
  if(mode==='walk')home(true);
  if(mode==='tour')home();
  options.stage=0;renderTools();setMode('compare');
  divide(.5);
  $('divider').focus({preventScroll:true});
}
function panel(){
  if($('panel').open){$('panel').close();return;}
  if(mode==='walk')home(true);
  if(mode==='compare')home(true);
  if(mode==='tour')play(false);
  $('panel').showModal();
  $('panel').scrollTop=0;
}
function save(){
  const a=document.createElement('a');
  a.download='해무수영장_'+new Date().toISOString().slice(0,19).replaceAll(':','-')+'.png';
  canvas.toBlob(blob=>{
    if(!blob){toast('사진을 저장할 수 없습니다.');return;}
    const url=URL.createObjectURL(blob);a.href=url;a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    toast('사진을 저장했습니다');
  },'image/png');
}
function bindControls(){
  $('compare').onclick=$('endCompare').onclick=compare;
  const boundary=$('divider');
  boundary.onpointerdown=e=>{boundary.setPointerCapture(e.pointerId);divide(e.clientX/innerWidth);};
  boundary.onpointermove=e=>{if(boundary.hasPointerCapture(e.pointerId))divide(e.clientX/innerWidth);};
  boundary.ondblclick=()=>divide(.5);
  $('prev').onclick=()=>selectStop(stop-1);
  $('next').onclick=()=>selectStop(stop+1);
  $('explore').onclick=()=>explore();
  $('quit').onclick=()=>home(true);
  $('audio').onclick=$('tourSound').onclick=audio;
  $('options').onclick=$('tourOptions').onclick=$('shut').onclick=panel;
  $('panel').onclick=e=>{
    if(e.target!==$('panel'))return;
    const b=$('panel').getBoundingClientRect();
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)$('panel').close();
  };
  $('saveFrame').onclick=save;
  $('flash').onclick=()=>toggle('torchOn');
  $('tour').onclick=()=>beginTour();
  $('take').onclick=()=>beginTour(true);
  $('tourExit').onclick=()=>home();
  $('tourWalk').onclick=()=>explore();
  $('playPause').onclick=()=>play(!playing);
  $('scrub').oninput=e=>{playhead=+e.target.value;discontinuity=true;wakeBar();};
  for(const k of Object.keys(levels))$(k).oninput=e=>{
    options[k]=+e.target.value*.01;
    if(options[k]>0)restore[k]=options[k];
    if(k==='sway'||k==='lateral')discontinuity=true;
    renderTools();
  };
  for(const k of Object.keys(labels))$(k).onchange=()=>toggle(k);
  $('exposure').oninput=e=>{options.ev=+e.target.value;renderTools();};
  $('wetness').oninput=e=>{options.wetness=+e.target.value*.01;renderTools();};
  $('quality').onchange=e=>{options.quality=+e.target.value;resize();};
  $('stage').onchange=e=>{options.stage=+e.target.value;};
  $('reset').onclick=()=>{Object.assign(options,defaults);Object.assign(restore,onLevels);discontinuity=true;renderTools();resize();};
  if(!document.fullscreenEnabled)$('full').hidden=true;
  $('full').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
    catch{toast('전체 화면을 사용할 수 없습니다.');}
  };
  document.addEventListener('fullscreenchange',()=>icon('full',document.fullscreenElement?'collapse':'expand',document.fullscreenElement?'전체 화면 종료':'전체 화면'));
}
function disturb(x=.5,y=.5){
  if(mode==='tour')return;
  if(engine.disturb(x,y))sound.stir(x*2-1);
  else if(options.stage)toast('완성 화면에서 물결을 만들 수 있습니다');
  else if(options.wetness<.002)toast('설정에서 바닥 물기를 올려 보세요');
  else toast('물웅덩이를 가리켜 주세요 · 9 창가의 물결');
}
function bindKeyboard(){
  const hotkeys={KeyG:'useGI',KeyR:'useMirror',KeyV:'shafts',KeyF:'torchOn',KeyL:'optics'};
  addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return;
    const code=e.code;
    if($('panel').open){
      if(code==='KeyO')panel();
      return;
    }
    if(e.target.matches('input,select') && code!=='Escape' && !(e.target===$('scrub') && !code.startsWith('Arrow')))return;
    if((code==='Space'||code==='Enter') && e.target.closest('button,a'))return;
    if(code==='Escape'){
      if(mode!=='home')home(mode==='walk'||mode==='compare');else body.classList.remove('hide');
      return;
    }
    if(mode==='compare' && code.startsWith('Arrow')){
      e.preventDefault();
      divide(divider+(['ArrowUp','ArrowRight'].includes(code)?.026:-.026));
      return;
    }
    const move=['KeyW','KeyA','KeyS','KeyD','KeyC','ArrowUp','ArrowDown','ArrowRight','ArrowLeft','ShiftLeft','ShiftRight'];
    if(move.includes(code)){
      e.preventDefault();
      if(mode==='home' && ['ArrowRight','ArrowLeft'].includes(code)){
        if(!e.repeat)selectStop(stop+(code==='ArrowRight'?1:-1));
        return;
      }
      if(mode!=='walk' && !code.startsWith('Shift'))explore(false);
      keys.add(code);
      return;
    }
    if(e.repeat)return;
    if(/^Digit[0-9]$/.test(code)||code==='Minus'){
      const digit=code==='Minus'?11:Number(code.at(-1))||10;
      if(mode==='tour')home();
      if(digit<=STOPS.length)selectStop(digit-1,mode==='walk');
    }
    if(code==='KeyE')disturb();
    if(code==='KeyB')compare();
    if(code==='KeyN'){
      if(mode==='compare')home(true);
      options.stage=(options.stage+1)%$('stage').options.length;
      renderTools();
      toast($('stage').selectedOptions[0].textContent);
    }
    if(code in hotkeys){
      if(mode==='compare' && code==='KeyG')home(true);
      toggle(hotkeys[code]);
    }
    if(code==='KeyO')panel();
    if(code==='KeyJ')toggleLevel('sway');
    if(code==='KeyU')toggleLevel('lateral');
    if(code==='KeyK')toggleLevel('motionBlur');
    if(code==='KeyH')body.classList.toggle('hide');
    if(code==='KeyM')audio();
    if(code==='KeyP')save();
    if(code==='Enter'&&mode==='home')explore();
    if(code==='KeyT'||code==='KeyY'){
      const single=code==='KeyY';
      if(mode==='tour'&&oneTake===single)home();else beginTour(single);
    }
    if(code==='Space'){
      e.preventDefault();
      if(mode==='tour')play(!playing);
      else if(mode==='home')beginTour();
    }
  });
  addEventListener('keyup',e=>keys.delete(e.code));
  addEventListener('blur',()=>{clearMotion();discontinuity=true;if(mode==='tour')play(false);});
  document.addEventListener('visibilitychange',()=>{
    last=0;discontinuity=true;
    if(document.hidden){clearMotion();if(mode==='tour')play(false);}
  });
}
function bindLook(){
  document.addEventListener('pointerlockchange',()=>{
    if(document.pointerLockElement===canvas)body.classList.remove('fallback');
    else if(mode==='walk'&&!body.classList.contains('fallback'))home(true);
  });
  document.addEventListener('pointerlockerror',()=>body.classList.add('fallback'));
  addEventListener('mousemove',e=>{
    if(mode==='tour')wakeBar();
    if(mode==='walk'&&document.pointerLockElement===canvas)player.turn(e.movementX*.00205,e.movementY*.00205);
  });
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    if(document.pointerLockElement===canvas){
      if(mode==='walk')disturb();
      return;
    }
    if(mode==='tour'){play(!playing);return;}
    viewDrag={id:e.pointerId,x:e.clientX,y:e.clientY};
    canvas.setPointerCapture(e.pointerId);
    moved=false;
  });
  canvas.addEventListener('pointermove',e=>{
    if(!viewDrag||viewDrag.id!==e.pointerId||document.pointerLockElement===canvas)return;
    const dx=e.clientX-viewDrag.x,dy=e.clientY-viewDrag.y;
    if(!moved && Math.hypot(dx,dy)<3)return;
    moved=true;
    viewDrag.x=e.clientX;viewDrag.y=e.clientY;
    const s=e.pointerType==='touch'?.0043:.0033;
    player.turn(dx*s,dy*s);
  });
  canvas.addEventListener('pointerup',e=>{
    if(!viewDrag||viewDrag.id!==e.pointerId)return;
    viewDrag=null;
    if(!moved && mode==='home')explore();
    else if(!moved&&mode==='walk'){
      if(!touch)explore();
      else{
        const box=canvas.getBoundingClientRect();
        disturb((e.clientX-box.left)/box.width,(e.clientY-box.top)/box.height);
      }
    }
  });
  canvas.addEventListener('pointercancel',()=>viewDrag=null);
  let active;
  const handle=e=>{
    if(active!==e.pointerId)return;
    const box=$('stick').getBoundingClientRect();
    const x=e.clientX-box.left-box.width/2,y=e.clientY-box.top-box.height/2;
    const max=box.width*.32,length=Math.hypot(x,y),r=Math.max(max,length);
    stick.x=x/r;stick.z=-y/r;
    // Leave a little room between the enter and exit radii of the outer ring.
    stick.run=length>box.width*(stick.run ? .402 : .479);
    $('stick').classList.toggle('run',stick.run);
    $('stick').firstElementChild.style.transform='translate('+stick.x*max+'px,'+-stick.z*max+'px)';
  };
  $('stick').onpointerdown=e=>{
    active=e.pointerId;$('stick').setPointerCapture(active);handle(e);
  };
  $('stick').onpointermove=handle;
  $('stick').onlostpointercapture=()=>{active=null;stick.x=stick.z=0;stick.run=false;$('stick').classList.remove('run');$('stick').firstElementChild.style.transform='';};
}
function render(t,extra={}){
  const exposure=.886*Math.pow(2,options.ev);
  engine.render(t,{...options,exposure,cut:discontinuity,divider:mode==='compare'?divider:-1,...extra});
  discontinuity=false;
}
function frame(now){
  // The lobby only needs to animate dust and water. Leave room for other tabs.
  if(last&&mode==='home'&&!viewDrag&&now-last<31){
    requestAnimationFrame(frame);
    return;
  }
  const elapsed=last?clamp((now-last)*.001,0,.5):0;
  const dt=Math.min(elapsed,.0667);last=now;
  const sway=options.sway;
  let breath;
  if(mode==='walk'){
    const held=k=>Number(keys.has(k));
    player.turn((held('ArrowRight')-held('ArrowLeft'))*dt*1.68,(held('ArrowDown')-held('ArrowUp'))*dt*1.23);
    player.update(dt,held('KeyW')-held('KeyS')+stick.z,held('KeyD')-held('KeyA')+stick.x,
      held('ShiftLeft')||held('ShiftRight')||stick.run,held('KeyC'),sway,(x,y,z,step)=>{
        const damp=inundated(x,y,z,options.wetness);
        if(damp)engine.splash(x,y,z,t+dt-step.age);
        sound.step(damp,step);
      });
    player.apply(camera,sway,options.lateral);
    walkingFov=64+(walkingFov-64)*Math.exp(-9*dt);
    if(Math.abs(walkingFov-64)<.002)walkingFov=64;
    viewpoint(walkingFov,camera.rotation.z);
    breath=player.rig;
  }else if(mode==='tour'){
    if(playing){
      const old=playhead;playhead+=elapsed;
      if(elapsed<=.125)for(const step of footfalls())if(step.time>old&&step.time<=playhead)
        sound.step(inundated(step.x,step.y,step.z,options.wetness),step);
      if(now>showUntil)body.classList.remove('interact');
    }
    if(playing&&playhead>=lengthOfTour()){playhead=lengthOfTour();play(false);}
    const s=tourPose(playhead,sway);
    if(playing)breath=s;
    $('tourTime').textContent=pad(Math.floor(playhead))+' / '+lengthOfTour();
    $('tourPlace').textContent=STOPS[s.stop].name;
    $('scrub').value=playhead;
  }
  if(mode==='home'||mode==='compare'){
    player.apply(camera,0);
    viewpoint(resume?64:STOPS[stop].fov??64,0);
  }
  if(mode==='tour')t=playhead;
  else t+=dt;
  sound.update(camera,t,options.wetness,breath,discontinuity);
  render(t);
  requestAnimationFrame(frame);
}
async function start(){
  body.classList.toggle('touch',touch);
  $('help').open=!touch&&innerHeight>=952;
  world=buildWorld();
  player=new Walker(world.colliders);
  engine=await createEngine(canvas,world);
  camera=engine.camera;
  resize();
  const spot=Number(params.get('spot'));
  const stage=Number(params.get('stage'));
  if(Number.isInteger(stage)&&stage>0&&stage<$('stage').options.length)options.stage=stage;
  if(params.get('dry')==='1')options.wetness=0;
  renderTools();
  selectStop(Number.isInteger(spot)&&spot>=1&&spot<=STOPS.length ? spot-1 : 0);
  bindControls();bindKeyboard();bindLook();
  addEventListener('resize',resize);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail(Error('그래픽 연결이 끊겼습니다. 연결이 복구되면 화면을 다시 불러옵니다.'));});
  canvas.addEventListener('webglcontextrestored',()=>location.reload());
  home();
  player.apply(camera,0);
  viewpoint(STOPS[stop].fov??64);
  render(0);
  const sequence=params.get('tour');
  if(!testMode&&(sequence==='body'||sequence==='1'))beginTour(sequence==='body',false);
  if(testMode){
    body.classList.add('hide');
    $('loading').style.display='none';
    window.study={engine,world,player,options,createAmbience,
      pose(p,look,extra={}){setPose(p,look,extra.fov||63,extra.roll||0);render(extra.time??2,extra);},
      tour(time,extra={}){
        oneTake=!!extra.oneTake;
        if(oneTake)take??=recordTake(world.colliders);
        const s=tourPose(time,extra.sway??1,extra.lateral);render(time,extra);return s;
      },
      live(){body.classList.remove('hide');requestAnimationFrame(frame);}
    };
  }else requestAnimationFrame(frame);
}
start().catch(fail);
