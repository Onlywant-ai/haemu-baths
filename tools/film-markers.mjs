// Export the edit points from the same path samples that drive the films.
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {buildWorld} from '../src/scene/world.mjs';
import {ClassicWalker,Walker,ARCHIVE_RUN_RATE} from '../src/engine/navigation.mjs';
import {recordTake} from '../src/engine/walk-take.mjs';
import {FOOTFALLS,SHOTS} from '../src/engine/tour.mjs';

const folder=process.argv[2]||'.work/film-archive';
const {colliders}=buildWorld(true);
const rows=[['file','fps','frame_0_based','seconds','event','wet','shot']];
const frames=(file,fps,events)=>{
  for(const e of events.slice().sort((a,b)=>a.time-b.time)){
    rows.push([file,fps,Math.round(e.time*fps),e.time.toFixed(6),e.name??'step',
      e.wet===undefined?'':Number(e.wet),e.idx+1]);
  }
};
const cuts=[{name:'run_in',time:7.5,idx:0},{name:'run_out_exclusive',time:12.5,idx:0}];
frames('A-110.mp4',60,[...recordTake(colliders,ClassicWalker,0,ARCHIVE_RUN_RATE).steps,...cuts]);
frames('B-Vertical.mp4',60,[...recordTake(colliders,Walker,0).steps,...cuts]);
frames('B-Side.mp4',60,[...recordTake(colliders,Walker,1).steps,...cuts]);
frames('B-Tour.mp4',30,[...FOOTFALLS,...SHOTS.map(({start:time},idx)=>({time,idx,name:'shot'}))]);
mkdirSync(folder,{recursive:true});
writeFileSync(join(folder,'markers.csv'),rows.map(row=>row.join(',')).join('\r\n')+'\r\n');
console.log(rows.length-1,'markers in',folder);
