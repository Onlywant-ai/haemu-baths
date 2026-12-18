// Linear transmission of the remaining glass on the west wall. Rasterize the
// real triangles, including partly broken panes, in the wall's (z,y) plane.
// The CPU path tracer and the GPU project through this same sheet.
export const SKY_COLOR=[.72,.931,1.32];
export const GLASS_X=-8.715;
export const PANE_RES=1024;
export const PANE_WIDTH=32;
export const PANE_HEIGHT=8;
export const SUN_RADIUS=.00465; // tangent of the apparent solar half-angle
export function paneSheet(world){
  const {position:p,color:c,index:idx}=world.batches.glazing;
  const n=PANE_RES, texels=new Uint8Array(n*n*4);
  texels.fill(255);
  const u=v=>(.5+p[3*v+2]/PANE_WIDTH)*n;
  const v=i=>p[3*i+1]*n/PANE_HEIGHT;
  const west=i=>Math.abs(p[3*i]-GLASS_X)<.0001;
  for(let it=0;it<idx.length;it+=3){
    const a=idx[it],b=idx[it+1],d=idx[it+2];
    if(!west(a)||!west(b)||!west(d))continue;
    const U=u(a),V=v(a),sx=u(b)-U,sy=v(b)-V,tx=u(d)-U,ty=v(d)-V;
    const det=sx*ty-sy*tx;
    if(Math.abs(det)<1.e-6)continue;
    const left=Math.max(0,Math.floor(Math.min(U,u(b),u(d))));
    const right=Math.min(n,Math.ceil(Math.max(U,u(b),u(d))));
    const low=Math.max(0,Math.floor(Math.min(V,v(b),v(d))));
    const high=Math.min(n,Math.ceil(Math.max(V,v(b),v(d))));
    const r=c[4*a],g=c[4*a+1],blue=c[4*a+2];
    // The upper arch contains alternating fragments of teal and amber glass.
    const stained=blue>r||g<r*.8;
    const dye=stained?(blue>r?[.36,.697,.61]:[.888,.604,.286]):
      [Math.min(.945,.374+.539*r),Math.min(.91,.38+.553*g),Math.min(.888,.418+.572*blue)];
    for(let y=low;y<high;y++)for(let x=left;x<right;x++){
      const dx=x+.5-U,dy=y+.5-V;
      const s=(dx*ty-dy*tx)/det,t=(dy*sx-dx*sy)/det;
      if(s< -1.e-6||t< -1.e-6||s+t>1.000001)continue;
      // Streaks are fixed to the glass and blur naturally with propagation.
      const sediment=.961-.038*Math.sin(x*1.343+y*.016)*Math.cos(.071*x+.047*y)
        -.028*Math.cos(.517*x+.012*y)-.021*Math.sin(x*.238-y*.056);
      const k=(y*n+x)*4;
      for(let i=0;i<3;i++)texels[k+i]=Math.round(255*dye[i]*sediment);
      texels[k+3]=Math.round(.213*texels[k]+.715*texels[k+1]+.072*texels[k+2]);
    }
  }
  return texels;
}
export function glassCoordinates(p,ray){
  if(Math.abs(ray[0])<1.e-8)return null;
  const t=(GLASS_X-p[0])/ray[0];
  if(t<=0)return null;
  const u=(p[2]+t*ray[2])/PANE_WIDTH+.5,v=(p[1]+t*ray[1])/PANE_HEIGHT;
  return u>=0&&u<1&&v>=0&&v<1?[u,v]:null;
}
