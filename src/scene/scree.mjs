import { randomSource, tau } from './mesh.mjs';
import { contactAt } from './paving.mjs';
import { terrainNoise } from './bedding.mjs';

// Each layer of the contact texture is carried by one channel. A height of
// -1.62 and a height of zero must never share a footprint in plan view.
const mapping={
  2:[-8.8,-15.6,20.5,31.2,1],
  3:[-5.3,-11.05,10.6,22.1,0],
  18:[11.5,-15.5,7,13.4,2],
  31:[6.73,-15.5,4.76,21.5,3]
};
function footprints(size){
  const mask=new Uint8Array(size*size*4);
  function print(id,x,z,r,strength){
    const [x0,z0,w,h,channel]=mapping[id];
    const cx=(x-x0)*size/w-.5,cy=(z-z0)*size/h-.5;
    const dx=Math.max(.911,r*2.09*size/w),dy=Math.max(.911,r*2.09*size/h);
    const xa=Math.max(0,Math.ceil(cx-dx)),xb=Math.min(size-1,Math.floor(cx+dx));
    const ya=Math.max(0,Math.ceil(cy-dy)),yb=Math.min(size-1,Math.floor(cy+dy));
    const energy=strength*Math.min(1,r*size*2.4/Math.sqrt(w*h));
    for(let j=ya;j<=yb;j++){
      const y=(j-cy)/dy;
      for(let i=xa;i<=xb;i++){
        const x=(i-cx)/dx,k=Math.max(0,1.-x*x-y*y),a=(j*size+i)*4+channel;
        mask[a]+=Math.floor((255-mask[a])*energy*k*k);
      }
    }
  }
  return {print,mask};
}
const ceramic=[[.71,.79,.73],[.415,.641,.59],[.156,.397,.387],[.689,.624,.482],[.12,.214,.236],[.547,.631,.558]];
const shale=[[.246,.202,.157],[.305,.254,.192],[.41,.395,.334],[.52,.462,.393],
             [.184,.175,.152],[.704,.697,.61],[.473,.271,.137],[.328,.346,.32]];
const heaps=[
  [3,4.49,5.71,.57,1.26,.159],[3,-4.689,-8.834,.557,1.351,.198],
  [3,-4.672,5.911,.454,.831,.077],[3,4.881,-5.412,.391,1.528,.144],
  [3,-1.213,-10.76,1.69,.31,.123],[3,-1.423,-1.94,.517,.384,.038],
  [3,.264,-5.731,.391,.557,.045],[3,2.56,7.467,.633,.478,.081],
  [2,6.447,-7.36,.437,.985,.082],[2,-7.77,10.635,.684,.878,.082],
  [2,6.961,3.063,.518,.606,.046],[2,4.893,12.65,.663,.47,.067],
  [2,-7.986,2.267,.278,.801,.053],[18,17.965,-12.482,.29,.471,.073],
  [31,10.816,-8.566,.435,.941,.07]
];
const clamp=x=>Math.min(1,Math.max(0,x));
function moundAt(x,z,a,b,w,h,lift){
  const dx=(x-a)/w,dz=(z-b)/h;
  if(Math.abs(dx)>1.5||Math.abs(dz)>1.5)return 0;
  const rough=terrainNoise(x*2.131,z*2.131)*.329+.13*terrainNoise(x*7.352,z*7.352);
  const mass=Math.max(0,1.-dx*dx-dz*dz+.272*rough);
  return mass**1.62*lift*(.913+rough);
}

// A continuous mound of sand supports the discrete debris. Without this
// substrate, a pile would look right from above but show daylight underneath.
export function banks(world){
  const target=world.batches.loose;
  for(const [zone,a,b,w,h,lift] of heaps){
    const q=world.floors.find(o=>o.zone===zone&&o.a[0]<=a&&o.b[0]>a&&o.a[2]>=b&&o.d[2]<b);
    if(!q)continue;
    const start=target.position.length/3;
    const beginX=Math.max(q.a[0],a-1.19*w),endX=Math.min(q.b[0],a+1.19*w);
    const beginZ=Math.min(q.a[2],b+1.19*h),endZ=Math.max(q.d[2],b-1.19*h);
    const cols=Math.ceil((endX-beginX)*25),rows=Math.ceil((beginZ-endZ)*25);
    const mound=(x,z)=>moundAt(x,z,a,b,w,h,lift);
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const x=beginX+(endX-beginX)*i/cols,z=beginZ+(endZ-beginZ)*j/rows;
      const offset=mound(x,z);
      const nx=(mound(x-.022,z)-mound(x+.022,z))/.044;
      const nz=(mound(x,z-.022)-mound(x,z+.022))/.044;
      const dist=1./Math.sqrt(1+nx*nx+nz*nz);
      const cap=contactAt(q,x,z);
      const y=cap.y+(cap.missing?.0058:0)+offset-.0011-.0056*Math.max(0,1.-offset*245.);
      target.position.push(x,y,z);
      target.normal.push(nx*dist,dist,nz*dist);
      target.color.push(.457,.391,.323,34);
      const u=(x-q.a[0])/(q.b[0]-q.a[0]),v=(z-q.a[2])/(q.d[2]-q.a[2]);
      target.uv.push(offset,lift,q.x+.5+(q.w-1)*(q.transpose?v:u),q.y+.5+(q.h-1)*(q.transpose?u:v));
      if(i===cols||j===rows)continue;
      const m=start+j*(cols+1)+i,n=m+cols+1;
      target.index.push(m,m+1,n+1,m,n+1,n);
    }
  }
}

