'use strict';
(()=>{
  const $=id=>document.getElementById(id);
  const film=$('film'),screen=$('screen'),ctx=screen.getContext('2d',{alpha:false});
  const choices=[...document.querySelectorAll('[data-case]')],modes=[...document.querySelectorAll('[data-layout]')];
  const portrait=matchMedia('(max-width:680px) and (orientation:portrait)');
  const walkMarks=[[2.27,'수조 계단'],[6,'낮은 자세'],[8.25,'달리기 직전'],[9.6,'젖은 레인'],[11.2,'멈출 때'],[14.12,'서쪽 창']];
  const tempoMarks=[[7.5,'걷기'],[8.25,'달리기 직전'],[8.93,'가속'],[9.6,'달리는 중'],[10.5,'젖은 레인'],[11.2,'멈출 때']];
  const runMarks=[[7.5,'걷기'],[8.25,'달리기 직전'],[8.93,'가속'],[9.57,'왼발 착지'],[9.87,'오른발 착지'],[11.2,'멈출 때']];
  const tourMarks=[[.62,'수조 입구'],[6.79,'2층 난간'],[14.02,'샤워실'],[17.12,'창가 역광'],[22.7,'햇살 회랑'],[30.62,'수면 반사']];
  const pairs={
    walk:{tiles:[0,1],labels:['기본 카메라','바디캠'],intro:'같은 조명에서 같은 방향을 보며 18초 동안 걷습니다.',
      info:['29걸음. 전력으로 달리면 초당 약 4.84번 오르내립니다. 좌우로 최대 23mm 움직이고 수평선도 조금 기웁니다.',
        '24걸음. 달릴 때만 상하 움직임을 줄이고 발을 디딜 때마다 좌우로 최대 18mm 움직입니다. 수평선은 그대로입니다.']},
    'run-a':{tiles:[0,1],labels:['기존 A · 100%','조정한 A · 110%'],intro:'수면과 난간을 보세요. 같은 거리를 달릴 때 조정한 A가 한 번 더 오르내립니다.',
      info:['전력으로 달리면 초당 약 4.40번 오르내립니다. 발을 디딜 때마다 카메라가 한 번씩 움직입니다.',
        '초당 약 4.84번으로 10% 빨라졌습니다. 위아래로 움직이는 높이와 좌우 흔들림, 보폭은 그대로입니다.']},
    run:{tiles:[0,1],labels:['기존 B','조정한 B'],intro:'18초 산책 중 7.5초부터 12.5초까지입니다. 같은 바디캠으로 달릴 때 난간과 수면이 움직이는 방향을 비교해 보세요.',
      info:['달리면 몸이 위아래로 크게 움직였습니다. 8.9~10.5초에 상하 이동은 최대 56mm였고 좌우 이동은 없었습니다.',
        '같은 구간의 상하 이동은 최대 16mm, 좌우 이동은 최대 18mm입니다. 보폭과 시선, 렌즈는 그대로입니다.']},
    tour:{tiles:[1,2],labels:['처음 투어','직전 투어'],intro:'같은 여섯 장소에서 바라보는 방향과 카메라 속도를 비교합니다.',
      info:['60걸음. 위치와 시선이 각각 곡선을 따라 움직이며 화각도 장면에 따라 달라집니다.',
        '53걸음. 한 장면에서 한 방향으로만 돌아봅니다. 수직 화각은 64°로 고정했습니다.']},
    light:{tiles:[0,1],labels:['초기 햇빛','현재 햇빛'],intro:'카메라와 실내 재질은 같습니다. 태양의 위치도 달라지므로 그림자의 위치와 선명도가 함께 바뀝니다.',
      info:['태양 고도 약 20.5°. 창가에 노란빛이 넓게 퍼집니다. 계단 앞 타일과 오른쪽 난간까지 그늘이 조금 더 밝습니다.',
        '태양 고도 약 17.7°. 낮은 각도에서 들어온 빛이 수영장을 가로지릅니다. 창틀과 나뭇잎의 그림자가 바닥에 길게 남습니다.']},
    hall:{tiles:[3,1],labels:['첫 작업본','복원한 카메라'],intro:'처음 만든 수영장과 지금의 수영장입니다. 카메라는 같고, 조명과 재질이 함께 달라집니다.',
      info:['벽과 바닥을 낱장 타일로 만들기 전입니다. 수조 벽화와 안내문도 초기 작업 그대로입니다.',
        '벽과 바닥, 물 반사와 햇빛을 다듬은 공간을 처음 시점으로 걷습니다. 햇빛만 비교하려면 위에서 햇빛을 고르세요.']}
  };
  const params=new URLSearchParams(location.search);
  let kind,layout='both',clip=null,pair=null,poster=null,fps=60,count=1080,index=0,pending=null,ready=false;
  let wantPlay=false,callback=0,origin=0;
  const time=()=>origin+index/fps;
  const clamp=i=>Math.min(count-1,Math.max(0,Math.round(i)));
  const stamp=t=>t.toFixed(2).padStart(5,'0');
  function display(){
    const media=ready&&!film.seeking&&film.readyState>=2?film:
      (index===0&&poster?.naturalWidth?poster:null);
    if(!media)return;
    const cols=clip==='hall'?2:1;
    const w=(media.videoWidth||media.naturalWidth)/cols,h=(media.videoHeight||media.naturalHeight)/2;
    if(!w||!h)return;
    const both=layout==='both',tall=both&&portrait.matches;
    const ww=w*(both&&!tall?2:1),hh=h*(tall?2:1);
    if(screen.width!==ww||screen.height!==hh){screen.width=ww;screen.height=hh;}
    const [a,b]=pair.tiles;
    const show=(q,x,y,l=0,r=w)=>{
      if(r<=l)return;
      ctx.drawImage(media,q%cols*w+l,Math.floor(q/cols)*h,r-l,h,x+l,y,r-l,h);
    };
    if(both){show(a,0,0);show(b,tall?0:w,tall?h:0);}
    else if(layout==='slide'){
      const cut=Math.round(w*(+$('boundary').value)/100);
      show(a,0,0,0,cut);show(b,0,0,cut);
    }else show(layout==='a'?a:b,0,0);
    $('loading').hidden=true;
  }
  function labels(){
    const cut=+$('boundary').value/100;
    $('display').style.setProperty('--split',cut*100+'%');
    $('left').hidden=layout==='b'||layout==='slide'&&cut*screen.clientWidth<126;
    $('right').hidden=layout==='a'||layout==='slide'&&(1-cut)*screen.clientWidth<126;
    $('boundary').setAttribute('aria-valuetext',pair.labels[0]+' '+Math.round(100*cut)+'%');
  }
  function link3D(){
    const body=kind==='run'||layout==='b'&&(kind==='walk'||kind==='tour');
    const first=layout==='a'&&kind==='light';
    const run=(kind==='run'||kind==='run-a')?'&review='+kind+(layout==='a'?'&run=original':''):'';
    $('live').href='../index.html?tour='+(clip==='hall'?'1':'walk')+'&t='+time().toFixed(3)
      +(body?'&camera=body':'')+run+(first?'&light=first':'')+'&v=132';
  }
  function remember(){
    if(!kind||!film.paused)return;
    const url=new URL(location.href);
    url.searchParams.set('view',kind);
    url.searchParams.set('t',stamp(time()));
    if(layout==='both')url.searchParams.delete('layout');
    else url.searchParams.set('layout',layout);
    try{history.replaceState(null,'',url);}catch{}
  }
  function setLayout(next){
    layout=next;
    modes.forEach(m=>m.setAttribute('aria-pressed',String(m.dataset.layout===next)));
    $('display').dataset.layout=next;
    labels();display();link3D();remember();
  }
  function advance(i){
    index=clamp(i);
    const t=time();
    $('clock').textContent=stamp(t);
    $('seek').value=index;
    $('seek').setAttribute('aria-valuetext',stamp(t)+'초');
    link3D();
    for(const m of $('marks').children)m.setAttribute('aria-current',String(Math.abs(t-Number(m.dataset.time))<.18));
    display();
  }
  function atPending(){
    if(pending!==null&&film.readyState>=1)film.currentTime=(pending+.5)/fps;
  }
  function seek(frame){
    wantPlay=false;film.pause();pending=clamp(frame);
    atPending();advance(pending??frame);
  }
  function choose(key,initial=false){
    const run=key==='run'||key==='run-a',item=pairs[key],file=key==='walk'||run?key:'hall';
    const changed=file!==clip,at=time();
    // Both sprint comparisons retain timestamps from the full 18 s take.
    const shared=clip&&clip!=='hall'&&file!=='hall'&&(!run||(at>=7.5&&at<12.5));
    const start=run?7.5:0;
    const current=initial?(Number(params.get('t'))||start):!changed||shared?at:start;
    wantPlay=false;film.pause();pair=item;kind=key;clip=file;
    origin=start;fps=file==='hall'?30:60;count=run?300:file==='walk'?1080:960;
    $('duration').textContent=(origin+count/fps)+'초';
    $('seek').max=count-1;
    choices.forEach(m=>m.setAttribute('aria-pressed',String(m.dataset.case===key)));
    $('intro').textContent=item.intro;
    const badges=run?['전','후']:['A','B'];
    $('left').textContent=(run?'':'A　')+item.labels[0];
    $('right').textContent=(run?'':'B　')+item.labels[1];
    $('screen').setAttribute('aria-label',item.labels.join(' · '));
    for(const [i,id] of ['A','B'].entries()){
      $('label'+id).textContent=item.labels[i];
      $('label'+id).previousElementSibling.textContent=badges[i];
      modes[i+2].textContent=badges[i];
      $('text'+id).textContent=item.info[i];
      modes[i+2].setAttribute('aria-label',item.labels[i]+'만 보기');
    }
    $('marks').replaceChildren(...(key==='run-a'?tempoMarks:run?runMarks:key==='walk'?walkMarks:tourMarks).map(([t,name])=>{
      const e=document.createElement('button'),l=document.createElement('time');
      e.dataset.time=t;l.textContent=stamp(Math.round(fps*t)/fps);
      e.append(l,name);e.onclick=()=>seek((t-origin)*fps);
      return e;
    }));
    if(changed){
      ready=false;
      if(callback&&film.cancelVideoFrameCallback)film.cancelVideoFrameCallback(callback);
      callback=0;
      $('loading').hidden=false;$('loading').textContent='장면 준비 중…';
      const path='compare-'+file;
      poster=new Image();poster.onload=display;poster.src=path+'.jpg?v=132';
      film.src=path+'.mp4?v=132';film.preload='auto';film.load();
      film.playbackRate=$('speed').getAttribute('aria-pressed')==='true'?.5:1;
      pending=current>origin?clamp((current-origin)*fps):null;
    }
    advance((current-origin)*fps);
    setLayout(initial&&modes.some(m=>m.dataset.layout===params.get('layout'))?params.get('layout'):'both');

  }
  function frame(now,meta){
    if(!film.seeking&&pending===null&&ready)advance(meta.mediaTime*fps);
    callback=film.requestVideoFrameCallback(frame);
  }
  function playState(){
    const label=film.paused?'재생':'일시정지';
    $('play').setAttribute('aria-label',label);$('play').title=label+' · Space';
  }
  async function start(){
    try{await film.play();}catch{playState();}
  }
  function toggle(){
    if(!film.paused){wantPlay=false;film.pause();return;}
    if(pending!==null){wantPlay=!wantPlay;return;}
    if(index>=count-1)film.currentTime=0;
    start();
  }
  film.onloadedmetadata=atPending;
  film.onloadeddata=()=>{
    ready=true;
    if(film.requestVideoFrameCallback&&!callback)callback=film.requestVideoFrameCallback(frame);
    display();
  };
  film.onseeked=()=>{
    if(film.seeking)return;
    const i=pending;
    pending=null;ready=true;
    advance(i??film.currentTime*fps);remember();
    if(wantPlay){wantPlay=false;start();}
  };
  film.ontimeupdate=()=>{if(!film.requestVideoFrameCallback&&pending===null&&!film.paused)advance(film.currentTime*fps);};
  film.onplay=playState;
  film.onpause=()=>{playState();remember();};
  film.onended=()=>{advance(count-1);remember();};
  film.onerror=()=>{$('loading').hidden=false;$('loading').textContent='영상을 불러오지 못했습니다. 3D에서 비교를 눌러 주세요.';};
  $('back').onclick=()=>seek(index-1);$('forward').onclick=()=>seek(index+1);
  $('play').onclick=toggle;
  $('seek').oninput=e=>seek(+e.target.value);
  $('speed').onclick=()=>{
    const slow=film.playbackRate===1;
    film.playbackRate=slow?.5:1;
    $('speed').textContent=slow?'½×':'1×';
    $('speed').setAttribute('aria-pressed',String(slow));
    $('speed').setAttribute('aria-label',slow?'원래 속도로 재생':'절반 속도로 재생');
  };
  $('boundary').oninput=()=>{labels();display();};
  $('boundary').ondblclick=()=>{$('boundary').value=50;labels();display();};
  $('full').hidden=!document.fullscreenEnabled;
  $('full').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await $('player').requestFullscreen();}
    catch{$('full').hidden=true;}
  };
  choices.forEach(e=>e.onclick=()=>choose(e.dataset.case));
  modes.forEach(e=>e.onclick=()=>setLayout(e.dataset.layout));
  addEventListener('resize',()=>{labels();display();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){wantPlay=false;film.pause();}});
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||e.isComposing)return;
    if(e.code==='Space'&&!e.target.closest('button,a')){e.preventDefault();toggle();}
    if(e.code==='Comma')seek(index-1);
    if(e.code==='Period')seek(index+1);
    if(e.code==='Digit1')setLayout('a');
    if(e.code==='Digit2')setLayout('b');
    if(e.code==='Digit0')setLayout('both');
  });
  choose(Object.hasOwn(pairs,params.get('view'))?params.get('view'):'walk',true);
})();
