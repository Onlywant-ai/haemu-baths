import { randomSource } from './mesh.mjs';
import { bedHeight,deposit,terrainNoise } from './bedding.mjs';

// Tile relief is part of the geometry. The grout beds share nodes at opposite
// edges and the ceramic lips meet them below the glaze. Coordinates u,v increase
// towards +X and -Z, so the same winding produces an upward normal on all floors.
const pitDepth=.00635,pitRim=.00165;
const groutDepth=zone=>zone===3?.0028:zone===18?.0026:.0032;
const sq=[[-1,-1],[1,-1],[1,1],[-1,1]];
function perimeter(chipped,r){
  if(!chipped)return sq;
  const points=[],k=Math.floor(r(0,4));
  for(let i=0;i<4;i++){
    const [x,y]=sq[i];
    if(i!==k){points.push([x,y,0]);continue}
    const a=r(.159,.974),b=r(.17,.954);
    const bite=[[x*(1-a),y,.42],[x*(1-a*r(.66,.81)),y*(1-b*r(.23,.56)),1],
                [x*(1-a*r(.2,.44)),y*(1-b*r(.7,.87)),1],[x,y*(1-b),.44]];
    points.push(...(i%2?bite:bite.reverse()));
  }
  return points;
}

function tint(x,z,zone,key,sun,seed) {
  const layer=terrainNoise(x*.819+47.924,z*.819-29.314);
  const kiln=terrainNoise(x*1.967-17.49,z*1.967+2.974);
  let rgb;
  if(zone===3){
    // Two full rows of dark cobalt field tiles form each lane. They stop at
    // the cross and line up with the targets on the far wall.
    const dx=Math.abs(x-2.875*Math.round(x/2.875));
    const lane=(dx<.125 && z>=-9.375 && z<6.5) || (dx<.625 && Math.abs(z+9.25)<.125);
    const border=Math.abs(x)>5.125||Math.abs(z)>10.875;
    if(lane)rgb=[.105,.164,.198];
    else if(border)rgb=[.238,.43,.428];
    else if(seed<.021)rgb=[.452,.624,.586];
    else if(seed<.045)rgb=[.721,.731,.661];
    else if(layer+key*.32>.63)rgb=[.689,.765,.737];
    else rgb=[.799,.819,.779];
  }else if(zone===18){
    const border=Math.abs(x-14.94)>3.106 || z< -15.084 || z> -2.556;
    rgb=border?[.221,.418,.435]:key>.941?[.629,.718,.684]:[.576,.673,.625];
  }else if(zone===31){
    const trim=x<7.22||x>10.92||z< -14.961;
    rgb=trim?[.341,.388,.348]:[.677,.533,.409];
  }else{
    const edge=Math.min(x+8.44,11.36-x,15.354-Math.abs(z));
    rgb=edge<.39?[.411,.5,.452]:[.796,.725,.59];
  }
  const fade=.91+.128*key+.065*kiln+.037*layer;
  const tone=(sun-.5)*.049;
  return [rgb[0]*fade+tone,rgb[1]*fade,rgb[2]*fade-tone*.79];
}

