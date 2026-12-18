import { World } from './mesh.mjs';
import { architecture } from './hall.mjs';
import { fittings } from './fittings.mjs';
import { annex } from './annex.mjs';
import { garden } from './garden.mjs';
import { weathering } from './weather.mjs';
import { buildTiles } from './tiles.mjs';
import { pave } from './paving.mjs';
import { banks } from './scree.mjs';

export function buildWorld(baking=false){
  const w=new World(baking);
  architecture(w);
  fittings(w);
  annex(w);
  // Both tree versions place their ivy on exactly the same lightmap charts.
  // Retain the allocator at the entrance to this batch for a later Q switch.
  if(!baking)w.gardenAtlas={height:w.height,rows:structuredClone(w.rows)};
  garden(w);
  weathering(w);
  buildTiles(w);
  pave(w);
  banks(w);
  return w.finish();
}
