// A paper notice keeps a single irradiance chart even where its edge curls
// away from the wall. UVs include both the ink and the formerly flat chart.
import {randomSource,add,mul,mix,sub,cross,norm,tau} from './mesh.mjs';

export function paperGeometry(batch,key,out){
  const start=batch.position.length/3-4,cols=18,rows=24;
  const p=batch.position.splice(start*3,12),style=batch.color.splice(start*4,16);
  const uv=batch.uv.splice(start*4,16);
  batch.normal.length=3*start;batch.index.length-=6;
  const pos=i=>p.slice(i*3,i*3+3);
  const r=randomSource(8932+key.charCodeAt(1)*269);
  const wear=r(.24,.72),corner=key==='timeNotice'||key==='washNotice'?1:-1;
  const at=(u,v)=>{
    const left=mix(pos(0),pos(3),v),right=mix(pos(1),pos(2),v);
    const a=corner===1?u:1-u;
    const lift=Math.max(0,(a-v-.768)/.232);
    const fold=Math.max(0,1-12*Math.abs(u-.47-.038*v));
    const loose=1.-Math.pow(v,4);
    const bow=.0017+.00135*Math.sin(u*19+v*3)+.00088*Math.sin(52*u-6*v);
    const z=.002+loose*(bow+wear*.082*lift*lift+.004*fold*fold);
    return add(mix(left,right,u),mul(out,z));
  };
  for(let j=0;j<=rows;j++){
    for(let i=0;i<=cols;i++){
      const u=i/cols,v=j/rows;
      const x=u+(i===0?r(0,.003):i===cols?r(-.003,0):0.);
      const y=j===0?v+r(.0004,.011):v;
      const point=at(x,y);
      const N=norm(cross(sub(at(x+.003,y),at(x-.003,y)),sub(at(x,y+.003),at(x,y-.003))));
      batch.position.push(...point);batch.normal.push(...N);
      batch.color.push(...style.slice(0,4));
      for(let k=0;k<4;k++)batch.uv.push(uv[k]+(uv[k+4]-uv[k])*x+(uv[k+12]-uv[k])*y);
      if(i===cols||j===rows)continue;
      const a=start+j*(cols+1)+i,b=a+cols+1;
      batch.index.push(a,a+1,b+1, a,b+1,b);
    }
  }
}

