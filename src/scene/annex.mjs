import { M, UPSTAIRS, mat, tint } from './palette.mjs';
import { add, mul, mix, arc, pi, tau } from './mesh.mjs';
import { bench,sign } from './fittings.mjs';
import { painting } from './art.mjs';
import { tileBox } from './tiles.mjs';

const greyGreen=mat(6,'758476'),cream=mat(6,'bcaa86'),navy=mat(6,'395058');
function lockerBank(w,zStart,count,y,x,opened) {
  const size=.598,L=count*size,center=zStart+L*.5;
  w.block(x,center,.68,L,y,2.239);
  w.box(M.iron,[x,y+.114,center],[.7,.228,L+.038]);
  w.box(M.iron,[x,y+2.215,center],[.707,.144,L+.042]);
  w.box(navy,[x+.28,y+1.206,center],[.067,2.083,L]);
  for(let i=0;i<=count;i++)w.box(M.locker,[x-.009,y+1.187,zStart+i*size],[.692,2.029,.047]);
  for(let i=0;i<count;i++){
    const z=zStart+(i+.5)*size;
    const m=tint([M.locker,greyGreen,M.locker,navy,cream][(i+count)%5],w.random(.79,1.16));
    const a=opened.includes(i)?w.random(.59,1.71):w.random(0,.028);
    const dx=-Math.sin(a),dz=Math.cos(a),hinge=[x-.366,y+.218,z-.277];
    const at=(u,v,d)=>add(hinge,[dx*u-dz*d,v,dz*u+dx*d]);
    const yaw=-a;
    const box=(material,u,v,d,W,H,D)=>w.box(material,at(u,v,d),[D,H,W],yaw);
    if(a>.25){
      w.box(M.iron,[x-.037,y+1.812,z],[.595,.048,.577]);
      w.rod(M.pipe,[x-.144,y+1.721,z-.273],[x-.144,y+1.721,z+.273],.021);
      if(i%2){
        const X=x-.144,Y=y+1.602;
        w.tube(M.wood,[[X-.205,Y-.176,z],[X,Y,z],[X+.205,Y-.176,z],[X-.205,Y-.176,z]],.015,5);
        w.tube(M.iron,[[X,Y,z],[X,Y+.112,z],...arc(5,pi,0,t=>[X+.04+.04*Math.cos(t),Y+.112+.036*Math.sin(t),z]).slice(1)],.008,5);
      }
      const mid=at(.285,0,0);
      w.block(mid[0],mid[2],Math.abs(dx)*.578+.042,Math.abs(dz)*.578+.045,y,2.16);
    }
    box(m,.274,.957,0,.546,1.911,.039);
    for(const h of [.198,1.526])for(let k=0;k<5;k++){
      box(M.iron,.274,h+k*.047,.022,.328,.021,.014);
      box(m,.274,h+.015+k*.047,.031,.341,.014,.024);
    }
    for(const h of [.133,1.763])w.rod(M.bronze,at(.015,h-.079,.036),at(.015,h+.079,.036),.017,6);
    box(M.iron,.461,.987,.031,.082,.21,.039);
    w.rod(M.pipe,at(.462,.97,.091),at(.462,1.109,.091),.016,7);
    for(const h of [.982,1.1])box(M.pipe,.46,h,.066,.024,.024,.072);
    box(M.brass,.274,1.841,.021,.146,.113,.017);
    painting(w,'n'+(i+count)%16,at(.274,1.841,.032),.116,.081,-pi/2-a);
  }
}

function hangingTowel(w,x,y,z,color,width,length){
  // Folded strip over the handrail. The two ends have slightly different lengths.
  const N=22,levels=15;
  const path=(i,t)=>{
    const u=i/N;
    const c=Math.cos(t*pi);
    const dy=Math.abs(c)*length*(t>.5?.63:1.)*(1.+.021*Math.cos(u*6.9));
    const folds=(.027*Math.sin(u*33.+t*.2)+.016*Math.cos(53*u))*Math.min(1,dy*5.);
    return [x+.104*Math.tanh((t-.5)*18)+folds,y-dy+.02,z+(u-.5)*width*(1.+dy*.12)];
  };
  for(let i=0;i<N;i++)for(let j=0;j<levels;j++) {
    let m=j===1||j===levels-2?M.white:color;
    if(Math.cos(i*1.42)<0)m=tint(m,.87);
    w.face(m,path(i,j/levels),path(i+1,j/levels),path(i+1,(j+1)/levels),path(i,(j+1)/levels));
  }
}
function galleryProps(w){
  const y=UPSTAIRS.y;
  for(const [z,n,open] of [[-14.95,8,[2,3,6]],[-9.337,7,[0,3,6]],[-3.61,6,[1,4]],[.99,6,[0,3,4]]]){
    lockerBank(w,z,n,y,10.814,open);
    const mid=z+n*.299;
    w.box(M.iron,[11.164,y+3.324,mid],[.137,.116,3.4]);
    w.box(M.white,[11.12,y+3.226,mid],[.099,.078,3.21]);
  }
  bench(w,[7.866,y,-8.692],pi/2,2.91);
  bench(w,[7.94,y,.02],pi/2,2.4);
  hangingTowel(w,6.905,y+1.176,3.521,mat(8,'af6a38'),.844,.847);
  hangingTowel(w,6.905,y+1.176,-5.912,mat(8,'b9b198'),.631,.721);
  hangingTowel(w,6.905,y+1.176,-12.744,mat(8,'335957'),1.181,.891);
  sign(w,'directions',[9.146,y+2.368,-15.174],2.752,1.176);
  sign(w,'meet',[11.375,y+1.725,-4.286],.832,1.25,-pi/2,.074,null);
  sign(w,'lockerNotice',[11.375,y+1.752,.563],.768,1.162,-pi/2,-.04,null);
  sign(w,'safety',[11.293,y+1.722,5.475],.845,1.26,-pi/2);
  for(const z of [-10.09,-4.922,.052,4.9]) {
    w.rod(M.iron,[11.24,y,z],[11.24,8.04,z],.064,10);
    for(let j=0;j<4;j++)w.rod(M.bronze,[11.24,y+.45+.91*j,z],[11.24,y+.526+.91*j,z],.078,10);
  }
}