const choose=(a,r)=>a[Math.floor(r()*a.length)];

// Pack three compact instance attributes per fragment, grouped by 4.5 m
// cells and size class. Reuse the large receiver chart under every piece.
export function scatter(world,size=2048,coarse=false){
  const {print,mask}=footprints(size);
  const r=randomSource(17310861),bins=new Map();
  let count=0;
  const tally=[0,0,0];
  for(const [x,y,z,rad,k] of world.prints){
    const layer=y< -1.5?3:y>3.5?31:x>11.54?18:2;
    if(Math.abs(y)<.04||Math.abs(y+1.62)<.04||Math.abs(y-3.75)<.04)print(layer,x,z,rad,k);
  }
  for(const q of world.floors){
    const W=q.b[0]-q.a[0],L=q.a[2]-q.d[2];
    const pool=q.zone===3,deck=q.zone===2;
    const nearby=heaps.filter(([id,x,z,a,b])=>id===q.zone&&x>q.a[0]-a&&x<q.b[0]+a&&z>q.d[2]-b&&z<q.a[2]+b);
    function place(x,z,force=0){
      if(x<q.a[0]||x>=q.b[0]||z<q.d[2]||z>=q.a[2])return;
      if(pool && Math.abs(x)<3 && z>7.752)return;
      if(deck && Math.abs(Math.abs(x)-5.25)<.65 && Math.abs(z)<11.24)return;
      if(pool && Math.abs(z+9.931)<.186 &&
         Math.min(Math.abs(Math.abs(x)-3.8),Math.abs(Math.abs(x)-1.46))<.19)return;
      const sample=contactAt(q,x,z);
      let mound=0;
      for(const [,a,b,w,h,lift] of nearby)mound+=moundAt(x,z,a,b,w,h,lift);
      const field=terrainNoise(x*3.134+6.241,z*3.134-18.183);
      const patch=terrainNoise(x*.792-12.1,z*.792+5.834);
      const cluster=clamp(.61*field+.59*patch+.953*sample.dirt+.216*Number(sample.missing)+mound*7-.18);
      const density=(pool?.041:.023)+(.43*sample.dirt+.52*cluster*cluster);
      if(!force && r()>=density)return;
      if(force && r()>clamp(.047+.29*cluster+18.9*mound+.169*patch+.17*field))return;
      // Separate grit, larger irregular stones and glazed tile offcuts. Keep
      // broken pieces concentrated in the collapse zones and around bare beds.
      let mode=0;
      const broken=force?(r()<.169):r()<.016*(.21+sample.dirt+cluster);
      if(broken)mode=2;
      else if(force||r()<.074+.167*cluster)mode=1;
      const radius=mode===0?r(.00147,.00636)*(1.+.34*cluster):
        mode===1?(force?r(.013,.061):r(.005,.022))*(.81+.373*cluster):
        force?r(.026,.079):r(.009,.047);
      const shape=r(.351,1.092);
      const height=mode===2?r(.0038,.0119):radius*r(.223,mode===1?.911:.61);
      const tilt=mode===2?r(-.086,.105)+Math.min(.52,mound*4.)*r(-1,1):r(-.111,.14);
      const phi=r(0,tau);
      const color=choose(mode===2?ceramic:shale,r);
      const value=r(.713,1.191)*(1.-.257*sample.dirt)*(mode===0?.917:1.);
      const u=(x-q.a[0])/W,v=(q.a[2]-z)/L;
      const s=q.x+.5+(q.w-1)*(q.transpose?v:u);
      const t=q.y+.5+(q.h-1)*(q.transpose?u:v);
      const base=sample.y+(sample.missing&&mound>.007?.0056:0)+mound*.984-
        (mound>.0003?height*r(.01,.19):0.)+Math.abs(tilt)*radius*.423;
      const id=q.zone+'-'+Math.floor(x/4.5)+'-'+Math.floor(z/4.5)+'-'+mode;
      let tile=bins.get(id);
      if(!tile){
        tile={mode,region:q.zone,points:[],minX:x,maxX:x,minZ:z,maxZ:z,y:q.a[1]};
        bins.set(id,tile);
      }
      tile.minX=Math.min(tile.minX,x);tile.maxX=Math.max(tile.maxX,x);
      tile.minZ=Math.min(tile.minZ,z);tile.maxZ=Math.max(tile.maxZ,z);
      tile.points.push(x,base,z,radius,Math.cos(phi),Math.sin(phi),shape,height,
        color[0]*value,color[1]*value,color[2]*value,tilt, s,t,r(),mode);
      print(q.zone,x,z,radius,mode===0?.369:.649);
      tally[mode]++;count++;
    }
    const number=Math.floor(W*L*(coarse?209:908)*(pool?1.39:1.));
    for(let j=0;j<number;j++)place(r(q.a[0],q.b[0]),r(q.d[2],q.a[2]));
    for(const [,cx,cz,w,h] of nearby){
      for(let j=0;j<w*h*(coarse?1139:2739);j++){
        const phi=r(0,tau),rho=Math.sqrt(r(.0,1.92));
        place(cx+w*Math.cos(phi)*rho,cz+h*Math.sin(phi)*rho,1);
      }
    }
  }
  for(const bin of bins.values())bin.points=new Float32Array(bin.points);
  return {bins,mask,tally,count};
}
