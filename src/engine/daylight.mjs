import panes from '../shaders/daylight.glsl';
import shadow from '../shaders/solar-shadow.glsl';

export function withDaylight(template){
  return template.replace('/* DAYLIGHT */',()=>panes)
    .replace('/* SOLAR SHADOW */',()=>shadow);
}
