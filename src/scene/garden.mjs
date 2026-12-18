import { mat, tint, M } from './palette.mjs';
import { seedPlant } from './ferns.mjs';
import { add,sub,mul,mix,cross,norm,randomSource,pi,tau,arc } from './mesh.mjs';

const string=mat(8,'5c4a21',.6),bark=mat(15,'493322',0);
const foliage=['869443','848632','96a759','455424','aab450','577037'].map(c=>mat(15,c,0));
const leaves=['7c8537','535a22','65763d','849345','606933','95aa43'].map(c=>mat(10,c,.8));

function strand(w,r,p,span,swing,wind,scale=1) {
  const count=Math.ceil(span/.163);
  const pts=arc(count,0,1,t=>add(p,[t*swing[0]+Math.sin(t*13.4)*.071,
    -span*t, t*swing[1]+Math.sin(t*9.7)*.095]));
  w.tube(string,pts,t=>.012*(1.-.78*t),4);
  const offset=r(-pi,pi);
  for(let i=0;i<count;i++) {
    const a=offset+i*2.36;
    const s=r(.076,.182)*scale*(1.24-.61*i/count);
    const p=pts[i];
    const stem=add(p,[Math.cos(a)*s*.64,r(-.043,.022),Math.sin(a)*s*.64]);
    const D=[Math.cos(a)*s*1.08,-r(.24,1.44)*s,Math.sin(a)*s*1.08];
    const E=[-Math.sin(a)*s*.57,.22*s*Math.cos(3.16*a),Math.cos(a)*s*.57];
    const tip=add(stem,mul(D,1.39));
    const mid=add(add(stem,mul(D,.37)),[0,s*.22,0]);
    const base=add(stem,mul(D,.01));
    const m=leaves[Math.floor(r(0,leaves.length))];
    const split=add(stem,mul(D,.53));
    for(const k of [-1,1]){
      const b=add(mid,mul(E,k));
      const c=add(add(base,mul(E,k*.62)),[0,s*.11,0]);
      w.face(k<0?m:tint(m,.87),stem,c,b,split);
      w.tri(m,split,tip,b);
    }
    if(i%2===0) w.tri(string,p,add(p,[.015,.018,0]),stem);
  }
}

