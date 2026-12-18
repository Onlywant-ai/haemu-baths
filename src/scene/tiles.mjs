import { randomSource } from './mesh.mjs';

// The slab receives indirect light for both its exposed mortar and the tiles.
// Capture its vertices now, before the next wall allocates a different chart.
export function tileBox(w,m,p,size,faces,kind,skip=0) {
  const batch=w.current;
  let first=batch.position.length/3;
  const density=kind==='pool'?32:kind==='wash'?22:20;
  w.box([...m.slice(0,4),Math.max(density,m[4])],p,size,null,skip);
  for(let face=0;face<6;face++){
    if(skip & (1<<face))continue;
    if(faces.includes(face))w.wallPanels.push({batch:batch.name,first,face,kind});
    first+=4;
  }
}

function finishColor(source,kind,x,y,z,j,rows,r) {
  let red=source[0],green=source[1],blue=source[2];
  const lot=r()+.29*Math.sin(2.92*x+2.54*z+1.23*y)+.12*Math.cos(4.9*y-1.04*z);
  const pool=kind==='pool';
  if(pool){
    // Different generations of pale celadon glaze and occasional blue repairs.
    [red,green,blue]=lot<.1?[.377,.676,.635]:lot<.26?[.517,.713,.638]:
      lot>.93?[.687,.792,.691]:lot>.675?[.618,.774,.687]:[.562,.738,.684];
    if(j===rows-1)[red,green,blue]=[.113,.386,.411];
    else if(j===rows-2 || j===0)[red,green,blue]=[.226,.559,.543];
    else if(j===rows-3)[red,green,blue]=lot>.3?[.365,.642,.603]:[.559,.738,.642];
    // Lane targets on the north wall line up with the painted floor lanes.
    const lane=Math.abs(x-Math.round(x/2.82)*2.82);
    if(z<-10.99 && Math.abs(x)<3.65 && ((lane<.126 && j<9)||(lane<.38 && j===7)))
      [red,green,blue]=[.086,.239,.286];
    else if(r()<.041)[red,green,blue]=r()<.5?[.219,.546,.561]:[.709,.789,.724];
  }else if(lot<.011){
    red*=.82;green*=.92;blue*=.97;
  }
  const fade=r(.91,1.061)+(lot-.5)*.047;
  const hue=r(-.031,.031);
  return [red*fade+hue,green*fade,blue*fade-hue*.58];
}

// A broken corner is a cut in the outline. The exposed biscuit and the rounded
// glaze use separate vertex attributes so they react differently to water.
function outline(chip,r) {
  const points=[];
  const broken=chip?Math.floor(r(0,4)):-1;
  for(let i=0;i<4;i++){
    const x=(i===0||i===3)?-1:1,y=i<2?-1:1;
    if(i!==broken){
      points.push([x,y,0]);
      continue;
    }
    const a=r(.1,.88),b=r(.092,.91);
    const cut=[[x*(1-a),y,.55],[x*(1-a*r(.5,.76)),y*(1-b*r(.39,.67)),1],
               [x*(1-a*r(.28,.4)),y*(1-b*r(.65,.84)),1],[x,y*(1-b),.55]];
    points.push(...(i%2?cut:cut.reverse()));
  }
  return points;
}

