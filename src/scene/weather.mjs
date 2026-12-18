import { M, mat, tint, POOL, UPSTAIRS } from './palette.mjs';
import { add,sub,mul,cross,norm,mix,randomSource,pi,tau,arc } from './mesh.mjs';
import { landAt } from './bedding.mjs';

const fragments=['cfbca2','b6ad97','998c78','765240','413930','504940','d6c8ae','8a847b','c4cfbd','406058','6a9182'].map(c=>mat(28,c,.7));
const fallen=['633b1c','5b4220','916324','614326','ad7330','936827','bc7a2d','5d4f26','473521','8c6e33'].map(c=>mat(29,c,.5));
const concrete=mat(30,'8d836b',.77);
const paint=mat(6,'94a398',1.5);
const hose=mat(8,'333129',1);
const choose=(r,list)=>list[Math.floor(r(0,list.length))];

function shard(w,r,x,y,z,radius,thick) {
  const n=Math.floor(r(3,7)),angle=r(0,tau),tilt=r(-.65,.65);
  const stretch=r(.45,1.26),m=choose(r,fragments);
  const base=[],top=[],lip=[];
  for(let i=0;i<n;i++){
    const a=i/n*tau+r(-.25,.25)+angle;
    const d=radius*r(.74,1.25),dx=Math.sin(a)*d,dz=Math.cos(a)*d*stretch;
    const h=y+thick*(1+tilt*Math.cos(a)+r(-.135,.135));
    base.push([x+dx,y-.003,z+dz]);
    lip.push([x+dx*.96,h-thick*.21,z+dz*.96]);
    top.push([x+dx*.91,h,z+dz*.91]);
  }
  w.prints.push([x,y,z,radius,.751]);
  const side=tint(concrete,r(.61,1.08));
  for(let i=0;i<n;i++){
    const j=(i+1)%n;
    w.face(side,base[i],base[j],lip[j],lip[i]);
    w.face(tint(side,1.17),lip[i],lip[j],top[j],top[i]);
  }
  for(let i=1;i<n-1;i++)w.tri(m,top[0],top[i],top[i+1]);
}
function leaf(w,r,p,s) {
  const t=r(0,tau),X=[Math.cos(t)*s,0,Math.sin(t)*s],Y=[-X[2],0,X[0]];
  const q=add(p,[0,.0016+r(0,.0014),0]);
  w.prints.push([p[0],p[1],p[2],s*.62,.354]);
  const curl=s*r(.075,.437);
  const m=choose(r,fallen);
  for(const k of [-1,1]){
    const width=r(.29,.52);
    const at=(u,v)=>add(add(add(q,mul(X,1.83*u-.86)),mul(Y,k*v*width)),
      [0,curl*(.11*v+.18*v*v+.81*u*u*u+.13*Math.sin(5.74*u)),0]);
    for(let j=0;j<6;j++){
      const a=j/6,b=a+1/6,t=v=>.015+Math.pow(Math.sin(Math.PI*Math.min(1,v)),.77)*(1.12-.29*v);
      const v=t(a),w2=t(b);
      w.face(m,at(a,0),at(a,v),at(b,w2),at(b,0),null,[a,0,a,k*v,b,k*w2,b,0]);
    }
  }
}
function chips(w,r,x,y,z,rx,rz,count,clutter=1) {
  const positions=[];
  for(let i=0;i<count;i++){
    const size=r(),a=r(0,tau),d=Math.pow(r(),.54);
    const px=x+Math.cos(a)*d*rx,pz=z+Math.sin(a)*d*rz;
    if(!w.sampleFloor(px,y,pz))continue;
    if(y===0 && Math.abs(px)<5.25 && Math.abs(pz)<11)continue;
    if(y< -1 && Math.abs(px)<3.02 && pz>7.71)continue;
    const h=landAt(px,y,pz),p=[px,h,pz];
    if(size<.048*clutter){
      w.contact=null;
      shard(w,r,px,h,pz,r(.056,.166)*(1.28-.62*d),r(.013,.068)*(1.33-.67*d));
    }else if(size<.25*clutter){
      shard(w,r,px,h,pz,r(.021,.092),r(.007,.038));
    }else if(size<.59){
      leaf(w,r,p,r(.026,.085));
    }else{
      const c=choose(r,fragments),m=tint(c,r(.48,1.05));
      const s=r(.007,.044);
      const q=add(p,[0,.0018+r(0,.002),0]);
      const side=r(-1,1);
      w.tri(m,add(q,[s,0,s*side]),add(q,[-s*.59,0,s*.57]),add(q,[-s*.48,s*.44,-s*.95]));
    }
    positions.push(p);
  }
  w.contact=null;
}
function fallenBoards(w,r,pos,count,heading,size) {
  const [x,y,z]=pos;
  for(let i=0;i<count;i++){
    const p=[x+r(-.41,.41),y+.037+.027*i,z+r(-.41,.41)];
    const a=r(-.4,.46)+heading;
    const m=choose(r,[M.wood,M.greenWood,M.darkWood]);
    const l=r(.51,1.15)*size;
    w.box(m,p,[l,.049,r(.091,.204)],[r(-.11,.11),a,(i/count-.5)*.156]);
  }
}
function bucket(w,p,radius,open=0) {
  const [x,y,z]=p;
  const s=radius/.183;
  const axis=[Math.sin(open),Math.cos(open),0];
  const at=(d,u,v)=>add(p,[s*(d*Math.sin(open)+u*Math.cos(open)),s*(d*Math.cos(open)-u*Math.sin(open)),s*v]);
  w.rod(paint,at(.004,0,0),at(.326,0,0),.139*s,17,.184*s,false);
  w.rod(M.iron,at(.006,0,0),at(.026,0,0),.141*s,17);
  for(const [h,r] of [[.065,.149],[.316,.186]]){
    w.tube(M.bronze,arc(19,0,tau,t=>at(h,Math.cos(t)*r,Math.sin(t)*r)),.011*s,5);
  }
  w.tube(M.iron,arc(14,0,pi,t=>at(.28+.191*Math.sin(t),0,.191*Math.cos(t))),.009,5);
}
function coil(w,p,radius,turns){
  const [x,y,z]=p;
  w.tube(hose,arc(27*turns,0,tau*turns,(a,t)=>{
    const radiusAt=radius*(1.+t*.45+.069*Math.sin(a*3.163+.26));
    return [x+Math.cos(a)*radiusAt,y+.033+.056*t+.022*Math.sin(a*3.32),
      z+Math.sin(a)*radiusAt*.83+t*.24];
  }),.027,7);
  const path=arc(37,0,1,t=>[x+radius*Math.cos(1.8*t*pi)-t*2.6,y+.031,z+Math.sin(t*pi*2.18)*.69+t*1.08]);
  w.tube(hose,path,.026,6);
  w.rod(M.brass,path.at(-2),path.at(-1),.043,8);
}
function crate(w,p,angle=0) {
  const [x,y,z]=p;
  const at=(u,v,d)=>[x+u*Math.cos(angle)+d*Math.sin(angle),y+v,z+d*Math.cos(angle)-u*Math.sin(angle)];
  const box=(m,u,v,d,b,h,l)=>w.box(m,at(u,v,d),[b,h,l],angle);
  box(M.darkWood,0,.027,0,.794,.054,.554);
  for(const i of [-1,1]){
    for(const j of [-1,1])box(M.wood,.361*i,.235,.224*j,.073,.47,.061);
    for(let j=0;j<3;j++){
      const y=.114+.144*j;
      box(j===0?M.darkWood:M.wood,.414*i,y,0,.036,.113,.563);
      box(M.wood,0,y,.272*i,.779,.12,.033);
    }
  }
  w.block(x,z,.843,.709,y,.51);
}
// Coarse cylinders remain the bake proxies. Roll the visible ends and add a
// narrow joint in the middle, sharing the upper irradiance sample per float.
function mouldedFloat(w,a,b,m,index) {
  const batch=w.current,from=batch.position.length/3,offset=batch.index.length;
  w.rod(m,a,b,.072,9);
  const mid=mix(a,b,.5);
  w.rod(m,mix(a,mid,.72),mix(mid,b,.28),.086,10);
  let best=from;
  for(let i=from;i<from+108;i+=12)
    if(batch.normal[3*i+1]>batch.normal[3*best+1])best=i;
  const skyChart=batch.uv.slice(best*4+2,best*4+4);
  for(const k of ['normal','position'])batch[k].length=3*from;
  for(const k of ['color','uv'])batch[k].length=4*from;
  batch.index.length=offset;
  w.contact=skyChart;
  const rest=p=>[p[0],landAt(p[0],POOL.bottom,p[2])+.081+.003*Math.sin(p[2]*5.137),p[2]];
  const ta=rest(a),tb=rest(b);
  const D=norm(sub(tb,ta)),X=norm(cross(D,[0,1,0])),Z=cross(D,X);
  const circle=arc(22,0,tau,t=>add(mul(X,Math.cos(t)),mul(Z,Math.sin(t))));
  const section=[[0,.017,-8],[.004,.048,-5],[.014,.058,-1.3],[.04,.066,-.62],
    [.081,.07,-.18],[.162,.071,0],[.227,.069,0],[.343,.071,.13],
    [.373,.069,0],[.423,.071,-.3],[.44,.078,-.5],[.458,.081,0.]];
  const profile=[...section,...section.map(([s,r,k])=>[1-s,r,-k]).reverse()];
  const coating=mat(32,m===M.red?'b4442a':'e3d7b8',0);
  let last,prior;
  for(let row=0;row<profile.length;row++) {
    const [s,r,bend]=profile[row],center=mix(ta,tb,s);
    const ring=circle.map(u=>add(center,mul(u,r)));
    const normals=circle.map(u=>norm(add(u,mul(D,bend))));
    if(row>0)for(let i=0;i<circle.length-1;i++){
      const t=profile[row-1][0],key=index*.009;
      w.face(coating,last[i],last[i+1],ring[i+1],ring[i],
        [prior[i],prior[i+1],normals[i+1],normals[i]],[t,key,t,key,s,key,s,key]);
    }
    last=ring;prior=normals;
  }
  w.contact=null;
  w.prints.push([mid[0],POOL.bottom,mid[2],.119,.61]);
}