function washShell(w){
  const x1=11.54,x2=18.34,a=-15.4,b=-2.26;
  w.face(M.showerFloor,[x1,0,b],[x2,0,b],[x2,0,a],[x1,0,a]);
  w.box(M.ceiling,[14.94,4.87,-8.86],[6.91,.23,13.34]);
  for(const z of [-14.99,-11.351,-7.7,-4.131,-2.26]){
    w.box(M.iron,[14.963,4.581,z],[6.882,.224,.169]);
    w.box(M.grey,[14.98,4.416,z],[6.954,.119,.236]);
  }
  w.box(M.plaster,[18.398,2.395,-8.828],[.244,4.79,13.146]);
  w.box(M.plaster,[14.94,2.394,b+.134],[6.921,4.81,.269]);
  for(const [y,h,m] of [[1.149,2.298,M.porcelain],[.232,.465,M.deepTile],[2.234,.166,M.turquoise],[1.944,.071,M.blue]]){
    const d=h>1?.042:.075;
    if(h>1){
      tileBox(w,m,[18.268-d/2,y,-8.826],[d+.037,h,13.185],[2],'wash');
      tileBox(w,m,[14.947,y,b-d/2],[6.91,h,d],[0],'wash');
    }else{
      w.box(m,[18.268-d/2,y,-8.826],[d+.037,h,13.185]);
      w.box(m,[14.947,y,b-d/2],[6.91,h,d]);
    }
    const panelDepth=h>1?.038:.062;
    for(const [z0,z1] of [[a,-12],[-9.6,-5.5],[-3.1,b]]){
      const center=[11.685+panelDepth/2,y,(z0+z1)*.5],size=[panelDepth,h,z1-z0];
      if(h>1)tileBox(w,m,center,size,[3],'wash');
      else w.box(m,center,size);
    }
  }
  // High wired windows over the shower heads.
  tileBox(w,M.porcelain,[14.94,.752,a-.1],[6.94,1.505,.21],[1],'wash');
  w.box(M.plaster,[14.94,4.5,a-.1],[6.94,.57,.21]);
  for(let i=0;i<4;i++){
    const x=11.63+2.197*i;
    w.box(M.cement,[x,2.826,a],[.268,3.146,.37]);
    if(i>2)continue;
    for(let j=1;j<5;j++){
      w.box(M.iron,[x+.44*j,2.826,a],[.033,2.91,.069]);
    }
    for(let j=0;j<=4;j++){
      w.box(M.frame,[x+1.096,1.514+j*.67,a],[2.13,.058,.084]);
    }
    const prev=w.current;w.current=w.batches.glazing;
    w.face(M.glass,[x,1.5,a],[x+2.178,1.5,a],[x+2.178,4.195,a],[x,4.195,a]);w.current=prev;
  }
  w.box(M.cement,[14.951,1.483,a+.074],[6.834,.088,.383]);
}
function valve(w,p,r){
  const [x,y,z]=p;
  w.rod(M.brass,[x-.032,y,z],[x+.032,y,z],.034,8);
  for(let j=0;j<5;j++){
    const a=tau*j/5;
    w.rod(M.red,p,[x,y+r*Math.cos(a),z+r*Math.sin(a)],r*.074,5,r*.09,false);
  }
  w.tube(M.red,arc(16,0,tau,t=>[x,y+r*Math.cos(t),z+r*Math.sin(t)]),r*.11,7);
}
function showers(w){
  // Shared hot/cold mains with surface-mounted risers and cast shower roses.
  for(const Y of [.893,1.162,3.105]) {
    w.rod(M.bronze,[18.021,Y,-15.24],[18.021,Y,-2.45],.04,8);
    for(let j=0;j<11;j++){
      const z=-14.69+j*1.189;
      w.rod(M.iron,[18.021,Y,z-.035],[18.021,Y,z+.035],.054,7);
      w.rod(M.iron,[18.021,Y,z],[18.215,Y,z],.024,6);
    }
  }
  for(let i=0;i<6;i++){
    const z=-13.798+i*1.757;
    w.tube(M.pipe,[[17.961,1.05,z],[17.961,2.313,z],...arc(8,0,pi/2,t=>[17.743+.218*Math.cos(t),2.313+.218*Math.sin(t),z]).slice(1),[17.32,2.531,z],[17.309,2.411,z]],.028,8);
    w.rod(M.pipe,[17.309,2.444,z],[17.309,2.298,z],.05,16,.171);
    w.rod(M.iron,[17.309,2.301,z],[17.309,2.275,z],.174,16,.164);
    for(const side of [-1,1]){
      w.rod(M.pipe,[18.103,1.041,z+.16*side],[17.811,1.041,z+.16*side],.041,8);
      w.rod(M.pipe,[17.994,1.041,z+.16*side],[17.994,side<0?.897:1.164,z+.16*side],.031,8);
      w.rod(side<0?M.red:M.deepTile,[17.81,1.041,z+.16*side],[17.778,1.041,z+.16*side],.069,9);
      w.rod(M.pipe,[17.786,.961,z+.16*side],[17.786,1.121,z+.16*side],.011,6);
    }
    w.rod(M.inox,[17.961,1.047,z-.177],[17.961,1.047,z+.177],.052,8);
    w.box(M.iron,[17.268,.008,z],[.359,.016,.359]);
    for(let j=0;j<9;j++)w.box(M.pipe,[17.128+j*.035,.021,z],[.012,.016,.318]);
    if(i!==5){
      const Z=z+.873;
      tileBox(w,M.porcelain,[17.112,1.052,Z],[1.89,1.876,.102],[0,1],'stall');
      w.box(M.turquoise,[17.112,1.9,Z],[1.923,.166,.127]);
      w.box(M.cement,[17.112,2.011,Z],[1.959,.067,.161]);
      w.rod(M.iron,[16.192,0,Z],[16.192,2.186,Z],.046,9);
      w.block(17.124,Z,1.981,.145,0,2.18);
    }
  }
  w.rod(M.iron,[16.192,2.169,-14.93],[16.192,2.169,-3.3],.035,8);
  w.block(18.09,-8.426,.529,11.51);
}
function service(w){
  for (const h of [3.881,4.13]) {
    w.rod(M.bronze,[12.024,h,-15.19],[12.024,h,-2.44],.097,12);
    for(const z of [-13,-10.937,-8.81,-6.712,-4.49]) w.rod(M.iron,[12.024,h,z],[12.024,h,z+.117],.13,10);
  }
  tileBox(w,M.deepTile,[11.925,1.33,-7.61],[.42,2.67,3.922],[0,1,3],'wash');
  for(const z of [-8.98,-7.75,-6.52]){
    w.rod(M.iron,[12.341,0,z],[12.341,3.834,z],.075,10);
    for(const y of [.34,.93,1.626,2.64,3.333]) w.rod(M.bronze,[12.341,y,z],[12.341,y+.083,z],.107,10);
    w.rod(M.bronze,[12.339,1.304,z],[12.613,1.304,z],.059,10);
    valve(w,[12.62,1.304,z],.196);
    w.rod(M.iron,[12.341,1.987,z],[12.516,1.987,z],.141,14,.147);
    painting(w,'valve',[12.522,1.987,z],.293,.293,pi/2);
  }
  w.block(12.124,-7.563,1.11,3.926);
  sign(w,'storage',[12.163,2.908,-7.628],2.04,.468,pi/2);
  sign(w,'exit',[11.779,3.085,-10.818],2.46,.551,pi/2);
  sign(w,'safety',[13.862,1.712,-2.378],.891,1.339,pi);
  sign(w,'washNotice',[14.793,1.654,-2.374],.721,1.079,pi,-.036,null);
  sign(w,'meet',[15.541,1.61,-2.376],.722,1.079,pi,.042,null);
  bench(w,[14.512,0,-2.914],pi,2.814);
  bench(w,[14.083,0,-8.075],pi/2,2.458);
  lockerBank(w,-5.309,4,0,17.73,[1]);
  for(const z of [-11.554,-6.198]){
    const x=14.661;
    for(const side of [-1,1])w.rod(M.iron,[x,3.409,z+side*.804],[x,4.772,z+side*.804],.018,6);
    w.box(M.locker,[x,3.392,z],[.539,.126,2.137]);
    for(const dx of [-.114,.114]){
      w.rod(z< -10?M.lamp:M.white,[x+dx,3.304,z-1],[x+dx,3.304,z+1],.044,10);
    }
  }
}
export function annex(w){
  w.current=w.batches.building;
  washShell(w);
  w.current=w.batches.detail;
  showers(w);service(w);galleryProps(w);
}