// Allocate the largest possible set of vertices once. This avoids expanding
// seven million JS numbers in dynamic arrays before conversion to WebGL data.
function reserveTiles(w){
  let maximum=0;
  for(const {batch,first} of w.wallPanels){
    const p=w.batches[batch].position;
    const length=(a,b)=>Math.hypot(p[a]-p[b],p[a+1]-p[b+1],p[a+2]-p[b+2]);
    const i=first*3;
    maximum+=Math.max(1,Math.round(length(i,i+3)/.125))*Math.max(1,Math.round(length(i,i+9)/.125));
  }
  // A clipped corner has seven outline vertices. Each has three rings.
  const maxVertices=maximum*(1+3*7);
  const b=w.batches.enamel;
  b.position=new Float32Array(maxVertices*3);
  b.normal=new Float32Array(maxVertices*3);
  b.color=new Float32Array(maxVertices*4);
  b.uv=new Float32Array(maxVertices*4);
  b.index=new Uint32Array(maximum*7*15);
  b.vertices=0;b.elements=0;
}
function cladPanel(w,panel,r) {
  const {batch,first,face,kind}=panel;
  const b=w.batches[batch], target=w.batches.enamel;
  const pos=k=>b.position.slice((first+k)*3,(first+k)*3+3);
  const uv=k=>b.uv.slice((first+k)*4+2,(first+k)*4+4);
  // The -Z face in World.box starts with a vertical edge.
  const [origin,along,rise]=face===0?[3,0,2]:[0,1,3];
  const a=pos(origin),e=pos(along),top=pos(rise);
  const width=Math.hypot(e[0]-a[0],e[2]-a[2]),height=top[1]-a[1];
  const tx=(e[0]-a[0])/width, tz=(e[2]-a[2])/width, nx=-tz,nz=tx;
  const u0=uv(origin),u1=uv(along),u3=uv(rise);
  const ux=(u1[0]-u0[0])/width,uy=(u3[0]-u0[0])/height;
  const vx=(u1[1]-u0[1])/width,vy=(u3[1]-u0[1])/height;
  const source=b.color.slice(first*4,first*4+3);
  for(let i=0;i<4;i++)b.color[4*(first+i)+3]=20;
  const cols=Math.max(1,Math.round(width/.125)),rows=Math.max(1,Math.round(height/.125));
  const sx=width/cols,sy=height/rows;
  // Only the first two coordinates are local. The last two still point to the
  // original lightmap. Supply grid units even behind a missing tile.
  for(let k=0;k<4;k++){
    const p=pos(k),uvOffset=(first+k)*4;
    b.uv[uvOffset]=((p[0]-a[0])*tx+(p[2]-a[2])*tz)/sx;
    b.uv[uvOffset+1]=(p[1]-a[1])/sy;
  }
  const mat=face>=2?21:22;
  const pool=kind==='pool',stall=kind==='stall';
  const phase=r(0,20);
  const stats=w.tileStats;
  panel.start=target.elements;
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const cx=(i+.5)*sx+r(-.00041,.00041),cy=(j+.5)*sy+r(-.00035,.00035);
    const x=a[0]+tx*cx,y=a[1]+cy,z=a[2]+tz*cx;
    const cluster=Math.sin(cx*3.15+1.6*cy+phase)+Math.sin(8.4*cy+1.2*cx)+.58*Math.sin(10.7*cx-6.3*cy);
    const wear=(pool?.017:.006)+(cluster>1.9?.195:cluster>1.48?.028:0)+(j<2?.014:0);
    if(r()<wear && !stall){
      stats.lost++;
      continue;
    }
    const damaged=r()<.052+wear*2.42;
    if(damaged)stats.chipped++;
    stats.tiles++;
    const tile=outline(damaged,r);
    const [red,green,blue]=finishColor(source,kind,x,y,z,j,rows,r);
    const key=r(.001,.999);
    const hx=sx*.5-r(.00134,.00199),hy=sy*.5-r(.00131,.00195);
    const tiltX=r(-.011,.011),tiltY=r(-.011,.011);
    const depth=r(.0069,.00937)+(damaged?r(-.0017,.0006):0.);
    const start=target.vertices;
    function vertex(dx,dy,d,du,dv,rim) {
      const f=1/Math.sqrt(1+du*du+dv*dv);
      const u=cx+dx,v=cy+dy;
      const j=target.vertices++,a=j*3,b=j*4;
      const P=target.position,N=target.normal,C=target.color,U=target.uv;
      P[a]=x+tx*dx+nx*d;P[a+1]=y+dy;P[a+2]=z+tz*dx+nz*d;
      N[a]=(nx+tx*du)*f;N[a+1]=dv*f;N[a+2]=(nz+tz*du)*f;
      C[b]=red;C[b+1]=green;C[b+2]=blue;C[b+3]=mat;
      U[b]=key;U[b+1]=rim;U[b+2]=u0[0]+u*ux+v*uy;U[b+3]=u0[1]+u*vx+v*vy;
    }
    // The negative part measures distance to the rim. Positive values
    // distinguish rolled glaze, fracture and the unglazed body of the tile.
    vertex(0,0,depth+.00025,tiltX,tiltY,-1.);
    for(const [px,py,cut] of tile){
      const dx=px*hx,dy=py*hy;
      const d=depth-dx*tiltX-dy*tiltY-.00095*cut;
      const k=.009+.01*cut;
      vertex(dx*.959,dy*.959,d,tiltX+px*k,tiltY+py*k,cut*.27);
      vertex(dx,dy,d-.00141,px*.452,py*.452,.18+cut*.79);
      vertex(dx,dy,.00009,px*2.7,py*2.7,1.+cut*.37);
    }
    for(let k=0;k<tile.length;k++){
      const p=start+1+k*3,q=start+1+((k+1)%tile.length)*3;
      target.index.set([start,p,q,
        p,p+1,q+1,p,q+1,q,
        p+1,p+2,q+2,p+1,q+2,q+1],target.elements);
      target.elements+=15;
    }
  }
  panel.end=target.elements;
}
export function buildTiles(w){
  w.tileStats={tiles:0,chipped:0,lost:0};
  // Never change the random stream used for larger lightmap receivers.
  const r=randomSource(90374);
  reserveTiles(w);
  for(const wall of w.wallPanels)cladPanel(w,wall,r);
  const b=w.batches.enamel;
  // World.finish() copies just the used ranges to the final GPU buffers.
  for(const k of ['position','normal'])b[k]=b[k].subarray(0,3*b.vertices);
  for(const k of ['color','uv'])b[k]=b[k].subarray(0,4*b.vertices);
  b.index=b.index.subarray(0,b.elements);
}
