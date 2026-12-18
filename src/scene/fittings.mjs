import { M,POOL,UPSTAIRS,WINDOWS,SUPPORTS,mat,tint } from './palette.mjs';
import { add,sub,mix,mul,arc,pi,tau } from './mesh.mjs';
import { painting } from './art.mjs';

export function sign(w,key,p,b,h,yaw=0,roll=0,back=M.darkWood){
  const [x,y,z]=p;
  if(back) w.box(back,[x,y,z],[b+.043,h+.043,.051],[0,yaw,roll]);
  const gap=back?.029:.008;
  painting(w,key,add(p,[gap*Math.sin(yaw),0,gap*Math.cos(yaw)]),b,h,yaw,roll);
}

export function bench(w,p,angle=0,size=2.08){
  const [x,y,z]=p;
  const at=(a,b,c)=>[x+a*Math.cos(angle)+c*Math.sin(angle),y+b,z+c*Math.cos(angle)-a*Math.sin(angle)];
  const box=(m,a,b,c,W,H,D)=>w.box(m,at(a,b,c),[W,H,D],angle);
  for(let i=-2;i<=2;i++)box(tint(M.wood,w.random(.82,1.05)),0,.462,i*.105,size,.051,.092);
  for(const a of [-size*.38,size*.38]) {
    box(M.iron,a,.421,0,.096,.04,.536);
    for(const t of [-1,1]){
      const c=t*.168;
      w.rod(M.iron,at(a,.032,c*1.13),at(a,.414,c),.033,7);
      box(M.iron,a,.018,c*1.13,.176,.036,.108);
      w.rod(M.bronze,at(a,.486,t*.21),at(a,.493,t*.21),.012,6);
    }
    box(M.iron,a,.166,0,.058,.055,.39);
  }
  box(M.iron,0,.208,0,size*.806,.071,.061);
  const a=Math.abs(Math.cos(angle)),b=Math.abs(Math.sin(angle));
  w.block(x,z,size*a+.48*b,size*b+.48*a,y,.49);
}
export function buoy(w,p,r=.45,rot=0,angle=-pi/2) {
  const X=[Math.cos(rot),0,-Math.sin(rot)],Y=[Math.sin(rot)*Math.sin(angle),Math.cos(angle),Math.cos(rot)*Math.sin(angle)];
  const at=(a,b)=>add(p,add(mul(X,a*r),mul(Y,b*r)));
  const hoop=arc(56,0,tau,a=>at(Math.cos(a),Math.sin(a)));
  w.tube(M.orange,hoop,r*.238,10,i=>(i+1)%14<3?M.white:M.orange);
  w.tube(M.rope,arc(56,0,tau,a=>{const f=1.2+.135*Math.abs(Math.sin(a*2));return at(f*Math.cos(a),f*Math.sin(a));}),.011,5);
}
function ladder(w,side,z) {
  const at=(u,y,d)=>[side*(POOL.wall+u),y,z+d];
  for(const j of [-.35,.35]) {
    const path=[at(.55,.041,j),at(.55,.432,j),...arc(14,0,pi,t=>at(.15+.4*Math.cos(t),.43+.4*Math.sin(t),j)).slice(1),at(-.25,-1.319,j),
      ...arc(5,pi,pi*1.5,t=>at(-.131+.119*Math.cos(t),-1.319+.119*Math.sin(t),j)).slice(1),at(-.009,-1.438,j)];
    w.tube(M.inox,path,.032,10);
    w.rod(M.pipe,at(.55,0,j),at(.55,.077,j),.085,12,.058);
    w.rod(M.rubber,at(-.104,-1.438,j),at(-.006,-1.438,j),.049,7);
  }
  for(let i=0;i<5;i++){
    const y=-.183-.286*i;
    w.box(M.pipe,at(-.25,y,0),[.113,.038,.688]);
    w.box(M.rubber,at(-.25,y+.021,0),[.073,.012,.612]);
  }
  w.block(side*5.35,z,.98,.78,-1.5,2.36);
}