function reserve(b,n){
  const size=26*n; // Maximum outline (7), three rings and one fan, plus 4 mortar vertices.
  b.position=new Float32Array(3*size);b.normal=new Float32Array(3*size);
  b.color=new Float32Array(4*size);b.uv=new Float32Array(4*size);
  b.index=new Uint32Array(111*n);b.vertices=0;b.elements=0;
}
function finish(b){
  for(const key of ['position','normal'])b[key]=b[key].subarray(0,b.vertices*3);
  for(const key of ['color','uv'])b[key]=b[key].subarray(0,b.vertices*4);
  b.index=b.index.subarray(0,b.elements);
}
function layPanel(w,q,r){
  const {a,b,d,cols,rows,zone}=q;
  const target=w.batches[q.mesh],pool=zone===3,shower=zone===18;
  const mat=pool?24:shower?25:23;
  const W=b[0]-a[0],H=a[2]-d[2],sx=W/cols,sz=H/rows;
  const P=target.position,N=target.normal,C=target.color,U=target.uv,I=target.index;
  const grout=groutDepth(zone);
  const surf=new Float32Array((cols+1)*(rows+1)),grime=surf.slice();
  const stride=cols+1;
  q.corners=surf;q.dirt=grime;q.lay=new Float32Array(cols*rows*3);
  q.start=target.elements;
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const index=j*stride+i;
    const x=a[0]+i*sx,z=a[2]-j*sz;
    surf[index]=bedHeight(x,z,zone);
    grime[index]=deposit(x,z,zone);
  }
  const sand=[.468,.418,.328];
  const stats=w.floorStats[zone];
  let side=0,base=0;
  function node(u,v,dy,nx,nz,rgb,material,edge){
    const j=target.vertices++,p=3*j,k=4*j;
    const x=(u-side)/sx,z=(v-base)/sz;
    const h=(arr,i)=>arr[i]*(1-x)+arr[i+1]*x;
    const offset=Math.round(base/sz)*stride+Math.round(side/sx);
    const height=h(surf,offset)*(1-z)+h(surf,offset+stride)*z;
    const y=height+dy;
    const f=1/Math.sqrt(1+nx*nx+nz*nz);
    P[p]=a[0]+u;P[p+1]=a[1]+y;P[p+2]=a[2]-v;
    N[p]=nx*f;N[p+1]=f;N[p+2]=nz*f;
    C[k]=rgb[0];C[k+1]=rgb[1];C[k+2]=rgb[2];C[k+3]=material;
    U[k]=h(grime,offset)*(1-z)+h(grime,offset+stride)*z;
    U[k+1]=edge;
    U[k+2]=q.x+.5+(q.w-1)*(q.transpose?v/H:u/W);
    U[k+3]=q.y+.5+(q.h-1)*(q.transpose?u/W:v/H);
  }
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
    side=col*sx;base=row*sz;
    const cell=row*stride+col;
    const cx=side+sx*.5,cz=base+sz*.5;
    const x=a[0]+cx,z=a[2]-cz;
    const stain=grime[cell];
    const protectedStep=pool && Math.abs(x)<3.01 && z>7.75;
    const buckling=terrainNoise(x*1.835+13,z*1.835-2);
    const damage=(pool?.014:shower?.007:.011)+stain*stain*.145+Math.max(0,buckling-.577)*.595;
    const lost=!protectedStep && r()<damage*(pool?.76:.353);
    const chipped=!lost && r()<damage*2.87+.066;
    const j=target.vertices;
    for(const [i,k] of sq)node(cx+i*sx*.5,cz+k*sz*.5,-grout,0,0,sand,q.id,1.);
    const desc=(row*cols+col)*3;
    if(lost){
      // Match the neighbouring joints exactly around a missing tile, then
      // slope inward to the deeper trowel bed. No open seam at eye level.
      for(const [i,k] of sq)node(cx+i*(sx*.5-pitRim),cz+k*(sz*.5-pitRim),-pitDepth,0,0,sand,q.id,2.);
      for(let i=0;i<4;i++){
        const m=j+i,n=j+(i+1)%4;
        I.set([m,n,n+4,m,n+4,m+4],target.elements);
        target.elements+=6;
      }
      I.set([j+4,j+5,j+6,j+4,j+6,j+7],target.elements);target.elements+=6;
      q.lay[desc]=-pitDepth;stats.lost++;continue;
    }
    I.set([j,j+1,j+2,j,j+2,j+3],target.elements);target.elements+=6;
    stats.tiles++;
    if(chipped)stats.chipped++;
    const rgb=tint(x,z,zone,r(),r(),r());
    const key=perimeter(chipped,r);
    const seam=(pool?.00144:shower?.00123:.00208)+r(-.00025,.00023);
    const hx=sx*.5-seam,hz=sz*.5-seam;
    const rim=pool?.00213:shower?.00154:.00314;
    const level=r(-.00039,.00054)+(chipped&&r()<.17?r(.00027,.003):0);
    const k=pool||shower?.0076:.00255;
    const ax=r(-k,k),az=r(-k,k);
    q.lay[desc]=level;q.lay[desc+1]=ax;q.lay[desc+2]=az;
    const dx=ax-.5*((surf[cell+1]-surf[cell])+(surf[cell+stride+1]-surf[cell+stride]))/sx;
    const dz=az-.5*((surf[cell+stride]-surf[cell])+(surf[cell+stride+1]-surf[cell+1]))/sz;
    const first=target.vertices;
    node(cx,cz,level+.00016,dx,-dz,rgb,mat,-1);
    for(const [i,l,cut=0] of key){
      const u=i*hx,v=l*hz;
      const y=level-u*ax-v*az-.000772*cut;
      const edge=.005+.031*cut;
      node(cx+i*(hx-rim),cz+l*(hz-rim),y,dx+i*edge,-dz-l*edge,rgb,mat,cut*.26);
      node(cx+u,cz+v,y-.00099,i*.329+dx,-l*.329-dz,rgb,mat,.182+cut*.552);
      node(cx+u,cz+v,Math.min(-.00726,y-.00268),i*3.69,-l*3.69,rgb,mat,1.34+cut*.39);
    }
    for(let i=0;i<key.length;i++){
      const m=first+1+i*3,n=first+1+((i+1)%key.length)*3;
      I.set([first,m,n,m,m+1,n+1,m,n+1,n,m+1,m+2,n+2,m+1,n+2,n+1],target.elements);
      target.elements+=15;
    }
  }
  q.end=target.elements;
}

