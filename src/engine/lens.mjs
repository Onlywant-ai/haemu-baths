// Radial distance is measured in sensor pixels, normalised by its diagonal.
// Keep the focal length at the centre and render room beyond all four edges.
export const LENS={
  radial:.128,quartic:.022,readout:.0064,shutter:.0118,
  maxReadout:.020,maxTravel:.043
};
export const overscan=1/(1+LENS.radial+LENS.quartic);

export function exposureTiming(seconds,fresh,amount){
  if(fresh||seconds<.0001||seconds>.125||!amount)return [0,0];
  return [LENS.readout*amount/seconds,LENS.shutter*amount/seconds];
}

// The fully masked part of the gate has no visible surface to tap.
export function insideGate(x,y,w,h){
  const a=Math.abs(x*2-1),b=Math.abs(y*2-1),short=Math.min(w,h);
  const rx=.041*Math.min(w,short*1.52),ry=.041*Math.min(h,short*1.52);
  const u=Math.max(0,1-(.5*(1-a)-.0029-.0073*b*b)*w/rx);
  const v=Math.max(0,1-(.5*(1-b)-.0023-.0043*a*a)*h/ry);
  return u*u+v*v<=1;
}

// CPU counterpart of the sensor mapping. Touch coordinates enter in CSS order,
// the return value is a bottom-left texture coordinate in the linear image.
export function sensorUV(x,y,w,h,optics,rotation,readout){
  const a=x*2-1,b=1-y*2;
  const r=(a*a*w*w+b*b*h*h)/(w*w+h*h);
  const k=optics?overscan*(1+r*(LENS.radial+LENS.quartic*r)):1;
  let u=.5+.5*a*k,v=.5+.5*b*k;
  if(readout){
    const m=rotation.elements,px=2*u-1,py=2*v-1;
    const div=m[3]*px+m[7]*py+m[15];
    if(div>.001){
      const dx=.5*((m[0]*px+m[4]*py+m[12])/div-px);
      const dy=.5*((m[1]*px+m[5]*py+m[13])/div-py);
      const scale=-.5*b*Math.min(readout,LENS.maxReadout*Math.min(w,h)/Math.max(.001,Math.hypot(dx*w,dy*h)));
      u+=dx*scale;v+=dy*scale;
    }
  }
  return [u,v];
}