// Glazed depth plate, rubber backing and four bolted corners.
function depthPlate(w,side,z) {
  const x=side*5.232;
  w.box(M.rubber,[x,-.328,z],[.018,.26,.749]);
  w.box(M.edgeTile,[x-side*.012,-.328,z],[.014,.253,.742]);
  sign(w,'depth',[x-side*.0135,-.328,z],.735,.249,-side*pi/2,0,null);
  for(const a of [-.341,.341])for(const b of [-.098,.098]){
    const s=x-side*.02;
    w.rod(M.bronze,[s,-.328+b,z+a],[s-side*.006,-.328+b,z+a],.008,6,.006);
  }
}
function returnGrille(w,k,z) {
  const at=(d,y=0,u=0)=>[k*(5.25-d),-.689+y,z+u];
  w.rod(M.rubber,at(.007),at(.022),.145,28,.14);
  w.rod(M.inox,at(.021),at(.039),.14,28,.131);
  w.rod(M.bronze,at(.038),at(.046),.11,28,.104);
  w.rod(M.rubber,at(.046),at(.048),.099,28);
  for(let i=-5;i<=5;i++){
    const h=.0168*i;
    const width=2*Math.sqrt(.099*.099-h*h);
    w.box(i%3?M.iron:M.bronze,at(.053,h),[.013,.007,width],[-.42*k,0,0]);
  }
  w.box(M.bronze,at(.06),[.01,.198,.011]);
  for(let i=0;i<6;i++){
    const y=.121*Math.cos(tau*i/6),u=.121*Math.sin(tau*i/6);
    w.rod(M.bronze,at(.038,y,u),at(.046,y,u),.008,6,.006);
  }
}
function tower(w) {
  const x=-2.36,z=-12.48;
  // Split concrete spine with an overhung springboard and service ladder.
  w.box(M.cement,[x,.17,z],[1.76,.34,1.85]);
  w.box(M.turquoise,[x,.38,z],[1.6,.137,1.67]);
  for(const sign of [-1,1]) {
    const a=x+sign*.45;
    w.beam(M.bone,[a,.42,z-.35],[a,3.1,z+.26],.446,.62);
    w.beam(M.cement,[a,2.04,z+.09],[a,3.08,z+1.62],.36,.39);
    w.beam(M.deepTile,[a+sign*.232,.4,z-.35],[a+sign*.232,3.05,z+.26],.029,.265);
  }
  w.box(M.cement,[x,3.138,z+.34],[2.31,.32,3.41]);
  w.box(M.turquoise,[x,3.236,z+.34],[2.39,.161,3.46]);
  w.box(M.edgeTile,[x,3.371,z+.34],[2.41,.109,3.48]);
  w.box(M.wood,[x,3.506,z+2.79],[.89,.159,3.18]);
  w.box(M.greenWood,[x,3.592,z+2.79],[.93,.026,3.21]);
  w.rod(M.bronze,[x-.512,3.47,z+1.68],[x+.512,3.47,z+1.68],.084,12);
  for(const k of [-1,1]){
    const X=x+k*1.029;
    for(const h of [3.84,4.275])w.tube(M.pipe,[[X,h,z-1.23],[X,h,z+1.58]],.027,7);
    for(let j=0;j<4;j++)w.rod(M.pipe,[X,3.415,z-1.23+j*.936],[X,4.29,z-1.23+j*.936],.029,8);
    const x1=x+k*.43;
    w.rod(M.pipe,[x1,0,z-2.31],[x1,4.185,z-1.22],.04,10);
    w.rod(M.pipe,[x1,4.18,z-1.22],[X,4.277,z-1.23],.03);
  }
  for(let j=1;j<=12;j++) w.box(M.wood,[x,.283*j,z-2.31+.074*j],[.845,.061,.19]);
  w.block(x,z-.34,1.89,3.95,0,3.6);
  sign(w,'noDive',[x,1.74,z+.48],.69,.69,0,.08,M.iron);
}
function lamps(w) {
  for(const [j,z] of WINDOWS.entries()) for(const [col,x] of [-3.2,3.82].entries()){
    const y=7.5+w.random(-.8,.8);
    const h=x<0?11.76:12.24;
    w.rod(M.iron,[x,h,z],[x,y+.34,z],.015,5);
    w.rod(M.bronze,[x,y+.29,z],[x,y+.48,z],.108,9,.071);
    w.rod(M.iron,[x,y+.06,z],[x,y+.32,z],.417,18,.131,false);
    w.rod(M.bronze,[x,y+.018,z],[x,y+.059,z],.437,18,.417,false);
    w.rod(M.white,[x,y+.045,z],[x,y+.142,z],.36,14,.18);
    w.rod((j===3&&col===1)?M.lamp:M.white,[x,y-.078,z],[x,y+.104,z],.079,10,.115);
  }
}
function pennants(w,z0,height,seed) {
  const at=t=>[-8.34+15.32*t,height-1.07*Math.sin(t*pi)+.144*t,z0+1.23*t];
  const pts=arc(32,0,1,at);
  w.tube(M.rope,pts,.013,5);
  const colors=['c14e2b','efbe61','44898a','eee0be','1f5865'].map(c=>mat(8,c,1));
  for(let i=0;i<26;i++) {
    if(w.random()<.12)continue;
    const t=(i+.35)/26;
    const a=at(t),b=at(t+.032);
    const s=mix(a,b,.51),corner=add(s,[w.random(-.082,.076),w.random(-.681,-.46),w.random(-.24,.21)]);
    const m=colors[(i+seed)%colors.length];
    const mid=add(mix(s,corner,.53),[.024,0,.058]);
    w.tri(m,a,mid,b);w.tri(m,a,corner,mid);w.tri(m,mid,corner,b);
  }
}

