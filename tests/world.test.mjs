import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Matrix4} from 'three';
import {SUN} from '../src/scene/palette.mjs';
import {solarCamera} from '../src/engine/solar.mjs';
import {PANE_RES,paneSheet,glassCoordinates} from '../src/scene/daylight.mjs';
import {sunPose,sunDuration,sunCuts} from '../tools/sun-film.mjs';
import {lightingInput,exteriorTriangles} from '../tools/light-input.mjs';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {buildWorld} from '../src/scene/world.mjs';
import {atlasWidth} from '../src/scene/mesh.mjs';
import {Walker,validFooting,STOPS,floorAt} from '../src/engine/navigation.mjs';
import {tourAt,duration,FOOTFALLS} from '../src/engine/tour.mjs';
import {inundated,waterline,DRIPS} from '../src/scene/bedding.mjs';
import {floorPose,floorDuration,floorCuts} from '../tools/floor-film.mjs';
import {contactAt} from '../src/scene/paving.mjs';
import {scatter} from '../src/scene/scree.mjs';

const world=buildWorld(true);
const walker=new Walker(world.colliders);

test('Offline irradiance was baked from the current scene',()=>{
  const bake=JSON.parse(readFileSync('assets/bake.json','utf8'));
  assert.equal(world.height,bake.height);
  assert.equal(world.samples,bake.samples);
  assert.equal(world.charts.length,bake.charts*31);
  const {hash}=lightingInput(world);
  assert.equal(hash,bake.sha256,'Lighting out of date. Run npm run bake');
  const irradiance=gunzipSync(readFileSync('assets/irradiance.bin'));
  assert.equal(bake.layers,2);
  const count=atlasWidth*world.height;
  assert.equal(irradiance.length,count*8);
  const slopes=irradiance.subarray(count*4);
  let directional=0,contact=0;
  for(let i=0;i<slopes.length;i+=4){
    if(slopes[i]&&Math.abs(slopes[i]-128)+Math.abs(slopes[i+1]-128)+Math.abs(slopes[i+2]-128)>16)directional++;
    if(slopes[i+3]>70)contact++;
  }
  assert.ok(directional>world.samples*.12);
  assert.ok(contact>world.samples*.03);
  assert.ok(irradiance.some(v=>v>120));
});
test('Charts fit the atlas and never overlap',()=>{
  const used=new Uint8Array(atlasWidth*world.height);
  let pixels=0;
  for(let j=0;j<world.charts.length;j+=31){
    const [x,y,w,h]=world.charts.subarray(j,j+4);
    assert.ok(x>=0&&y>=1&&w>=1&&h>=1&&x+w<=atlasWidth&&y+h<=world.height);
    for(let v=y;v<y+h;v++)for(let u=x;u<x+w;u++){
      assert.equal(used[v*atlasWidth+u]++,0);pixels++;
    }
  }
  assert.equal(world.samples,pixels);
});
test('All vertices have normals, chart coordinates and valid indices',()=>{
  for(const b of Object.values(world.batches)){
    assert.ok(b.position.every(Number.isFinite)&&b.normal.every(Number.isFinite)&&b.uv.every(Number.isFinite));
    assert.equal(b.position.length,b.normal.length);
    assert.equal(b.uv.length,b.color.length);
    assert.ok(b.index.every(i=>i<b.position.length/3));
    for(let i=0;i<b.normal.length;i+=3){
      const len=Math.hypot(b.normal[i],b.normal[i+1],b.normal[i+2]);
      assert.ok(Math.abs(len-1)<.004,b.name+' degenerate normal at '+i);
    }
  }
});
test('Each ceramic panel faces the room and samples its own backing chart',()=>{
  const {enamel}=world.batches;
  const {tiles,lost,chipped}=world.tileStats;
  assert.ok(world.wallPanels.length>50);
  assert.ok(tiles>25000 && lost>250 && chipped>1500);
  assert.equal(enamel.position.length/3,tiles*13+chipped*9);
  const dot=(u,v)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2];
  const delta=(b,i,p)=>[b.position[i*3]-p[0],b.position[i*3+1]-p[1],b.position[i*3+2]-p[2]];
  let next=0;
  const seen=new Uint8Array(enamel.position.length/3);
  for(const {batch,first,face,start,end} of world.wallPanels){
    assert.equal(start,next);assert.ok(end>start);next=end;
    const b=world.batches[batch];
    const a=b.position.subarray(first*3,first*3+3);
    const n=b.normal.subarray(first*3,first*3+3);
    const u=delta(b,first+1,a),v=delta(b,first+3,a);
    assert.ok(Math.abs(n[1])<1e-6);
    assert.equal(b.color[first*4+3],20);
    for(let k=start;k<end;k++){
      const i=enamel.index[k];
      if(seen[i])continue;
      seen[i]=1;
      const angle=dot(enamel.normal.subarray(3*i,3*i+3),n);
      assert.ok(angle>.22 && angle<1.00001);
      assert.equal(enamel.color[4*i+3],face>=2?21:22);
      const vertex=delta(enamel,i,a);
      const t=dot(vertex,n);
      const x=dot(vertex,u)/dot(u,u),y=dot(vertex,v)/dot(v,v);
      assert.ok(t>0 && t<.012 && x>=0 && x<=1 && y>=0 && y<=1);
      for(const axis of [2,3]){
        const uv=first*4+axis;
        const expected=b.uv[uv]+x*(b.uv[uv+4]-b.uv[uv])+y*(b.uv[uv+12]-b.uv[uv]);
        assert.ok(Math.abs(expected-enamel.uv[4*i+axis])<.001);
      }
    }
  }
  assert.equal(next,enamel.index.length);
  assert.ok(seen.every(Boolean),'Unreferenced ceramic vertices');
});
test('All ceramic triangles have outward winding, including chipped corners',()=>{
  const {enamel:e}=world.batches;
  const p=e.position;
  for(let i=0;i<e.index.length;i+=3){
    const a=3*e.index[i],b=3*e.index[i+1],c=3*e.index[i+2];
    const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2];
    const u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2];
    const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;
    const d=nx*e.normal[a]+ny*e.normal[a+1]+nz*e.normal[a+2];
    assert.ok(d>0,'Inverted ceramic triangle '+(i/3));
  }
});
test('Every spawn and every 1/30 second of the tour is reachable',()=>{
  assert.equal(duration,32);
  for(const s of [...STOPS,...Array.from({length:duration*30},(_,i)=>tourAt(i/30))]){
    walker.place(s);
    assert.ok(validFooting(walker.x,walker.z,walker.floor,world.colliders),s.name||s.p);
  }
});
test('Tour footfalls keep pace with the camera and water surface',()=>{
  let last=0,wet=0;
  for(const {x,y,z,time,idx,wet:damp} of FOOTFALLS){
    assert.ok(time>last&&time<duration);
    last=time;
    const s=tourAt(time);
    assert.equal(idx,s.idx);
    assert.ok(Math.hypot(x-s.p[0],z-s.p[2])<.14);
    assert.ok(validFooting(x,z,y,world.colliders));
    assert.equal(damp,inundated(x,y,z,1));
    if(damp){
      assert.ok(y===-1.62||y===0);
      wet++;
    }
  }
  assert.ok(wet>6&&wet<FOOTFALLS.length/2);
});
test('Stair flights, annex entrances, walls and pool edges',()=>{
  walker.place(STOPS[0]);
  walker.walk(0,-11);assert.equal(walker.floor,-1.62);
  walker.walk(0,11);assert.equal(walker.floor,0);
  function place(x,z){walker.place({p:[x,1.63,z],look:[x,1.63,z-1]});}
  place(9,14);
  walker.walk(0,-19);assert.equal(walker.floor,3.75);
  walker.walk(0,19);assert.equal(walker.floor,0);
  for(const z of [-4.32,-10.81]){
    place(9,z);walker.walk(5,0);assert.ok(walker.x>13.98);
    walker.walk(-5,0);assert.ok(walker.x<9.02);
  }
  place(9,-7.382);walker.walk(12,0);assert.ok(walker.x<11.4);
  place(6.14,0);walker.walk(-5,0);assert.ok(walker.x>5.4);
  place(8.19,13.81);walker.walk(0,18);assert.ok(walker.z<15);
});

