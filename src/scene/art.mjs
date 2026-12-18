// One atlas for the inlaid mural, hand-lettered signs and four paper notices.
// Geometry uses the same layout in Node and the browser.
import { drawNotices,paperGeometry } from './notices.mjs';
import { M } from './palette.mjs';
import { add,mul,tau,pi } from './mesh.mjs';

const W=4096,H=3072;
const rect={
  mural:[0,0,3072,1376], title:[0,1380,2048,498],clock:[2052,1380,496,496],
  shower:[0,1884,816,185], stair:[820,1884,816,185], storage:[1640,1884,816,185],
  exit:[0,2074,816,185], depth:[820,2074,504,185], closed:[1330,2074,816,185],
  safety:[0,2266,528,790], laneNotice:[536,2266,528,790], meet:[1072,2266,528,790],
  washNotice:[3080,8,656,984], timeNotice:[3080,1004,656,984], lockerNotice:[3080,2000,656,984],
  noDive:[1610,2266,416,416], valve:[2030,2266,416,416],
  faded:[2456,2266,602,786], directions:[1610,2690,830,356],
};
for(let i=0;i<16;i++)rect['n'+i]=[2552+(i%4)*130,1381+Math.floor(i/4)*115,126,110];

export function painting(w,key,origin,width,height,yaw=0,roll=0) {
  const [x,y,b,h]=rect[key];
  const u=(x+2)/W,v=1-(y+h-2)/H,s=(x+b-2)/W,t=1-(y+2)/H;
  const X=[Math.cos(yaw),0,-Math.sin(yaw)],Y=[0,1,0];
  const d=mul(add(mul(X,Math.cos(roll)),mul(Y,Math.sin(roll))),width/2);
  const e=mul(add(mul(Y,Math.cos(roll)),mul(X,-Math.sin(roll))),height/2);
  const corner=(a,b)=>add(origin,add(mul(d,a),mul(e,b)));
  const paper=key.endsWith('Notice'),mural=key==='mural';
  const surface=mural?[.73,.802,.811,26,17]:paper?[.88,.814,.694,27,9]:M.art;
  w.face(surface,corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1),null,[u,v,s,v,s,t,u,t]);
  if(paper)paperGeometry(w.current,key,[Math.sin(yaw),0,Math.cos(yaw)]);
}