// Evaluate the same sloping tile as the display mesh. Used for grains and
// detached tile pieces small enough to disappear if placed at a fixed height.
export function contactAt(q,x,z) {
  const sx=(q.b[0]-q.a[0])/q.cols,sz=(q.a[2]-q.d[2])/q.rows;
  const dx=(x-q.a[0])/sx,dz=(q.a[2]-z)/sz;
  const i=Math.max(0,Math.min(q.cols-1,Math.floor(dx))),j=Math.max(0,Math.min(q.rows-1,Math.floor(dz)));
  const u=dx-i,v=dz-j,cell=j*(q.cols+1)+i,desc=(j*q.cols+i)*3;
  const h=(arr,k)=>arr[k]*(1-u)+arr[k+1]*u;
  const mix=a=>h(a,cell)*(1-v)+h(a,cell+q.cols+1)*v;
  const elev=q.lay[desc];
  const slope=sx*(u-.5)*q.lay[desc+1]+sz*(v-.5)*q.lay[desc+2];
  const crown=.00016*(1-2*Math.max(Math.abs(u-.5),Math.abs(v-.5)));
  const missing=elev<-.005;
  const rim=missing?Math.max(0,1-Math.min(sx*u,sx*(1-u),sz*v,sz*(1-v))/pitRim):0;
  const y=q.a[1]+mix(q.corners)+elev-slope+(missing?rim*(pitDepth-groutDepth(q.zone)):crown);
  return {y,dirt:mix(q.dirt),missing};
}

export function pave(w){
  const counts={pavers:0,apron:0,washPavers:0};
  w.floorStats={};
  // Only replace display geometry. Four slab corners still describe each
  // large light receiver, keeping the precomputed light continuous.
  for(const q of w.floors){
    q.zone=q.a[1]>2?31:q.id;
    q.mesh=q.id===3?'pavers':q.id===18?'washPavers':'apron';
    const size=q.id===3?.125:q.id===18?.1:.4;
    q.cols=Math.max(1,Math.round((q.b[0]-q.a[0])/size));
    q.rows=Math.max(1,Math.round((q.a[2]-q.d[2])/size));
    counts[q.mesh]+=q.cols*q.rows;
    w.floorStats[q.zone]??={tiles:0,chipped:0,lost:0};
  }
  for(const name in counts)reserve(w.batches[name],counts[name]);
  const r=randomSource(819742);
  for(const q of w.floors)layPanel(w,q,r);
  for(const name in counts)finish(w.batches[name]);
  for(const q of [...w.floors].reverse())w.batches[q.batch].index.splice(q.offset,6);
}
