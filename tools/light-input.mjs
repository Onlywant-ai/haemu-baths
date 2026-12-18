import {createHash} from 'node:crypto';
import {atlasWidth} from '../src/scene/mesh.mjs';
import {SUN,SUN_COLOR} from '../src/scene/palette.mjs';
import {paneSheet,GLASS_X,PANE_WIDTH,PANE_HEIGHT,PANE_RES,SUN_RADIUS,SKY_COLOR} from '../src/scene/daylight.mjs';

// Outside foliage does not need lightmap UVs, but whole crowns occlude
// the sky and the sun and cast coloured indirect light back through the glass.
export function exteriorTriangles(world){
  const {index,position,color}=world.batches.garden;
  let size=0;
  for(let i=0;i<index.length;i+=3)if(color[4*index[i]+3]===15)size++;
  const out=new Float32Array(size*12);
  let at=0;
  for(let i=0;i<index.length;i+=3){
    const k=4*index[i];
    if(color[k+3]!==15)continue;
    for(let v=0;v<3;v++)for(let j=0;j<3;j++)out[at++]=position[3*index[i+v]+j];
    for(let j=0;j<3;j++)out[at++]=Math.min(.54,.64*Math.pow(color[k+j],2.2));
  }
  return out;
}

// Same packed little-endian layout as the input reader in irradiance.cpp.
export function lightingInput(world) {
  const charts=world.charts.length/31;
  const exterior=exteriorTriangles(world);
  const header=Buffer.alloc(72);
  [atlasWidth,world.height,charts].forEach((k,i)=>header.writeUInt32LE(k,i*4));
  [...SUN,...SUN_COLOR,SUN_RADIUS,GLASS_X,PANE_WIDTH,PANE_HEIGHT].forEach((v,i)=>header.writeFloatLE(v,12+4*i));
  header.writeUInt32LE(PANE_RES,52);
  SKY_COLOR.forEach((v,i)=>header.writeFloatLE(v,56+i*4));
  header.writeUInt32LE(exterior.length/12,68);
  const input=Buffer.concat([header,Buffer.from(world.charts.buffer),Buffer.from(paneSheet(world).buffer),
    Buffer.from(exterior.buffer)]);
  const hash=createHash('sha256').update(input).digest('hex');
  return {charts,input,hash};
}
