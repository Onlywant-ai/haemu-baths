// Meter-based mesh construction. A quad gets a private bilinear irradiance chart.
// The same routines run in Node (baker) and in the browser (WebGL).
import { Euler, Matrix4 } from 'three';

export const add = (a,b)=>[a[0]+b[0], a[1]+b[1], a[2]+b[2]];
export const sub = (a,b)=>[a[0]-b[0], a[1]-b[1], a[2]-b[2]];
export const mul = (a,b)=>[a[0]*b, a[1]*b, a[2]*b];
export const mix = (a,b,t)=>add(a,mul(sub(b,a),t));
export const cross = (a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const length = a=>Math.hypot(...a);
export const norm = a=>mul(a,1/(length(a)||1));
export const up = [0,1,0];
export const tau = 2*Math.PI;
export const pi = Math.PI;
export function randomSource(seed) {
  return function (low = 0, high = 1) {
    seed = (Math.imul(1664525,seed)+1013904223)>>>0;
    return low + (high-low)*seed/4294967296;
  };
}
export function arc(n,from,to,point) {
  return Array.from({length:n+1},(_,i)=>point(from+(to-from)*i/n,i/n));
}
const id4 = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
function rotation(r) {
  if (!r) return id4;
  const angles=typeof r==='number' ? [0,r,0] : r;
  return new Matrix4().makeRotationFromEuler(new Euler(...angles,'YXZ')).elements;
}
const transform = (p,r)=>[r[0]*p[0]+r[4]*p[1]+r[8]*p[2],
                          r[1]*p[0]+r[5]*p[1]+r[9]*p[2],
                          r[2]*p[0]+r[6]*p[1]+r[10]*p[2]];
const sides = [[0,3,2,1],[4,5,6,7],[0,4,7,3],[5,1,2,6],[3,7,6,2],[0,1,5,4]];
const quadU=[0,1,1,0],quadV=[0,0,1,1];
export const atlasWidth=2048;

class Batch {
  constructor(name) {
    this.name=name;
    this.position=[]; this.normal=[]; this.color=[]; this.uv=[]; this.index=[];
  }
  finish() {
    for(const key of ['position','normal','color','uv']) this[key]=new Float32Array(this[key]);
    this.index=new Uint32Array(this.index);
  }
}

export class World {
  constructor(baking=false) {
    this.baking=baking;
    this.batches={};
    for(const name of ['building','detail','garden','glazing','vista','loose','enamel','pavers','apron','washPavers']) this.batches[name]=new Batch(name);
    this.wallPanels=[];
    this.current=this.batches.building;
    this.charts=[];
    this.rows=new Map();
    this.height=1;
    this.samples=0;
    this.colliders=[];
    this.floors=[];
    this.contact=null;
    this.seed=155921;
    this.random=randomSource(this.seed);
  }
  // Keep allocation deterministic across JS engines at chart size boundaries.
  chart(w,h) {
    const shelf=2**Math.ceil(Math.log2(h));
    let row=this.rows.get(shelf);
    if (!row || row.x+w>atlasWidth) {
      row={x:0,y:this.height};
      this.height+=shelf;
      this.rows.set(shelf,row);
    }
    row.x+=w;
    this.samples+=w*h;
    return [row.x-w,row.y];
  }
  face(m,a,b,c,d,ns=null,uv=null) {
    const points=[a,b,c,d];
    const N=ns||norm(cross(sub(b,a),sub(d,a)));
    const smooth=Array.isArray(N[0]);
    const batch=this.current;
    let w=1,h=1,x=0,y=0,transpose=false;
    if(this.contact) {
      [x,y]=this.contact;
    }else if(m[4]>0 && batch.name!=='vista') {
      const D = m[4];
      const minSide=smooth&&(m[3]===8||m[3]===7)?2:1;
      const size = len=>len*D<0.84 ? minSide : Math.min(768,1+Math.round(len*D+0.00001));
      w=size(Math.max(length(sub(b,a)),length(sub(c,d))));
      h=size(Math.max(length(sub(d,a)),length(sub(c,b))));
      transpose=h>w;
      if(transpose)[w,h]=[h,w];
      [x,y]=this.chart(w,h);
      if((m[3]===2 || m[3]===3 || m[3]===18) && N[1]>.99)
        this.floors.push({x,y,w,h,a,b,d,transpose,first:batch.position.length/3,offset:batch.index.length,batch:batch.name,id:m[3]});
      if(this.baking) {
        // 4 chart coordinates, 12 positions and 12 normals, 3 linear reflectances.
        this.charts.push(x,y,w,h,...a,...(transpose?d:b),...c,...(transpose?b:d));
        for(const i of (transpose?[0,3,2,1]:[0,1,2,3])) this.charts.push(...(smooth?N[i]:N));
        let f=m[3]===6 || m[3]===7 ? 0.35 : m[3]===9 ? 0.31 : 0.76;
        for(let k=0;k<3;k++) this.charts.push(Math.min(0.79,Math.pow(m[k],2.2)*f));
      }
    }
    const j=batch.position.length/3;
    for(let i=0;i<4;i++) {
      batch.position.push(...points[i]);
      batch.normal.push(...(smooth?N[i]:N));
      batch.color.push(m[0],m[1],m[2],m[3]);
      batch.uv.push(uv?uv[i*2]:quadU[i], uv?uv[i*2+1]:quadV[i],
                    x+0.5+(transpose?quadV[i]:quadU[i])*(w-1), y+0.5+(transpose?quadU[i]:quadV[i])*(h-1));
    }
    batch.index.push(j,j+1,j+2);
    if(c!==d) batch.index.push(j,j+2,j+3);
  }
  tri(m,a,b,c) {this.face(m,a,b,c,c);}
  oriented(m,p,X,Y,Z,skip=0) {
    const q=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]].map(
      ([x,y,z])=>add(add(add(p,mul(X,x)),mul(Y,y)),mul(Z,z)));
    for(let j=0;j<6;j++) if(!(skip&(1<<j))) {
      const s=sides[j];
      this.face(m,q[s[0]],q[s[1]],q[s[2]],q[s[3]]);
    }
  }
  box(m,p,d,r=null,skip=0) {
    const t=rotation(r);
    this.oriented(m,p,transform([d[0]/2,0,0],t),transform([0,d[1]/2,0],t),transform([0,0,d[2]/2],t),skip);
  }
  // Straight rectangular member from endpoint to endpoint.
  beam(m,a,b,w,h=w,axis=null) {
    const D=sub(b,a), u=norm(D);
    if(length(D)<1e-6) return;
    const X=norm(cross(axis|| (Math.abs(u[1])>0.995 ? [0,0,1] : up),u));
    this.oriented(m,mix(a,b,0.5),mul(X,w/2),mul(cross(u,X),h/2),mul(D,0.5));
  }
  rod(m,a,b,r,N=8,rEnd=r,caps=true) {
    const D=norm(sub(b,a));
    if(length(D)<0.5) return;
    const X=norm(cross(D,Math.abs(D[1])<.99?up:[1,0,0])),Y=cross(D,X);
    const circle=arc(N,0,tau,t=>add(mul(X,Math.cos(t)),mul(Y,Math.sin(t))));
    const lo=circle.map(x=>add(a,mul(x,r)));
    const hi=circle.map(x=>add(b,mul(x,rEnd)));
    const normals=circle.map(x=>norm(add(x,mul(D,(r-rEnd)/length(sub(b,a))))));
    for(let j=0;j<N;j++){
      const k=j+1;
      this.face(m,lo[j],lo[k],hi[k],hi[j],[normals[j],normals[k],normals[k],normals[j]]);
      if(caps) {
        this.tri(m,a,lo[k],lo[j]);
        this.tri(m,b,hi[j],hi[k]);
      }
    }
  }
  // Parallel transport keeps bends round, even at a vertical tangent.
  tube(m,points,r,N=7,colors=null) {
    let prior,oldN,axis;
    const closed=length(sub(points[0],points.at(-1)))<0.0001;
    for(let i=0;i<points.length;i++) {
      const a=points[i-1]||(closed?points.at(-2):points[i]);
      const b=points[i+1]||(closed?points[1]:points[i]);
      const T=norm(sub(b,a));
      axis=axis|| (Math.abs(T[1])>.95?[1,0,0]:up);
      const A=norm(cross(axis,T));
      axis=cross(T,A);
      const normals=arc(N,0,tau,t=>add(mul(A,Math.cos(t)),mul(axis,Math.sin(t))));
      const q=normals.map(x=>add(points[i],mul(x,typeof r==='function'?r(i/(points.length-1)):r)));
      if(i) for(let j=0;j<N;j++) {
        this.face(colors?colors(i-1,j):m,prior[j],prior[j+1],q[j+1],q[j],
          [oldN[j],oldN[j+1],normals[j+1],normals[j]]);
      }
      oldN=normals; prior=q;
    }
  }
  block(x,z,w,d,base=0,height=2) {
    this.colliders.push({x,z,w,d,base,top:base+height});
  }
  // Fragments smaller than a lightmap texel share the radiation of their support.
  sampleFloor(x,y,z) {
    this.contact=null;
    for(const q of this.floors){
      if(Math.abs(q.a[1]-y)>.165)continue;
      const u=(x-q.a[0])/(q.b[0]-q.a[0]),v=(z-q.a[2])/(q.d[2]-q.a[2]);
      if(u<0 || u>1 || v<0 || v>1)continue;
      this.contact=[q.x+.5+(q.w-1)*(q.transpose?v:u),q.y+.5+(q.h-1)*(q.transpose?u:v)];
      return true;
    }
    return false;
  }
  finish() {
    for(const b of Object.values(this.batches)) b.finish();
    if(this.baking) this.charts=new Float32Array(this.charts);
    return this;
  }
}
