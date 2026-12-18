'use strict';
(() => {
  const $=id=>document.getElementById(id), steps=globalThis.haemuSteps, total=steps.length;
  const number=i=>String(i+1).padStart(2,'0'), path=i=>'img/'+String(i).padStart(2,'0')+'.webp';
  const strip=$('strip'), boundary=$('boundary'), compare=$('compare');
  const editionNames={plan:'구조 재구성',hall:'첫 저장본',walls:'벽 작업본',floors:'바닥 작업본',sun:'조명 작업본',camera:'카메라 작업본'};
  const buttons=[];
  const category=i=>i<7?'공간 만들기':i<12?'빛과 물 들이기':i<14?'재질 다듬기':i===14?'햇빛 다듬기':'움직임 다듬기';
  let index=0,playing=false,timer,split=false;
  strip.style.setProperty('--total',total);
  steps.forEach(([title],i)=>{
    const button=document.createElement('button');
    button.title=number(i)+' · '+title;
    button.setAttribute('aria-label',button.title);
    const thumbnail=new Image();
    thumbnail.alt='';thumbnail.src=path(i);
    button.append(thumbnail,number(i));
    button.addEventListener('click',()=>move(i));
    strip.append(button);
    buttons.push(button);
  });
  function position(){
    $('stage').style.setProperty('--split',boundary.value+'%');
    boundary.setAttribute('aria-valuetext','이전 단계 '+boundary.value+'%');
  }
  function setSplit(value){
    split=!!index&&value;
    compare.setAttribute('aria-pressed',String(split));
    $('stage').classList.toggle('compare',split);
    boundary.value=50;
    position();
  }
  function draw(i){
    index=Math.max(0,Math.min(i,total-1));
    const [title,cue,story,file,edition]=steps[index];
    const id=number(index);
    $('now').src=path(index);
    $('now').alt=id+'단계 '+title;
    $('previous').src=path(Math.max(0,index-1));
    $('old').textContent=index?number(index-1)+' '+steps[index-1][0]:'';
    $('new').textContent=id+' '+title;
    $('motion').hidden=edition!=='camera';
    $('title').textContent=title;
    $('cue').textContent=cue;
    $('text').textContent=story;
    $('num').textContent=id;
    $('count').textContent=id+' / '+total;
    $('type').textContent=category(index);
    $('source').textContent=editionNames[edition];
    const ref=edition==='plan'?'main':edition==='camera'?'v1.3.0':'stage-'+edition;
    $('code').textContent=file+' ↗';
    $('code').href='https://github.com/onlywant-ai/haemu-baths/blob/'+ref+'/'+file;
    $('code').setAttribute('aria-label',editionNames[edition]+'의 '+file+' 소스 열기');
    $('back').disabled=compare.disabled=!index;
    $('forward').disabled=index===total-1;
    buttons.forEach((b,i)=>b.setAttribute('aria-current',String(i===index)));
    const b=buttons[index];
    if(strip.scrollWidth>strip.clientWidth)strip.scrollLeft+=b.getBoundingClientRect().left-
      strip.getBoundingClientRect().left-strip.clientWidth*.5+b.clientWidth*.5;
    if(!index)setSplit(false);
    refresh();
  }
  function refresh(){
    $('play').innerHTML=playing?'<span aria-hidden="true">Ⅱ</span> 일시 정지':
      '<span aria-hidden="true">▶</span> '+(index===total-1?'처음부터 재생':index?'이어서 재생':'순서대로 재생');
  }
  function pause(){clearTimeout(timer);playing=false;refresh()}
  function move(i){pause();draw(i)}
  function next(){
    if(!playing)return;
    if(index===total-1){pause();return}
    draw(index+1);
    if(index===total-1)pause();
    else timer=setTimeout(next,2600);
  }
  function play(){
    if(playing)return pause();
    setSplit(false);
    if(index===total-1)draw(0);
    playing=true;refresh();
    timer=setTimeout(next,2600);
  }
  $('play').onclick=play;
  $('back').onclick=()=>move(index-1);
  $('forward').onclick=()=>move(index+1);
  compare.onclick=()=>{pause();setSplit(!split)};
  boundary.oninput=position;
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  document.addEventListener('keydown',e=>{
    if(e.target===boundary||e.altKey||e.ctrlKey||e.metaKey)return;
    const dest={ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:total-1}[e.key];
    if(Number.isInteger(dest)){e.preventDefault();move(dest)}
    if(e.key===' '&&e.target===document.body){e.preventDefault();play()}
    if(e.key==='Escape'){pause();setSplit(false)}
  });
  $('caption').textContent='01–07은 장면을 만드는 코드로 구조를 재구성했습니다. 08–'+total+
    ' 단계는 보관한 실행본을 같은 위치에서 촬영했습니다. 좌우 방향키로 이동하고 전후 비교에서 경계선을 움직여 보세요.';
  const first=Number(new URLSearchParams(location.search).get('step'));
  draw(first>=1&&first<=total&&Number.isInteger(first)?first-1:total-1);
})();