export function createArtwork(mosaic) {
  const canvas=document.createElement('canvas');
  canvas.width=W;canvas.height=H;
  const g=canvas.getContext('2d');
  const ink='#17393c',jade='#22656a',rust='#b74321',ivory='#f5e5bb',paper='#dac189';
  const sans='"Noto Sans KR","Malgun Gothic",sans-serif';
  const serif='"Noto Serif KR",Batang,serif';
  const condensed='"Bahnschrift","Arial Narrow",Arial,sans-serif';
  function text(label,x,y,size,color,family=sans,weight=800,align='center'){
    g.font=weight+' '+size+'px '+family;g.fillStyle=color;
    g.textAlign=align;g.textBaseline='middle';g.fillText(label,x,y);
  }
  function box(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h);}
  function disc(x,y,r,c){g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=c;g.fill();}
  function ring(x,y,r,c,thick){g.beginPath();g.arc(x,y,r,0,tau);g.strokeStyle=c;g.lineWidth=thick;g.stroke();}
  function line(x,y,a,b,c,thick){g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.strokeStyle=c;g.lineWidth=thick;g.stroke();}
  function path(s,c,stroke=0){
    const p=new Path2D(s);
    if(stroke){g.lineWidth=stroke;g.strokeStyle=c;g.stroke(p);}
    else {g.fillStyle=c;g.fill(p);}
  }
  function frame(w,h,inset,c,thick){g.strokeStyle=c;g.lineWidth=thick;g.strokeRect(inset,inset,w-inset*2,h-inset*2);}
  function tile(name,color,draw){
    const [x,y,w,h]=rect[name];
    g.save();g.translate(x,y);g.beginPath();g.rect(0,0,w,h);g.clip();
    if(color)box(0,0,w,h,color);
    draw(w,h);
    g.restore();
  }
  tile('mural',null,(w,h)=>g.drawImage(mosaic,0,0,w,h));
  tile('title',ink,(w,h)=>{
    frame(w,h,18,paper,11);frame(w,h,34,jade,4);
    text('해 무   시 립 수 영 장',w*.5,184,181,ivory,serif);
    text('H A E M U    •    M U N I C I P A L    B A T H S     /     1 9 7 8',w*.5,370,54,paper,condensed);
  });
  tile('clock',null,()=>{
    disc(248,248,247,ink);disc(248,248,230,ivory);ring(248,248,206,ink,3);
    g.save();g.translate(248,248);
    for(let i=0;i<60;i++){
      g.rotate(tau/60);line(0,-216,0,i%5?-202:-189,ink,i%5?3:9);
    }
    for(let i=1;i<=12;i++)text(String(i),Math.sin(i*pi/6)*156,-Math.cos(i*pi/6)*156,55,ink,condensed);
    line(-12,17,77,76,ink,18);line(0,0,-158,-69,ink,12);line(-17,26,107,-175,rust,4);disc(0,0,17,rust);
    g.restore();
  });
  for(const [key,str,color,bg] of [
    ['shower','세  척  실   •   샤 워',ivory,jade],['stair','2 층    탈 의 실   ↗',ink,ivory],
    ['storage','기  계  실',ivory,ink],['exit','←   수   영   장',ivory,jade],
    ['closed','시 설 점 검 중',ivory,rust],['depth','1.62 M',ink,ivory]]){
    tile(key,bg,(w,h)=>{frame(w,h,11,color,5);text(str,w*.5,h*.49,key==='depth'?103:88,color,key==='depth'?condensed:sans);});
  }
  for(let i=0;i<16;i++){
    tile('n'+i,ivory,()=>text(String(i+1).padStart(2,'0'),64,56,81,ink,condensed));
  }
  tile('noDive',ivory,()=>{
    ring(208,208,186,rust,26);
    disc(264,204,26,ink);
    path('M77 150 L152 124 L253 167 L317 250 L219 191 L135 160 L79 173Z',ink);
    for(let j=0;j<2;j++)for(let i=0;i<4;i++){
      g.beginPath();g.arc(117+61*i,249+39*j,31,0,pi);g.strokeStyle=jade;g.lineWidth=11;g.stroke();
    }
    line(80,80,336,336,rust,25);
  });
  tile('valve',ivory,()=>{
    ring(208,208,197,ink,15);
    for(let i=0;i<45;i++){
      const t=(i/44*1.5-.75)*pi;
      line(208+Math.sin(t)*173,208-Math.cos(t)*173,208+Math.sin(t)*137,208-Math.cos(t)*137,i>35?rust:ink,4);
    }
    text('kg / cm²',208,277,29,ink);line(208,208,110,131,rust,9);disc(208,208,13,ink);
  });
  tile('safety',ivory,(w,h)=>{
    frame(w,h,14,ink,6);box(27,23,w-54,127,ink);
    text('안전 수칙',w/2,78,64,ivory);
    for(const [i,s] of ['입수 전 준비운동','물속에서 장난 금지','수영모를 씁시다','뛰어다니지 맙시다','음식물 반입 금지','질서를 지킵시다'].entries()){
      text('0'+(i+1),69,207+i*78,31,rust);
      text(s,118,207+i*78,34,ink,sans,700,'left');line(42,245+i*78,483,245+i*78,jade,2);
    }
    text('해무시 시설관리과',w/2,716,37,jade);
  });
  drawNotices(g,tile);
  tile('meet',paper,(w,h)=>{
    box(0,0,w,78,ink);text('제 1 7 회',264,42,38,ivory);
    text('시민 수영 대회',264,145,64,ink);
    for(let i=-1;i<5;i++)line(i*167,236,i*167-258,639,i%2?jade:ivory,114);
    disc(268,419,76,rust);path('M-15 527 Q135 328 385 365 L511 461 L340 430 L-15 620Z',ink);
    box(0,622,w,170,ivory);text('9 . 2 1    일 요 일',264,680,53,rust);
    text('해 무 시 립 수 영 장',264,751,28,ink);
  });
  tile('faded',ivory,(w,h)=>{
    frame(w,h,20,rust,10);text('알 림',w/2,105,85,rust,serif);
    text('시설 보수 공사',w/2,241,58,ink);text('임시 휴장',w/2,350,78,ink);
    line(67,444,535,444,ink,4);text('개장일은 추후 공지',w/2,495,44,ink);
    text('해무시 시설관리과',w/2,666,41,jade);
  });
  tile('directions',ink,(w,h)=>{
    frame(w,h,12,ivory,6);text('←  본 관       탈의실  ↑',w/2,101,67,ivory);text('세 척 실    •    0 1',w/2,249,70,paper);
  });
  return canvas;
}