test('Stones, bevels and recessed mortar all share the continuous floor lightmap',()=>{
  const used={};
  for(const q of world.floors){
    const b=world.batches[q.mesh],p=b.position;
    assert.equal(q.start,used[q.mesh]||0);
    used[q.mesh]=q.end;
    const W=q.b[0]-q.a[0],L=q.a[2]-q.d[2];
    const seen=new Set();
    for(let i=q.start;i<q.end;i++){
      const n=b.index[i];
      if(seen.has(n))continue;
      seen.add(n);
      const x=(p[3*n]-q.a[0])/W,z=(q.a[2]-p[3*n+2])/L;
      assert.ok(x>=-1e-6&&x<=1.000001&&z>=-1e-6&&z<=1.000001);
      assert.ok(Math.abs(b.uv[4*n+2]-q.x-.5-(q.w-1)*(q.transpose?z:x))<.001);
      assert.ok(Math.abs(b.uv[4*n+3]-q.y-.5-(q.h-1)*(q.transpose?x:z))<.001);
      assert.ok(b.normal[3*n+1]>0);
    }
    for(let i=q.start;i<q.end;i+=3){
      const a=3*b.index[i],c=3*b.index[i+1],d=3*b.index[i+2];
      const x=p[c]-p[a],y=p[c+1]-p[a+1],z=p[c+2]-p[a+2];
      const u=p[d]-p[a],v=p[d+1]-p[a+1],w=p[d+2]-p[a+2];
      const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;
      assert.ok(ny>=0 && nx*b.normal[a]+ny*b.normal[a+1]+nz*b.normal[a+2]>0);
    }
    let k=q.start,missing=0;
    for(let j=0;j<q.rows;j++)for(let i=0;i<q.cols;i++){
      const x=q.a[0]+W*(i+.5)/q.cols,z=q.a[2]-L*(j+.5)/q.rows;
      const sample=contactAt(q,x,z);
      // Four mortar corners in each tile must reach their neighbours at
      // precisely the same height, even next to a deeply recessed patch.
      const first=b.index[k];
      const depth=q.zone===3?.0028:q.zone===18?.0026:.0032;
      const offset=j*(q.cols+1)+i;
      for(const [m,step] of [0,1,q.cols+2,q.cols+1].entries()){
        assert.ok(Math.abs(p[(first+m)*3+1]-q.a[1]-q.corners[offset+step]+depth)<1e-6);
      }
      if(sample.missing){missing++;k+=30;continue;}
      const centre=b.index[k+6];
      assert.ok(Math.abs(sample.y-p[centre*3+1])<1e-6);
      // Every intact tile has four outline points, a chipped tile has seven.
      const chipped=b.index[k+6+3*15+2]!==centre+1;
      k+=6+(chipped?7:4)*15;
    }
    assert.equal(k,q.end);
    if(q.zone===3||q.zone===18)assert.equal(missing,world.floorStats[q.zone].lost);
  }
  for(const name in used)assert.equal(used[name],world.batches[name].index.length);
  assert.ok(world.floorStats[3].tiles>14000 && world.floorStats[3].chipped>2000);
});

