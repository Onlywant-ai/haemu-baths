import { M, POOL, UPSTAIRS, WINDOWS, SUPPORTS, mat, tint } from './palette.mjs';
import { add, mix, mul, arc, pi, tau, randomSource } from './mesh.mjs';
import { tileBox } from './tiles.mjs';
import { GLASS_X } from './daylight.mjs';

export function basin(w) {
  const {end:z,wall:x,bottom:y,steps,tread,halfStair:s}=POOL;
  // Walkable apron. Only the top is needed, the tiled basin walls close the lip.
  function deck(a,b,c,d) {
    w.face(M.deck,[a,0,d],[b,0,d],[b,0,c],[a,0,c]);
  }
  deck(-8.72,-x,-15.51,15.51);
  deck(x,11.54,-15.51,15.51);
  deck(-x,x,z,15.51);deck(-x,x,-15.51,-z);
  w.face(M.basin,[-x,y,z],[x,y,z],[x,y,-z],[-x,y,-z]);
  // Opaque foundations keep grazing sun from passing through the underside.
  w.box(M.grey,[-6.97,-1.03,0],[3.36,1.99,31.05]);
  w.box(M.grey,[8.56,-1.03,0],[6.54,1.99,31.05]);
  for(const k of [-1,1])w.box(M.grey,[0,-1.03,k*13.265],[10.7,1.99,4.46]);
  for (const k of [-1,1]) {
    tileBox(w,M.poolLining,[k*(x+.1),y/2,0],[.2,-y,z*2],[k===1?2:3],'pool',k===1?59:55);
    w.box(M.edgeTile,[k*(x+.075),.015,0],[.27,.085,z*2+.4]);
    w.box(M.deepTile,[k*(x+.28),.004,0],[.12,.012,z*2+.6]);
    w.box(M.edgeTile,[k*(x+.46),.006,0],[.18,.018,z*2+.8]);
    w.box(M.iron,[k*(x+.6),.007,0],[.082,.016,z*2+1]);
    for(let i=-127;i<=127;i++)w.box(M.grey,[k*(x+.6),.018,i*.09],[.09,.021,.027],null,32);
    const dx=(s+x)*.5*k;
    tileBox(w,M.poolLining,[dx,y/2,z+.12],[x-s,-y,.24],[0],'pool');
    w.box(M.edgeTile,[dx,.017,z+.075],[x-s,.078,.27]);
    w.box(M.deepTile,[dx,.004,z+.28],[x-s,.012,.12]);
  }
  tileBox(w,M.poolLining,[0,y/2,-z-.1],[x*2,-y,.2],[1],'pool');
  w.box(M.edgeTile,[0,.015,-z-.07],[x*2,.085,.27]);
  w.box(M.deepTile,[0,.004,-z-.28],[x*2,.012,.12]);
  for(let i=0;i<steps;i++) {
    const level=y*i/steps,front=z-(i+1)*tread;
    w.box(M.edgeTile,[0,(y+level)/2,front+tread/2],[s*2,level-y,tread],null,34);
    w.box(M.deepTile,[0,level-.015,front+.024],[s*2+.02,.047,.07]);
    w.box(M.edgeTile,[0,level-.006,front+.079],[s*2,.026,.028]);
  }
  for(const k of [-1,1]) {
    const X=k*(s-.25);
    const path=[[X,0,z+.63],[X,.72,z+.63],
      ...arc(6,0,pi*.5,t=>[X,.72+.15*Math.sin(t),z+.48+.15*Math.cos(t)]).slice(1),
      [X,.87,z-.18],[X,.85,z-.32],[X,y+.91,z-steps*tread-.15],[X,y+.88,z-steps*tread-.25],
      ...arc(6,pi*.5,pi,t=>[X,y+.73+.15*Math.sin(t),z-steps*tread-.25+.15*Math.cos(t)]).slice(1),
      [X,y,z-steps*tread-.4]];
    w.tube(M.inox,path,.039,12);
    for(const p of [path[0],path.at(-1),[X,-.72,z-1.74]]) {
      w.rod(M.pipe,p,add(p,[0,.065,0]),.093,12,.066);
    }
    w.rod(M.inox,[X,-.72,z-1.74],[X,.205,z-1.74],.027,10);
    w.block(X,z-1.53,.08,4.36,y,2.6);
  }
}