function ropeLine(w) {
  const y=POOL.bottom;
  const path=arc(102,0,1,t=>[-4.25+1.126*Math.sin(2.2*pi*t)+2.43*t,
      y+.087+.048*Math.sin(t*pi*11),-8.4+t*9.739+Math.sin(t*pi*4.21)*.43]);
  w.tube(M.rope,path,.018,5);
  for(let j=0;j<path.length-2;j+=2){
    const m=Math.floor(j/10)%2===0?M.red:M.white;
    const a=mix(path[j],path[j+2],.073),b=mix(path[j],path[j+2],.927);
    mouldedFloat(w,a,b,m,j);
  }
}
function rubbish(w,r) {
  w.current=w.batches.loose;
  const Y=POOL.bottom;
  for(const [x,z,a,b,n] of [
    [4.772,5.54,.82,2.43,332],[3.52,4.191,1.52,1.365,216],
    [4.88,-4.329,1.788,4.857,347],[-4.877,-8.459,1.725,3.366,372],
    [-3.95,5.39,1.289,3.95,287],[1.067,-10.67,3.932,.948,206],
    [2.09,7.39,2.761,.71,251],[-1.128,7.111,.931,.451,127],
    [-1.029,-1.422,1.814,.823,104],[.19,-5.72,.985,.896,106]
  ])chips(w,r,x,Y,z,a,b,n);
  chips(w,r,0,Y,0,5.17,10.79,603,.322);
  for(let i=0;i<9;i++) {
    const z=-10.8+i*2.94;
    chips(w,r,-7.79,0,z,1.713,2.75,112,.75);
    chips(w,r,6.88,0,z,1.53,2.428,106,.9);
    chips(w,r,10.67,0,z,1.362,2.184,62,.63);
  }
  for(const [x,z,a,b,n] of [
    [6.41,8.677,.727,1.371,142],[5.829,-.56,.631,1.746,149],
    [-5.859,12.866,2.358,2.056,185],[.037,14.28,5.941,.61,214],
    [3.33,11.91,2.45,.895,188],[-2.625,12.254,1.29,1.41,116],
    [-4.34,-12.22,1.69,.941,121],[.92,-14.82,3.761,1.239,206],
    [13.12,-7.98,1.394,1.717,88],[16.121,-14.62,2.082,.526,102],[16.415,-4.912,1.22,.657,66],
    [13.995,-3.014,1.446,.642,118],[17.482,-9.429,1.338,4.002,134]
  ])chips(w,r,x,0,z,a,b,n);
  for(const [x,z] of [[7.353,2.751],[9.527,-4.271],[8.12,-10.913],[9.97,3.237],[9.971,-12.318]])
    chips(w,r,x,UPSTAIRS.y,z,1.891,2.531,138,.97);
  for(let i=0;i<POOL.steps;i++){
    const y=-1.62*i/POOL.steps;
    const z=POOL.end-(i+.61)*POOL.tread;
    for(let j=0;j<15;j++) {
      const x=r(-2.881,2.88);
      if(j<6)shard(w,r,x,y,z+r(-.078,.086),r(.021,.093),r(.009,.026));
      else leaf(w,r,[x,y,z+r(-.064,.075)],r(.025,.113));
    }
  }
}
export function weathering(w) {
  const r=randomSource(70551);
  w.prints=[];
  w.current=w.batches.detail;
  const y=POOL.bottom;
  ropeLine(w);
  for(const [p,n,a,l] of [
    [[3.92,y,5.42],6,-.62,1.8],[[-4.21,y,-1.317],4,1.236,1.913],
    [[-4.379,y,-9.136],7,.806,1.648],[[2.669,y,-9.74],5,-.151,2.12],
    [[6.612,0,-7.231],4,1.61,1.7],[[-6.783,0,10.676],6,1.037,1.41],
    [[4.716,0,12.617],3,1.116,1.839],[[10.215,3.75,-8.79],5,1.7,1.313]
  ])fallenBoards(w,r,p,n,a,l);
  bucket(w,[4.17,y,3.318],.221);
  bucket(w,[-4.127,y+.213,5.107],.198,1.574);
  bucket(w,[-7.363,0,-2.942],.161);
  bucket(w,[6.377,0,1.856],.154);
  bucket(w,[13.177,0,-3.427],.192);
  bucket(w,[9.732,3.75,-12.383],.176);
  coil(w,[3.784,y,-4.16],.416,4);
  coil(w,[10.117,0,-.816],.338,5);
  coil(w,[16.234,0,-3.33],.347,3);
  crate(w,[10.476,0,2.931],.015);
  crate(w,[10.494,.501,2.961],-.132);
  crate(w,[9.44,0,2.136],.453);
  crate(w,[-7.653,0,4.042],.393);
  crate(w,[7.891,3.75,-13.982],.175);
  crate(w,[17.52,0,-14.68],.521);
  // A collapsed run of roof purlins, one lifted end, and a few detached pipes.
  for(const [a,b] of [[[4.84,y+.083,6.358],[3.12,y+.139,2.514]],
                       [[4.831,y+.103,-7.851],[3.471,y+.079,-3.36]],
                       [[-4.658,y+.134,-9.363],[-2.54,y+.126,-9.974]]]){
    w.beam(M.iron,a,b,.117,.124);
    w.beam(M.bronze,add(a,[0,.069,0]),add(b,[0,.069,0]),.193,.017);
  }
  w.tube(M.iron,[[5.264,-.414,6.18],[4.743,-.721,5.672],[4.014,-1.453,4.771],[3.47,-1.531,3.431]],.051,8);
  for(let i=0;i<8;i++) {
    const x=9.468+.074*i;
    w.beam(i%2?M.wood:M.greenWood,[x,0,-14.019+r(-.11,.11)],[x,2.496+r(-.342,.43),-15.21],.176,.059);
  }
  rubbish(w,r);
}