test('Basin and deck fill from low spots. The gallery stays dry',()=>{
  const levels=[0,.5,1,1.5,2];
  for(let i=1;i<levels.length;i++)assert.ok(waterline(levels[i])>waterline(levels[i-1]));
  for(const q of world.floors){
    let partial=0;
    for(let j=0;j<q.rows;j++)for(let i=0;i<q.cols;i++){
      const x=q.a[0]+(q.b[0]-q.a[0])*(i+.5)/q.cols;
      const z=q.a[2]+(q.d[2]-q.a[2])*(j+.5)/q.rows;
      const wet=levels.map(t=>inundated(x,q.a[1],z,t));
      assert.ok(!wet[0] && wet.every((v,k)=>!v||k===4||wet[k+1]));
      if(q.zone===31)assert.equal(wet[4],false);
      if(wet[2])partial++;
    }
    if(q.zone!==31)assert.ok(partial>0&&partial<q.rows*q.cols);
  }
  for(const pos of [[-2.13,-1.62,3.8],[2.7,-1.62,-6.3],[14.5,0,-8.2],[17.309,0,-8.527]])
    assert.ok(inundated(...pos,1));
});

test('Debris instances receive light on their own floor and stamp all four contact layers',()=>{
  const s=scatter(world,1024,true);
  assert.equal(s.mask.length,4*1024*1024);
  const filled=[0,0,0,0],count=[0,0,0];
  for(let i=0;i<s.mask.length;i++)if(s.mask[i])filled[i%4]++;
  assert.ok(filled.every(n=>n>1000));
  for(const {region,points,mode} of s.bins.values()){
    assert.ok(points.every(Number.isFinite));
    assert.equal(points.length%16,0);
    for(let j=0;j<points.length;j+=16){
      const x=points[j],z=points[j+2],u=points[j+12],v=points[j+13];
      const q=world.floors.find(m=>m.zone===region&&u>m.x&&u<m.x+m.w&&v>m.y&&v<m.y+m.h);
      assert.ok(q && x>=q.a[0] && x<=q.b[0] && z>=q.d[2] && z<=q.a[2]);
      assert.ok(points[j+3]>0&&points[j+7]>0);
      assert.equal(points[j+15],mode);
      count[mode]++;
    }
  }
  assert.deepEqual(count,s.tally);
  assert.ok(count.every(n=>n>900));
  assert.equal(s.count,count.reduce((a,b)=>a+b));
});

test('The pool has a mosaic and four individually mapped curved paper notices',()=>{
  const {color,uv}=world.batches.detail;
  const panels=[],corners=[];
  for(let i=0;i<color.length;i+=4){
    if(color[i+3]===26)corners.push(i);
    if(color[i+3]===27)panels.push(i);
  }
  assert.equal(corners.length,4);
  assert.equal(panels.length,4*19*25);
  const stamps=new Set();
  for(let i=0;i<panels.length;i+=19*25){
    const start=panels[i];
    stamps.add(uv[start]+','+uv[start+1]);
  }
  assert.equal(stamps.size,4);
});