function archedWindow(w,z,index) {
  const x=-8.5, r=1.68, cy=5.57, sill=1.12, high=8.22;
  const frameX=GLASS_X;
  const pos=(u,v,X=frameX)=>[X,v,z+u];
  const point=(t,R=r,X=frameX)=>pos(R*Math.cos(t),cy+R*Math.sin(t),X);
  const N=24;
  w.box(M.cement,[x-.24,sill/2,z],[.48,sill,4.4],null,4);
  tileBox(w,M.turquoise,[x+.015,.49,z],[.065,.98,4.4],[3],'sill');
  w.box(M.blue,[x+.03,1.001,z],[.08,.066,4.4]);
  w.box(M.arch,[x+.01,1.09,z],[.7,.175,2*r+.56]);
  for(const k of [-1,1]) {
    w.box(M.plaster,[x-.24,(high+sill)/2,z+k*(r+2.2)/2],[.48,high-sill,2.2-r]);
    w.box(M.arch,[x+.055,(cy+sill)/2,z+k*(r+.083)],[.2,cy-sill,.166]);
    w.box(M.cement,[x+.07,cy-.096,z+k*(r+.09)],[.31,.19,.36]);
    w.box(M.frame,pos(k*r,(sill+cy)*.5),[.092,cy-sill,.086]);
  }
  for(let j=0;j<N;j++){
    const a=pi*j/N,b=pi*(j+1)/N;
    const A=point(a,r,x),B=point(b,r,x);
    const C=[x,high,B[2]],D=[x,high,A[2]];
    w.face(M.plaster,A,B,C,D);
    const E=point(a,r,x-.48),F=point(b,r,x-.48);
    w.face(M.cement,B,A,E,F);
    w.face(M.plaster,F,E,[x-.48,high,E[2]],[x-.48,high,F[2]]);
    const outer=j===N/2||j===N/2-1?r+.285:r+.18;
    const X=x+.148;
    w.face(tint(M.arch,1-w.random(0,.09)),point(b,r-.02,X),point(a,r-.02,X),point(a,outer,X),point(b,outer,X));
    w.face(M.cement,point(a,r-.02,X),point(b,r-.02,X),B,A);
    w.face(M.arch,point(b,outer,X),point(a,outer,X),point(a,outer,x),point(b,outer,x));
  }
  w.tube(M.frame,arc(N,0,pi,t=>point(t)),.049,7);
  w.tube(M.frame,arc(N,0,pi,t=>point(t,.48)),.028,6);
  for(let i=1;i<=7;i++) {
    const a=i*pi/8;
    w.beam(M.frame,point(a,.47),point(a,r),.032,.045);
  }
  for(let j=0;j<=5;j++)w.box(M.frame,pos(0,sill+(cy-sill)*j/5),[.082,j===5?.087:.043,r*2]);
  for(let i=1;i<6;i++) {
    const u=r*(i/3-1);
    w.box(M.frame,pos(u,(cy+sill)*.5),[.078,cy-sill,i===3?.064:.029]);
  }
  // A few dirty panes survive. They are transmissive and never enter the occlusion BVH.
  const saved=w.current; w.current=w.batches.glazing;
  for(let i=0;i<6;i++)for(let j=0;j<5;j++){
    const a=r*(i/3-1),b=a+r/3,t=sill+(cy-sill)*j/5,v=t+(cy-sill)/5;
    if(w.random()<.23)continue;
    const glass=tint(M.glass,w.random(.63,1.13));
    if(w.random()<.13)w.tri(glass,pos(a,t),pos(a,v),pos(b,v));
    else w.face(glass,pos(a,t),pos(a,v),pos(b,v),pos(b,t));
  }
  for(let i=0;i<N;i++) {
    const a=i*pi/N,b=(i+1)*pi/N;
    const m=mat(11,Math.floor(i/3)%2===0?'6faba3':'ffbd67',0);
    w.face(m,point(a,1.38),point(a),point(b),point(b,1.38));
  }
  w.current=saved;
}
export function roof(w) {
  // A low barrel vault intersected by two long rows of broken wired rooflights.
  const mid=1.45,r=10.12,h=4.35,y=8.17;
  const num=32;
  const at=(t,z,delta=0)=>[mid-r*Math.cos(t),y+h*Math.sin(t)+delta,z];
  for(let i=0;i<num;i++){
    const t=i*pi/num,u=(i+1)*pi/num;
    if(i===7||i===8||i===19){
      for(let j=0;j<28;j++) {
        const z=-15.4+j*1.1;
        w.beam(M.strut,at(t,z),at(u,z),.051,.095);
        const v=w.random();
        if(v>.11) {
          const prev=w.current;
          if(v<.68)w.current=w.batches.glazing;
          const m=v<.68?M.glass:M.ceiling;
          w.face(m,at(t,z),at(u,z),at(u,z+1.1),at(t,z+1.1));
          w.current=prev;
        }
      }
    }else w.face(M.ceiling,at(t,-15.57),at(u,-15.57),at(u,15.57),at(t,15.57));
    if(i%4===0 || i===7 || i===9 || i===19){
      w.beam(M.strut,at(t,-15.45,-.068),at(t,15.45,-.068),.13,.15);
    }
    for(const sign of [-1,1]){
      const z=sign*15.45;
      const A=at(t,z), B=at(u,z);
      const a=[A[0],8.1,z],b=[B[0],8.1,z];
      if(sign===-1) w.face(M.plaster,a,b,B,A);
      else w.face(M.plaster,b,a,A,B);
    }
  }
  for(const z of SUPPORTS) {
    const p=(i,dy)=>at(i*pi/num,z,dy);
    for(let i=0;i<num;i++){
      const a=p(i,-.18),b=p(i+1,-.18);
      const d=p(i,-.73),c=p(i+1,-.73);
      w.beam(M.strut,a,b,.175,.188,[0,0,1]);
      w.beam(M.strut,d,c,.13,.129,[0,0,1]);
      w.beam(M.iron,i%2===0?a:d,i%2===0?c:b,.069,.09,[0,0,1]);
      if(i%4===0) w.beam(M.iron,a,d,.072,.108);
    }
    for(const sign of [-1,1]){
      const x=mid+sign*(r-.28);
      w.box(M.strut,[x,7.12,z],[.25,1.95,.27]);
      w.beam(M.strut,[x,6.59,z],[x-sign*2.1,9.92,z],.15,.185);
      w.box(M.iron,[x,6.52,z],[.42,.18,.5]);
    }
  }
}
export function perimeter(w) {
  WINDOWS.forEach((z,i)=>archedWindow(w,z,i));
  for(const z of SUPPORTS){
    pier(w,M.plaster,-8.39,z,0,7.96,.33,.66);
    w.box(M.arch,[-8.34,1.16,z],[.45,.18,.83]);
    w.box(M.cement,[-8.32,.54,z],[.46,1.08,.76]);
    w.box(M.arch,[-8.35,6.41,z],[.49,.27,.92]);
  }
  w.box(M.arch,[-8.43,7.89,0],[.42,.34,30.8]);
  for(const z of [-15.4,15.4]) {
    const k=Math.sign(z);
    w.box(M.plaster,[1.45,4.1,z+.18*k],[20.55,8.2,.36]);
    tileBox(w,M.porcelain,[1.45,1.04,z-.034*k],[19.92,2.08,.072],[k>0?0:1],'hall');
    w.box(M.deepTile,[1.45,.28,z-.068*k],[19.92,.54,.065]);
    w.box(M.turquoise,[1.45,1.96,z-.067*k],[19.92,.18,.067]);
    w.box(M.arch,[1.45,2.12,z-.055*k],[19.92,.12,.18]);
    w.box(M.arch,[1.45,7.96,z-.09*k],[19.92,.21,.33]);
    for(const x of [-7.88,-6.34,5.79,7.3,10.83]) {
      w.box(M.cement,[x,4.06,z-.14*k],[.45,8.12,.33]);
      w.box(M.deepTile,[x,1.02,z-.28*k],[.49,2.04,.16]);
      w.box(M.arch,[x,2.12,z-.23*k],[.57,.18,.44]);
    }
  }
  // Openings into the washhouse are geometry, not portals.
  for(const [a,b] of [[-15.4,-12],[-9.6,-5.5],[-3.1,15.4]]) {
    const z=(a+b)*.5;
    w.box(M.plaster,[11.54,1.49,z],[.28,2.98,b-a]);
    tileBox(w,M.turquoise,[11.375,.9,z],[.075,1.8,b-a],[2],'hall');
    w.box(M.blue,[11.352,1.79,z],[.085,.15,b-a]);
    w.block(11.5,z,.28,b-a);
  }
  for(const z of [-10.8,-4.3]) {
    for(const k of [-1,1]) w.box(M.darkWood,[11.5,1.37,z+1.19*k],[.44,2.74,.13]);
    w.box(M.darkWood,[11.5,2.72,z],[.44,.15,2.51]);
    w.box(M.cement,[11.54,2.88,z],[.28,.22,2.4]);
  }
  w.box(M.plaster,[11.54,5.6,0],[.28,5.24,30.8]);
  w.box(M.arch,[11.37,7.85,0],[.27,.29,30.8]);
}