function southWall(w) {
  const z=15.4;
  // The former ticket booths have a solid timber sill and a shutter cut into panels.
  for(const X of [-3.5,3.5]) {
    w.box(M.darkWood,[X,1.73,z-.298],[3.761,3.46,.319]);
    w.box(M.greenWood,[X,1.76,z-.489],[3.57,3.21,.082]);
    for(let j=0;j<6;j++) {
      const x=X-1.361+j*.543;
      w.box(M.iron,[x,2.069,z-.553],[.49,1.53,.055]);
      for(let k=0;k<2;k++)w.box(mat(6,'253b37'),[x,1.73+k*.69,z-.59],[.417,.643,.033]);
      w.box(M.wood,[x,.68,z-.538],[.465,.857,.067]);
    }
    w.box(M.wood,[X,1.206,z-.591],[3.85,.102,.455]);
    w.box(M.cement,[X,.114,z-.378],[3.85,.228,.635]);
    w.block(X,z-.35,3.9,.7);
  }
  w.box(M.darkWood,[0,1.879,z-.232],[2.823,3.758,.251]);
  for(const j of [-1,1]) {
    const x=j*.671;
    w.box(M.greenWood,[x,1.758,z-.39],[1.269,3.39,.092]);
    w.box(M.iron,[x,2.318,z-.449],[1.021,1.42,.045]);
    w.box(M.darkWood,[x,.737,z-.449],[1.021,1.04,.046]);
    w.rod(M.brass,[j*.189,1.06,z-.54],[j*.189,1.619,z-.54],.047);
    for(const y of [1.11,1.56])w.rod(M.brass,[j*.189,y,z-.473],[j*.189,y,z-.572],.046);
  }
  w.block(0,15.14,2.82,.64);
  sign(w,'title',[0,5.29,15.22],9.39,2.281,pi,0,M.bronze);
  sign(w,'faded',[.701,1.928,14.877],.817,1.069,pi,.084,null);
  sign(w,'closed',[-3.54,2.137,14.794],1.87,.44,pi,-.073,M.iron);
  sign(w,'timeNotice',[3.47,2.023,14.755],.859,1.294,pi,.024,null);
  sign(w,'stair',[9.036,3.1,15.196],2.883,.696,pi);
  for(let i=0;i<5;i++){
    const a=[-1.44,.88+.17*i,14.73],b=[1.44,1.611+.15*i,14.73];
    if(i===2||i===4)w.beam(i===2?M.wood:M.darkWood,a,b,.058,.21);
  }
}
function northWall(w) {
  const x=-.22;
  w.box(M.cement,[x,4.99,-15.295],[11.82,5.29,.21]);
  for(const a of [2.341,7.663])w.box(M.arch,[x,a,-15.171],[12.06,.174,.311]);
  for(const a of [-6.115,5.675])w.box(M.arch,[a,5,-15.171],[.17,5.22,.29]);
  painting(w,'mural',[x,5,-15.18],11.715,5.175);
  w.rod(M.iron,[x,9.091,-15.435],[x,9.091,-15.21],.929,48);
  painting(w,'clock',[x,9.091,-15.201],1.88,1.88);
  for(const X of [-5.65,5.2]) for(let j=0;j<3;j++){
    const x=X+.124*j;
    w.rod(j===1?M.bronze:M.iron,[x,.09,-15.18],[x,2.311,-15.18],.048,8);
  }
  for(const x of [-5.28,3.83]){
    bench(w,[x,0,-14.64],0,1.85);
  }
  sign(w,'safety',[1.244,1.35,-15.27],.928,1.39);
  sign(w,'laneNotice',[2.195,1.45,-15.279],.642,.961,0,.095,null);
}
export function fittings(w) {
  w.current=w.batches.detail;
  northWall(w);southWall(w);
  for(const [side,z] of [[-1,5.59],[1,5.27],[1,-7.79],[-1,-8.52]])ladder(w,side,z);
  for(const k of [-1,1]) {
    for(const z of [-9.72,-2.11,4,8.54]) {
      depthPlate(w,k,z);
    }
    for(const z of [-8.31,-4.45,.585,5.26,9.13]){
      returnGrille(w,k,z);
    }
  }
  for(const x of [-3.8,-1.46,1.46,3.8]){
    w.box(M.iron,[x,-1.615,-9.931],[.368,.018,.368]);
    for(let i=-5;i<=5;i++)w.box(M.pipe,[x+.031*i,-1.599,-9.931],[.014,.013,.344]);
  }
  for(const z of [-8.71,-.17,8.279])bench(w,[-7.656,0,z],pi/2,2.66);
  for(const z of [-10.8,-4.3])sign(w,'shower',[11.305,3.058,z],2.615,.551,-pi/2);
  buoy(w,[1.39,POOL.bottom+.108,1.53],.459,.28,-pi*.5);
  buoy(w,[-8.061,1.71,-6.612],.428,pi/2,0);
  buoy(w,[6.542,1.446,2.2],.382,-pi/2,0);
  tower(w);
  lamps(w);
  pennants(w,-7.29,5.96,2);
  pennants(w,5.162,5.75,0);
  pennants(w,10.63,6.32,1);
}
