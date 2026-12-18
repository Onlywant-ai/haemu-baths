'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const {tracks,fps,duration}=globalThis.haemuCamera;
  const count=duration*fps,film=$('film'),screen=$('screen'),ctx=screen.getContext('2d',{alpha:false});
  const modes=[...document.querySelectorAll('[data-pair]')],marks=[...document.querySelectorAll('[data-frame]')];
  const names=['이전','몸 움직임 적용','완성'];
  const stories=[
    '왼쪽은 이전 버전, 오른쪽은 완성본입니다. 계단을 내려가다 왼쪽을 볼 때 난간이 기울고, 달리기를 멈추면 호흡만 잠시 남습니다.',
    '두 화면 모두 이전 렌즈를 씁니다. 오른쪽은 실제로 이동한 거리에 따라 보폭을 정하고 발이 닿을 때 카메라가 잠깐 내려앉습니다.',
    '양쪽의 위치와 각도는 같습니다. 오른쪽 창틀의 굽음과 둥근 가장자리, 돌아볼 때 난간에 남는 짧은 잔상을 비교해 보세요.'
  ];
  let pair=[0,2],split=.5,index=0,pending=null,loaded=false;
  const bounded=x=>Math.max(0,Math.min(count-1,Math.round(x)));
  const start=new URLSearchParams(location.search);
  const startTime=Number(start.get('t'));
  const requested=Number.isFinite(startTime)&&start.has('t');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;

  // All three frames occupy one decoded picture. The divider can never expose
  // a video on a different clock, even while buffering or stepping backwards.
  function draw(){
    if(film.readyState<2||film.seeking)return;
    const w=film.videoWidth,h=film.videoHeight/3;
    if(!w||!h)return;
    const cut=Math.round(w*split);
    if(cut>0)ctx.drawImage(film,0,h*pair[0],cut,h,0,0,cut,h);
    if(cut<w)ctx.drawImage(film,cut,h*pair[1],w-cut,h,cut,0,w-cut,h);
    $('loading').hidden=true;
  }
  function advance(i){
    index=bounded(i);
    const t=index/fps,stamp=t.toFixed(2).padStart(5,'0');
    $('clock').textContent=stamp;
    $('seek').value=$('timeGraph').value=index;
    $('seek').setAttribute('aria-valuetext',stamp+'초');
    $('timeGraph').setAttribute('aria-valuetext',stamp+'초');
    $('cursor').style.left=(100*index/count)+'%';
    for(const [k,name] of ['old','new'].entries()){
      const v=tracks[k].roll[index]/100;
      $(name+'Roll').textContent=(v>0?'+':'')+v.toFixed(1)+'°';
    }
    for(const m of marks)m.setAttribute('aria-current',String(Math.abs(+m.dataset.frame-index)<=10));
    draw();
  }
  function timeFromFrame(i){return (i+.5)/fps}
  function seek(frame){
    film.pause();
    pending=bounded(frame);
    if(film.readyState>=1)film.currentTime=timeFromFrame(pending);
    advance(pending);
  }
  function setPair(i){
    pair=modes[i].dataset.pair.split(',').map(Number);
    modes.forEach((m,k)=>m.setAttribute('aria-pressed',String(k===i)));
    $('before').textContent=names[pair[0]];
    $('after').textContent=names[pair[1]];
    $('story').textContent=stories[i];
    position();
  }
  function position(){
    split=+$('boundary').value/100;
    $('display').style.setProperty('--split',(split*100)+'%');
    $('boundary').setAttribute('aria-valuetext',names[pair[0]]+' '+Math.round(split*100)+'%');
    $('before').hidden=split*screen.clientWidth<125;
    $('after').hidden=(1-split)*screen.clientWidth<125;
    draw();
  }
  function playState(){
    const label=film.paused?'재생':'일시정지';
    $('play').setAttribute('aria-label',label);
    $('play').title=label+' · Space';
  }
  async function play(){
    try{await film.play();}catch{playState();}
  }
  const toggle=()=>film.paused?play():film.pause();
  function soundState(){
    $('sound').setAttribute('aria-pressed',String(!film.muted));
    const label='완성본 소리 '+(film.muted?'켜기':'끄기');
    $('sound').title=label;
    $('sound').setAttribute('aria-label',label);
  }
  function loop(now,meta){
    if(!film.seeking&&pending===null)advance(meta.mediaTime*fps);
    film.requestVideoFrameCallback(loop);
  }
  function fallback(){
    if(!film.paused&&!film.seeking&&pending===null)advance(film.currentTime*fps);
    if(!film.paused)requestAnimationFrame(fallback);
  }
  if(film.requestVideoFrameCallback)film.requestVideoFrameCallback(loop);
  else film.addEventListener('playing',fallback);
  film.addEventListener('seeked',()=>{
    if(film.seeking)return;
    const dest=pending;
    pending=null;
    advance(dest??film.currentTime*fps);
  });
  film.addEventListener('play',playState);
  film.addEventListener('pause',playState);
  function init(){
    if(loaded||film.readyState<1)return;
    loaded=true;
    screen.width=film.videoWidth;screen.height=film.videoHeight/3;
    if(pending!==null||requested)seek(pending??startTime*fps);
    else if(!reduce)play();
    draw();
  }
  film.addEventListener('loadedmetadata',init);
  film.addEventListener('loadeddata',draw);
  function showError(){
    $('loading').hidden=false;
    $('loading').textContent='비교 영상을 불러오지 못했습니다. 아래에서 완성 영상을 열어 보세요.';
  }
  film.addEventListener('error',showError);
  if(film.error)showError();
  $('play').onclick=toggle;
  $('back').onclick=()=>seek(index-1);
  $('forward').onclick=()=>seek(index+1);
  $('sound').onclick=()=>{film.muted=!film.muted;soundState();};
  $('speed').onclick=()=>{
    const slow=film.playbackRate===1;
    film.playbackRate=slow ? .5 : 1;
    $('speed').setAttribute('aria-pressed',String(slow));
    $('speed').textContent=slow?'½×':'1×';
    $('speed').title=slow?'원래 속도':'절반 속도';
  };
  $('full').hidden=!document.fullscreenEnabled;
  $('full').onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await $('player').requestFullscreen();
    }catch{$('full').hidden=true;}
  };
  $('seek').oninput=$('timeGraph').oninput=e=>seek(+e.target.value);
  $('boundary').oninput=position;
  $('boundary').ondblclick=()=>{$('boundary').value=50;position();};
  for(const m of marks)m.onclick=()=>{
    seek(+m.dataset.frame);
    if($('player').getBoundingClientRect().top<0)$('player').scrollIntoView({block:'start'});
  };
  modes.forEach((m,i)=>m.onclick=()=>setPair(i));
  for(const [i,name] of ['old','new'].entries()){
    const {roll,contact,wet}=tracks[i];
    $(name+'Trace').setAttribute('d',roll.map((v,k)=>(k?'L':'M')+k+' '+(47-v*.047).toFixed(1)).join(''));
    $(name+'Steps').setAttribute('d',contact.map((ms,k)=>
      'M'+(ms*fps/1000).toFixed(1)+' '+(i?93:1)+'v'+((i?-1:1)*(wet[k]?10:6))).join(''));
  }
  addEventListener('resize',position);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)film.pause();});
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||e.isComposing)return;
    if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();toggle();}
    if(e.code==='Comma')seek(index-1);
    if(e.code==='Period')seek(index+1);
  });
  setPair(start.get('part')==='motion'?1:start.get('part')==='lens'?2:0);
  advance(0);soundState();init();
})();