test('The close-up film has a safe camera path and shows three timed impacts',()=>{
  const cuts=new Set(floorCuts.map(t=>Math.round(t*30)));
  const hits=new Set();
  let previous;
  for(let i=0;i<floorDuration*30;i++){
    const {p,look,fov,time}=floorPose(i/30);
    const [x,y,z]=p;
    const level=floorAt(x,z,y-1.63);
    assert.ok(validFooting(x,z,level,world.colliders));
    assert.ok(y>level+.2 && fov>45 && fov<72);
    if(!cuts.has(i))assert.ok(Math.hypot(...p.map((a,k)=>a-previous[k]))<.055);
    previous=p;
    for(const [a,,b,h,period,phase] of DRIPS){
      if((time+phase)%period>1/30)continue;
      const aim=look.map((v,k)=>v-p[k]),to=[a-x,h-y,b-z];
      const angle=Math.acos(aim.reduce((sum,v,k)=>sum+v*to[k],0)/(Math.hypot(...aim)*Math.hypot(...to)));
      if(angle<fov*Math.PI/360 && Math.hypot(...to)<5.5)hits.add(phase);
    }
  }
  assert.equal(hits.size,DRIPS.length);
});

test('The sun clears a missing pane and passes through coloured fragments',()=>{
  const pixels=paneSheet(world);
  const pass=(p,ray=SUN)=>{
    const [u,v]=glassCoordinates(p,ray);
    const k=(Math.floor(v*PANE_RES)*PANE_RES+Math.floor(u*PANE_RES))*4;
    return [...pixels.slice(k,k+4)];
  };
  assert.deepEqual(pass([-.4,.02,-10]),[255,255,255,255]);
  const pane=pass([-.4,.02,-9.44]);
  assert.ok(pane[3]>164 && pane[3]<240);
  assert.equal(glassCoordinates([0,0,0],[0,1,0]),null);
  assert.equal(glassCoordinates([0,0,0],[1,0,0]),null);
  assert.equal(glassCoordinates([0,9,0],SUN),null);
  for(const [angle,teal] of [[Math.PI/16,true],[3*Math.PI/16,false]]){
    const [r,g,b,a]=pass([0,5.57+1.53*Math.sin(angle),1.53*Math.cos(angle)],[-1,0,0]);
    assert.ok(teal?(r<b&&b<g):(r>g&&g>b));
    assert.ok(Math.abs(a-(.213*r+.715*g+.072*b))<1);
  }
  assert.ok(exteriorTriangles(world).length/12>100000);
});
test('All indoor receivers fit inside the solar camera with a filter margin',()=>{
  const sun=new Vector3(...SUN).normalize();
  const light=solarCamera(sun,world);
  const {camera,axisX,axisY,footprint}=light;
  assert.ok(Math.abs(axisX.dot(sun))+Math.abs(axisY.dot(sun))<1e-6);
  assert.ok(footprint.x<.006 && footprint.y<.006);
  const view=new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  const p=new Vector3();
  for(const [name,{position}] of Object.entries(world.batches)){
    if(name==='garden'||name==='vista')continue;
    let maxXY=0,maxDepth=0;
    for(let i=0;i<position.length;i+=3){
      p.fromArray(position,i).applyMatrix4(view);
      maxXY=Math.max(maxXY,Math.abs(p.x),Math.abs(p.y));
      maxDepth=Math.max(maxDepth,Math.abs(p.z));
    }
    assert.ok(maxXY<.989 && maxDepth<1,name+' outside the light frustum');
  }
  for(const [limit,coarse,cap] of [[4096,false,4096],[2048,true,2048],[8192,true,3072]]){
    const {w,h}=solarCamera(sun,world,limit,coarse);
    assert.ok(w===cap&&h<=cap);
  }
});
test('Every shot of the sunlight film follows a continuous walkable path',()=>{
  const cuts=new Set(sunCuts.map(t=>Math.round(t*30)));
  let previous;
  for(let i=0;i<sunDuration*30;i++){
    const {p,look,fov}=sunPose(i/30),[x,y,z]=p;
    const floor=floorAt(x,z,y-1.63);
    assert.ok(validFooting(x,z,floor,world.colliders),String(i));
    assert.ok(y>floor+.2 && y<floor+2.05 && fov>45 && fov<72);
    if(!cuts.has(i))assert.ok(Math.hypot(...p.map((v,k)=>v-previous[k]))<.055);
    assert.ok(Math.hypot(...look.map((v,k)=>v-p[k]))>1);
    previous=p;
  }
});
