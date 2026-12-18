// The last scan layer holds the west glazing. Its alpha is the transmitted
// luminance. Distance to the pane controls the low-pass footprint of the sun.
uniform vec4 pane,solarScale;
vec4 paneRay(vec3 p,vec3 ray,float spread){
  if(p.x<=pane.x||ray.x>=-.0001)return vec4(1.);
  float path=(pane.x-p.x)/ray.x;
  vec2 uv=(p.zy+ray.zy*path)*pane.yz+vec2(.5,0.);
  if(any(greaterThanEqual(abs(uv-.5),vec2(.5))))return vec4(1.);
  float lod=log2(1.+path*spread*66.);
  return textureLod(scans,vec3(uv,pane.w),lod);
}
vec4 panePass(vec3 p){return paneRay(p,sun,solarScale.w);}
