'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const {tracks,fps,duration}=globalThis.haemuCamera;
  const count=duration*fps,film=$('film'),screen=$('screen'),ctx=screen.getContext('2d',{alpha:false});
  const modes=[...document.querySelectorAll('[data-pair]')],marks=[...document.querySelectorAll('[data-frame]')];
  const names=['초기 걸음','새 걸음','이전 20%','수평 고정'];
  const stories=[
    '이전에는 계단에서도 시선이 좌우로 빠르게 돌았습니다. 1.2.2에서는 24걸음의 착지 높이를 유지하고, 걷기를 마칠 때 서쪽 창으로 한 번만 천천히 돌아봅니다.',
    '왼쪽은 초기 걸음과 렌즈, 오른쪽은 1.2.2 바디캠입니다. 계단을 내려갈 때의 보폭과 달리기를 마친 뒤 호흡이 가라앉는 과정을 비교할 수 있습니다.',
    '두 화면에 초기 렌즈를 썼습니다. 오른쪽은 속도와 경사에 따라 보폭이 바뀌고, 수평을 유지한 채 착지할 때만 몸이 살짝 낮아집니다.',
    '걷는 경로와 시선이 같습니다. 오른쪽은 1.2.2 렌즈를 써서 화면 바깥쪽의 창틀과 난간이 조금 더 휘어 보입니다. 두 그래프는 겹칩니다.'
  ];
  let pair=[2,3],split=0,index=0,pending=null,loaded=false;
  const bounded=x=>Math.max(0,Math.min(count-1,Math.round(x)));
  const start=new URLSearchParams(location.search);
  const startTime=Number(start.get('t'));
  const requested=Number.isFinite(startTime)&&start.has('t');
  const metric=$('metric');

  // Four views occupy quadrants of one decoded picture. The divider can never expose
  // a video on a different clock, even while buffering or stepping backwards.
  function draw(){
    if(film.readyState<2||film.seeking)return;
    const w=film.videoWidth/2,h=film.videoHeight/2;
    if(!w||!h)return;
    const cut=Math.round(w*split);
    const show=(q,x,width)=>ctx.drawImage(film,(q%2)*w+x,(q>>1)*h,width,h,x,0,width,h);
    if(cut>0)show(pair[0],0,cut);
    if(cut<w)show(pair[1],cut,w-cut);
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
      const speed=metric.value==='yawRate';
      const v=tracks[pair[k]][metric.value][index]/100;
      const value=+v.toFixed(speed?0:1);
      $(name+'Roll').textContent=(value>0?'+':'')+value.toFixed(speed?0:1)+(speed?'°/s':'°');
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
    const [l,r]=pair.map(q=>tracks[q]);
    $('foot').textContent='위 '+l.contact.length+'걸음 · 아래 '+r.contact.length+'걸음';
    for(const [j,name] of ['old','new'].entries()){
      const {contact,wet}=tracks[pair[j]];
      const values=tracks[pair[j]][metric.value],scale=metric.value==='yawRate'?.00255:.245;
      $(name+'Trace').setAttribute('d',values.map((v,k)=>(k?'L':'M')+k+' '+(47-v*scale).toFixed(1)).join(''));
      $(name+'Steps').setAttribute('d',contact.map((ms,k)=>
        'M'+(ms*fps/1000).toFixed(1)+' '+(j?93:1)+'v'+((j?-1:1)*(wet[k]?10:6))).join(''));
    }
    position();
    advance(index);
  }
  function position(){
    split=+$('boundary').value/100;
    $('display').style.setProperty('--split',(split*100)+'%');
    $('display').style.setProperty('--handle',(split*100)+'cqw');
    $('boundary').setAttribute('aria-valuetext','왼쪽 화면 '+Math.round(split*100)+'%');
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
    screen.width=film.videoWidth/2;screen.height=film.videoHeight/2;
    if(pending!==null||requested)seek(pending??startTime*fps);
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
  metric.onchange=()=>setPair(modes.findIndex(m=>m.getAttribute('aria-pressed')==='true'));
  $('boundary').oninput=position;
  $('boundary').ondblclick=()=>{$('boundary').value=50;position();};
  for(const m of marks)m.onclick=()=>{
    seek(+m.dataset.frame);
    if($('player').getBoundingClientRect().top<0)$('player').scrollIntoView({block:'start'});
  };
  modes.forEach((m,i)=>m.onclick=()=>setPair(i));
  addEventListener('resize',position);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)film.pause();});
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||e.isComposing)return;
    if(e.code==='Space'&&!e.target.matches('button,select')){e.preventDefault();toggle();}
    if(e.code==='Comma')seek(index-1);
    if(e.code==='Period')seek(index+1);
  });
  setPair(Math.max(0,modes.findIndex(m=>m.dataset.part===start.get('part'))));
  soundState();init();
})();