// Screen-printed paper signs. Sizes below are in 640 x 960 printer's units.
export function drawNotices(g,tile) {
  const navy='#203f48',paper='#e3d6b5',red='#a33b25',blue='#2b646d';
  const sans='"Malgun Gothic","Noto Sans KR",sans-serif',latin='Bahnschrift,Arial,sans-serif';
  function rect(x,y,w,h,col=navy){g.fillStyle=col;g.fillRect(x,y,w,h)}
  function path(d,col=navy,stroke=0){
    const p=new Path2D(d);
    if(stroke){g.lineWidth=stroke;g.strokeStyle=col;g.stroke(p)}
    else {g.fillStyle=col;g.fill(p)}
  }
  function round(x,y,r,col,stroke=0){
    g.beginPath();g.arc(x,y,r,0,tau);
    if(stroke){g.lineWidth=stroke;g.strokeStyle=col;g.stroke()}else {g.fillStyle=col;g.fill()}
  }
  function type(s,x,y,size,col=navy,font=sans,width=533,align='center'){
    g.font='bold '+size+'px '+font;g.fillStyle=col;g.textAlign=align;g.textBaseline='middle';
    g.fillText(s,x,y,width);
  }
  function sheet(id,heading,mark,draw){
    tile(id,paper,(w,h)=>{
      g.save();g.scale(w/640,h/960);
      const r=randomSource(773+id.charCodeAt(0)*63);
      const edge=r(12,25);
      g.strokeStyle=navy;g.lineWidth=3;g.strokeRect(29,28,582,902);
      // A small municipal crest, with lane water beneath a swimming arch.
      round(76,80,29,blue);
      path('M56 82 A20 22 0 0 1 96 82 M55 88 Q62 82 69 88 T83 88 T97 88',paper,5);
      type('해무시립수영장',117,78,29,navy,sans,264,'left');
      type('관리 '+mark+'호',581,80,23,red,sans,172,'right');
      rect(47,121,545,3);rect(47,129,545,1);
      type(heading,320,201,82,navy,sans,514);
      draw();
      rect(50,837,540,3);
      type('해 무 시   시 설 관 리 과',307,878,29,navy);
      g.save();g.translate(533,871);g.rotate(-.102);g.globalAlpha=.77;
      g.strokeStyle=red;g.lineWidth=4;g.strokeRect(-44,-42,88,84);
      type('관리',0,-22,32,red);type('소장',0,16,32,red);
      g.restore();
      // Humidity, tide stains, a folded spine, foxing and tears in the margins.
      g.save();
      for(const [x,y,radius] of [[r(12,187),988,r(108,216)],[632,r(286,701),r(100,246)],[0,0,117]]){
        const gradient=g.createRadialGradient(x,y,0,x,y,radius);
        gradient.addColorStop(0,'#6b431e72');gradient.addColorStop(.72,'#97562f25');
        gradient.addColorStop(.929,'#95632d35');gradient.addColorStop(.964,'#89582b52');gradient.addColorStop(1,'#835e2400');
        rect(0,0,640,960,gradient);
      }
      for(let i=0;i<7400;i++){
        const x=r(0,640),y=r(0,960),edge=Math.min(x,y,640-x,960-y);
        const f=edge<43?1.9:.7;
        round(x,y,Math.max(.24,r(.18,1.84)*f),r()<.7?'#4f270d47':'#fdf5c939');
      }
      for(let i=0;i<160;i++){
        const y=i*6;
        const x=300+y*.024+r(-1,1);
        rect(x-5,y,4,6,'#46251423');rect(x,y,1.9,6,'#fdf4c594');
        rect(r(0,640),y,r(2,9),.9,'#391a1425');
      }
      for(const [x,y] of [[75,25],[565,25]]){
        g.save();g.translate(x,y);g.rotate(r(-.19,.19));
        rect(-55,-20,110,41,'#b5995d85');rect(-55,21,110,2,'#43342451');
        rect(-52,-13,105,1,'#fff3c579');
        round(0,0,9,'#6f351e');round(1,0,6,'#413728');round(0,-2,3,'#bf9c63');
        g.restore();
      }
      g.globalCompositeOperation='destination-out';
      for(let i=0;i<42;i++){
        const x=r(0,640),y=r(0,960);
        round(r()<.5?636:4,y,r(1,5),navy);
        path('M'+x+' 960 l'+r(-11,9)+' '+(-r(3,edge))+' l'+r(1,14)+' 31Z');
      }
      path('M-1 877 L14 889 18 912 44 927 46 940 98 962 -1 967Z');
      g.restore();g.restore();
    });
  }
  sheet('laneNotice','레 인 안 내','12',()=>{
    rect(51,269,538,422,blue);
    for(let i=0;i<3;i++){
      const x=69+i*172,c=i===2?red:navy;
      rect(x,286,158,384,paper);
      round(x+79,346,43,c);type(String(i+1),x+79,349,66,paper,latin);
      type(['초 급','중 급','상 급'][i],x+79,613,43,c,sans,126);
      g.save();g.translate(x+37,416);
      path('M0 11 V127 M-17 104 L0 130 17 104 M84 131 V14 M67 35 L84 10 101 35',c,9);
      g.restore();
    }
    type('오른쪽으로 수영합시다',320,755,46,red);
    type('출발은 앞사람과 간격을 두고',320,806,26);
  });
  sheet('washNotice','입수 전 샤워','03',()=>{
    round(320,492,213,blue);
    g.save();g.translate(319,483);g.rotate(-.58);
    path('M-23 -175 L-23 -120 Q-93 -119 -106 -63 L106 -63 Q92 -119 23 -120 L23 -175Z',paper);
    rect(-113,-54,226,17,paper);
    for(let i=-3;i<=3;i++)for(let j=0;j<4;j++){
      const x=i*(30+j*3),y=-12+j*43;
      if(x*x+y*y<28800)path('M'+x+' '+y+' l-6 18 q5 14 12 0Z',paper);
    }
    g.restore();
    type('먼저 몸을 씻어 주세요',320,759,47,red);
    type('깨끗한 물은 모두의 건강입니다',320,806,25);
  });
  sheet('timeNotice','이 용 시 간','01',()=>{
    const rows=[['새 벽 반','06:00 — 08:00'],['오 전 반','09:00 — 12:00'],['오 후 반','13:00 — 17:00'],['저 녁 반','18:00 — 20:00']];
    for(const [i,[a,b]] of rows.entries()){
      const y=283+96*i;
      rect(56,y,173,95,navy);rect(52,y,536,3);
      type(a,142,y+45,37,paper);type(b,411,y+47,44,navy,latin,325);
      rect(584,y,4,98);
    }
    rect(52,667,536,4);
    type('매주 월요일은 쉽니다',320,749,45,red);
    type('입장권은 당일에 한하여 유효합니다',320,801,24);
  });
  sheet('lockerNotice','보 관 함','09',()=>{
    rect(91,281,458,409,blue);
    for(let i=0;i<3;i++){
      const x=110+141*i;
      rect(x,299,134,367,paper);
      for(let j=0;j<3;j++)rect(x+29,338+j*16,76,6);
      round(x+21,474,8,navy);
    }
    g.save();g.translate(346,484);g.rotate(.55);
    path('M-14 50 H14 V178 H-44 V153 H-14 V132 H-36 V115 H-14 Z',navy);
    round(0,0,71,paper);round(0,0,62,red);round(0,0,41,paper);g.restore();
    type('열쇠를 꼭 돌려주세요',320,758,45,red);
    type('귀중품은 매표소에 맡겨 주십시오',320,802,25);
  });
}