// Ornamental crescent and vertical bar rail with a timber cap.
function railing(w,a,b,level) {
  const n=Math.round(Math.hypot(b[2]-a[2],b[0]-a[0])/1.06);
  const p=(s,h)=>add(mix(a,b,s/n),[0,h+level,0]);
  for(let i=0;i<=n;i++) {
    w.beam(M.iron,p(i,.01),p(i,1.1),.051,.053);
    w.beam(M.bronze,p(i,.028),p(i,.12),.115,.11);
    if(i===n)break;
    for(let j=1;j<=3;j++)w.beam(M.iron,p(i+j*.25,.16),p(i+j*.25,.96),.023);
    w.tube(M.iron,arc(12,0,tau,t=>p(i+.5+.33*Math.cos(t),.55+.32*Math.sin(t))),.018,5);
  }
  for(const t of [.16,.95,1.04])w.beam(M.iron,p(0,t),p(n,t),.047,.047);
  w.beam(M.darkWood,p(0,1.108),p(n,1.108),.108,.079);
}
// Worn outer corners on the columns. The major faces stay planar, while the
// width of each chamfer changes along the height where chunks have fallen off.
function pier(w,m,x,z,y0,y1,width,depth) {
  const r=randomSource(Math.round((41.87+z)*529135+y0*7123));
  const a=width*.5,b=depth*.5;
  const center=r(y0+.17,y1-.23),weak=Math.floor(r(0,4));
  const lifts=[y0,center-.125,center-.043,center-.024,center+.012,center+.064,center+.147,y1];
  let prior;
  for(let j=0;j<lifts.length;j++){
    const y=lifts[j];
    const corners=Array.from({length:4},(_,i)=>r(.008,.018)+
      (i===weak?[0,.002,.016,.029,.055,.03,0,0][j]:r(0,.005)));
    const [u,v,q,t]=corners;
    const ring=[[-a,-b+u],[-a,b-v],[-a+v,b],[a-q,b],[a,b-q],[a,-b+t],[a-t,-b],[-a+u,-b]]
      .map(([dx,dz])=>[x+dx,y,z+dz]);
    for(let i=0;i<8;i++){
      const k=(i+1)%8;
      if(prior){
        const exposed=(i%2 && corners[(i+1)/2%4]>.031);
        w.face(exposed?tint(M.grey,.86):m,prior[i],prior[k],ring[k],ring[i]);
      }
      if(j===0)w.tri(m,[x,y,z],ring[k],ring[i]);
      if(j===lifts.length-1)w.tri(m,[x,y,z],ring[i],ring[k]);
    }
    prior=ring;
  }
}
export function gallery(w) {
  const {y,start,end,x,half,count}=UPSTAIRS;
  w.box(M.cement,[9.09,y-.175,(end-15.4)/2],[4.62,.35,end+15.4],null,16);
  w.face(M.deck,[6.78,y,end],[11.4,y,end],[11.4,y,-15.4],[6.78,y,-15.4]);
  w.box(M.deepTile,[6.786,y-.275,(end-15.4)/2],[.133,.17,end+15.4]);
  w.box(M.arch,[6.78,y-.052,(end-15.4)/2],[.26,.136,end+15.4]);
  railing(w,[6.9,0,-15.4],[6.9,0,end],y);
  for(const z of SUPPORTS.filter(z=>z<end)){
    const x=7.04;
    w.block(x,z,.9,.92,0,y+3.7);
    pier(w,M.cement,x,z,0,3.52,.67,.69);
    tileBox(w,M.turquoise,[x,.91,z],[.73,1.82,.75],[0,1,2,3],'pier');
    w.box(M.deepTile,[x,.24,z],[.79,.48,.81]);
    w.box(M.arch,[x,.092,z],[.91,.184,.93]);
    w.box(M.blue,[x,1.77,z],[.76,.143,.79]);
    w.box(M.arch,[x,1.92,z],[.79,.162,.81]);
    w.box(M.cement,[x,1.849,z],[.807,.031,.827]);
    w.box(M.bone,[x,2.021,z],[.739,.042,.759]);
    for(let i=0;i<3;i++)w.box(i===1?M.arch:M.cement,[x,3.025+i*.14,z],[.8+.19*i,.15,.82+.19*i]);
    pier(w,M.plaster,x,z,3.75,8.43,.36,.42);
    tileBox(w,M.deepTile,[x,4.26,z],[.42,1.02,.5],[0,1,2,3],'pier');
    w.box(M.cement,[x,3.816,z],[.59,.14,.61]);
    w.box(M.arch,[x,4.814,z],[.48,.1,.52]);
    w.box(M.arch,[x,8.13,z],[.57,.26,.69]);
    w.beam(M.strut,[x,8.21,z],[x+.39,11.05,z],.15,.19);
    w.beam(M.strut,[x,8.21,z],[x-1.78,11.31,z],.117,.145);
    w.beam(M.strut,[x,8.21,z],[x+2.53,10.13,z],.117,.145);
  }
  for(let i=0;i<count;i++) {
    const front=start-(start-end)*i/count,back=start-(start-end)*(i+1)/count;
    w.box(M.cement,[x,(i+1)*y/count-.105,(front+back)*.5],[half*2,.21,front-back+.004]);
    w.box(M.deepTile,[x,(i+1)*y/count-.024,front-.01],[half*2+.01,.057,.073]);
  }
  for(const sign of [-1,1]){
    const X=x+half*sign;
    w.beam(M.cement,[X,-.12,start],[X,y-.12,end],.17,.39);
    for(let i=0;i<=count;i+=3){
      const z=start-(start-end)*i/count,l=y*i/count;
      w.rod(M.iron,[X,l-.099,z],[X,l+1.05,z],.035,7);
    }
    for(const d of [1.04,.67,.32])w.beam(d===1.04?M.wood:M.iron,[X,d,start],[X,y+d,end],.075,.068);
    w.block(X,(start+end)/2,.12,start-end,0,5);
  }
  w.block(x,end,half*2,.1,0,2.99);
  w.block(6.9,(end-15.4)/2,.11,end+15.4,y,1.1);
  for(const X of [7.18,10.91]){
    const l=X<8?6.78:10.42,r=X<8?7.58:11.4;
    w.block(X,end,r-l,.12,y,1.1);
    railing(w,[l,0,end],[r,0,end],y);
  }
}
export function architecture(w) {
  basin(w);
  perimeter(w);
  roof(w);
  gallery(w);
}