function outsideTrees(w,r,first){
  // Extra twigs and folded leaves use their own stream. They refine the
  // silhouette that filters the sun without moving the trees or indoor vines.
  const fine=randomSource(74912);
  function leaf(m,a,axis,across){
    const node=add(a,mul(axis,.42));
    const tip=add(a,axis);
    const ridge=add(node,[0,.012,0]);
    for(const sign of [-1,1]){
      const edge=add(node,mul(across,sign));
      w.tri(m,a,edge,ridge);
      w.tri(m,ridge,edge,tip);
    }
  }
  function crown(p,R,n){
    for(let j=0;j<n;j++){
      const theta=r(0,tau),h=r(-1,1),d=R*Math.cbrt(r(.06,1));
      const X=add(p,[Math.cos(theta)*d,h*d*.74,Math.sin(theta)*d]);
      const m=foliage[Math.floor(r(0,foliage.length))];
      for(let k=0;k<3;k++){
        // Preserve the original tree silhouettes and their exact random stream.
        if(first){
          const a=k*2.094+r(-.74,.74),s=r(.07,.214);
          const D=[Math.cos(a)*s,r(-.118,.14),Math.sin(a)*s],E=[-Math.sin(a)*s*.6,s*.33,Math.cos(a)*s*.6];
          const b=add(X,D),c=add(b,D);
          w.face(m,X,add(b,E),c,sub(b,E));
          continue;
        }
        const a=k*2.094+r(-.74,.74),s=r(.057,.125);
        const D=[Math.cos(a)*s,r(-.092,.112),Math.sin(a)*s];
        const E=[-Math.sin(a)*s*.573,s*fine(-.288,.486),Math.cos(a)*s*.573];
        const junction=add(X,mul(D,.76));
        if(k===0)w.tri(bark,p,add(p,[.003,.003,.002]),X);
        w.tri(bark,X,add(X,mul(E,.05)),junction);
        leaf(m,X,add(mul(D,1.51),E),mul(E,.89));
        leaf(tint(m,fine(.79,1.12)),junction,sub(mul(D,1.73),E),mul(E,.95));
        if(fine()<.51)leaf(m,junction,add(mul(D,.61),mul(E,-2.4)),mul(D,.382));
      }
    }
  }
  const branch=(a,b,width,depth)=>{
    const c=add(mix(a,b,.46),[r(-.12,.12),r(-.093,.084),r(-.14,.14)]);
    w.rod(bark,a,c,width,5,width*.79,false);
    w.rod(bark,c,b,width*.79,5,width*.57,false);
    if(depth>0){
      for(let k=0;k<3;k++) {
        const t=r(0,tau);
        const d=add(b,[Math.sin(t)*depth*.43,r(.12,.65)*depth,Math.cos(t)*depth*.55]);
        branch(b,d,width*.55,depth-1);
      }
    } else crown(b,r(.31,.88),r(9,19));
  };
  for(const [x,y,z] of [[-11.14,2.45,12.72],[-13.2,1.12,8.51],[-12.31,3.71,3.64],[-14.31,1.66,-1.73],[-10.64,1.14,-6.86],[-11.35,3.41,-14.53],[16.17,.65,-18.83],[11.94,1.31,-19.14]]){
    branch([x-.52,-2.67,z],[x,y,z],.21,3);
    for(let i=0;i<5;i++)crown([x+r(-.64,.72),r(.23,1.84),z+r(-2.78,2.95)],.95,18);
  }
}
function headlands(w,r) {
  w.current=w.batches.vista;
  w.face(M.sea,[-98,-2.5,92],[96,-2.5,92],[96,-2.5,-98],[-98,-2.5,-98]);
  for(let j=0;j<3;j++){
    const R=28+j*15;
    const m=mat(16,['526558','506873','758486'][j],0);
    const point=i=>{
      const a=(i/231)*pi*1.75-.27;
      const y=1+1.4*j+2.7*Math.sin(6.3*a+j)+1.2*Math.cos(16*a)+.5*Math.sin(43.1*a+3.5);
      return [-Math.sin(a)*R,r(-.33,.33)+y,-Math.cos(a)*R];
    };
    let A=point(0);
    for(let i=1;i<=231;i++){
      const B=point(i);
      w.face(tint(m,r(.938,1.05)),[A[0],-3,A[2]],A,B,[B[0],-3,B[2]]);
      A=B;
    }
  }
}
export function garden(w,first=false){
  const rnd=randomSource(4663);
  headlands(w,rnd);
  w.current=w.batches.garden;
  outsideTrees(w,rnd,first);
  // Small clustered drapes leave clear windows between the denser vegetation.
  for(const [z,y,reach,n] of [[-13.442,7.291,3.561,13],[-6.07,5.637,2.35,8],
      [-3.938,7.124,1.519,6],[1.76,5.682,2.532,7],[8.12,7.125,2.984,14],
      [10.323,5.687,4.088,8],[14.69,6,2.1,6]]){
    for(let j=0;j<n;j++){
      const d=rnd(-.778,.778);
      const p=[rnd(-8.72,-8.15),y-.4*Math.abs(d),z+d];
      strand(w,rnd,p,reach*rnd(.36,1)*(1-.28*Math.abs(d)),[rnd(-.4,.64),rnd(-.43,.45)],0,rnd(.71,1.1));
    }
  }
  for(const [x,y,z,n,span] of [[6.68,3.821,-7.83,7,1.121],[6.654,3.861,1.86,9,1.571],[-6.36,7.804,-15.179,8,3.57],[-2.87,11.891,5.861,11,2.82],[13.372,4.328,-15.229,8,2.462]]){
    for(let i=0;i<n;i++)strand(w,rnd,[x+rnd(-.19,.225),y,z+rnd(-.36,.43)],rnd(.35,1.)*span,[rnd(-.38,.046),rnd(.03,.31)],0,.87);
  }
  for(const [x,y,z] of [[-8.064,0,7.811],[-7.923,0,-3.704],[5.071,-1.62,-9.668],[-4.898,-1.62,-6.357],[6.673,0,2.818],[15.91,0,-14.67],[2.616,0,-14.544]]){
    seedPlant(w,rnd,[x,y,z]);
  }
}
