precision highp float;
in vec2 uv;
out vec4 frag;
uniform sampler2D resolved,zBuffer,image;
uniform vec3 eye,distortion;
uniform mat4 stableInverse,previousVP,turnVP;
uniform vec2 resolution;
uniform vec4 sensorTime; // readout and integration as frame fractions, then two travel limits
uniform float time,divider;
uniform bool optics;
uniform int stage,shadowQuality;

float noise(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
vec2 travel(vec2 delta,float fraction,float limit){
  float pixels=length(delta*resolution);
  return delta*min(fraction,limit*min(resolution.x,resolution.y)/max(.001,pixels));
}
// The first scanline sees an earlier orientation than the last. Use a single
// rotational homography for all depths so there is no tear at a silhouette.
vec2 scan(vec2 st,float row){
  vec4 previous=turnVP*vec4(st*2.-1.,0.,1.);
  if(previous.w<=.001)return st;
  vec2 delta=previous.xy*.5/previous.w+.5-st;
  return st-.5*row*travel(delta,sensorTime.x,sensorTime.z);
}
vec2 shutterTravel(vec2 st){
  float depth=textureLod(zBuffer,st,0.).r;
  vec4 hit=stableInverse*vec4(st*2.-1.,depth*2.-1.,1.);
  float tag=texelFetch(image,clamp(ivec2(st*resolution),ivec2(0),ivec2(resolution)-1),0).a;
  // A reflection moves at its virtual depth. Using the pool floor here
  // makes the reflected windows streak across an otherwise sharp puddle.
  if(tag<0.)hit=vec4(eye-normalize(hit.xyz/hit.w-eye)*tag,1.);
  vec4 previous=previousVP*hit;
  if(previous.w<=.001)return vec2(0.);
  return travel(previous.xy*.5/previous.w+.5-st,sensorTime.y,sensorTime.w);
}
vec3 integrate(vec2 at,vec3 centre,float front,vec2 v,float span,float random){
  if(span<.68)return centre;
  // Symmetric, slightly stratified pairs break up the comb pattern on sunlit
  // bars. More taps are only paid for during a fast turn.
  int count=shadowQuality==0?2:span<5.?3:span<14.?5:8;
  vec3 colour=centre;
  float total=1.;
  for(int i=1;i<=8;i++){
    if(i>count)break;
    float u=(float(i)+.71*(random-.5))/(float(count)+.5);
    vec2 shift=.5*u*v;
    vec4 a=textureLod(resolved,at+shift,0.),b=textureLod(resolved,at-shift,0.);
    vec2 error=abs(vec2(a.a,b.a)-front)/max(.14,front);
    vec2 weight=(1.-.34*u*u)*(1.-smoothstep(vec2(.028),vec2(.18),error));
    colour+=a.rgb*weight.x+b.rgb*weight.y;
    total+=weight.x+weight.y;
  }
  return mix(centre,colour/total,smoothstep(.68,2.65,span));
}
// The image circle falls off into a rounded, slightly bowed rectangular gate.
// Softness is set in fractions of the short axis so portrait behaves the same.
float gate(vec2 pos){
  vec2 p=abs(pos);
  float shortSide=min(resolution.x,resolution.y);
  vec2 rim=vec2(.0029,.0023)+vec2(.0073,.0043)*p.yx*p.yx;
  vec2 radius=.041*min(resolution,vec2(shortSide*1.52));
  vec2 corner=max(vec2(0.),radius-(.5*(1.-p)-rim)*resolution);
  // Include the straight portion of the gate outside the elliptical corners.
  float dist=(1.-length(corner/radius))*min(radius.x,radius.y);
  float soft=max(1.35,shortSide*.0058);
  return smoothstep(-.88*soft,1.31*soft,dist)*mix(.83,1.,smoothstep(0.,soft*3.,dist));
}

void main(){
  vec2 px=1./resolution;
  vec2 pos=uv*2.-1.,radial=pos*resolution;
  float r2=dot(radial,radial)/dot(resolution,resolution);
  bool lens=optics&&divider<0.;
  float k=distortion.x*(1.+r2*(distortion.y+r2*distortion.z));
  vec2 at=lens?.5+.5*pos*k:uv;
  if(stage!=0){frag=vec4(texture(resolved,at).rgb,1.);return;}
  if(sensorTime.x>0.)at=scan(at,pos.y);
  vec2 v=sensorTime.y>0.?shutterTravel(at):vec2(0.);
  float span=length(v*resolution);
  vec4 centre=texture(resolved,at);
  vec3 c=centre.rgb;
  if(lens){
    // An axial sharp centre, then channel separation in the outer field.
    vec2 shift=pos*(.00022+.00111*r2)*(.31+.69*r2);
    c.r=mix(c.r,texture(resolved,at+shift).r,.68);
    c.b=mix(c.b,texture(resolved,at-shift).b,.73);
  }
  if(span<3.5&&shadowQuality>0){
    vec3 a=textureLod(resolved,at+vec2(0.,px.y),0.).rgb;
    vec3 b=textureLod(resolved,at-vec2(0.,px.y),0.).rgb;
    vec3 d=textureLod(resolved,at+vec2(px.x,0.),0.).rgb;
    vec3 e=textureLod(resolved,at-vec2(px.x,0.),0.).rgb;
    vec3 lo=min(min(a,b),min(d,e)),hi=max(max(a,b),max(d,e));
    float sharp=(.365-.25*smoothstep(.10,.57,length(hi-lo)))*(1.-smoothstep(.7,3.5,span));
    c+=(c-.25*(a+b+d+e))*sharp;
  }
  float n=noise(gl_FragCoord.xy+mod(floor(time*60.),251.)*vec2(13.49,37.1));
  c=integrate(at,c,centre.a,v,span,n);
  if(lens){
    float grain=n+noise(gl_FragCoord.yx+fract(time*13.73)*347.)-1.;
    c+=grain*mix(.019,.006,smoothstep(.12,.83,c.g));
    c*=gate(pos);
  }
  frag=vec4(clamp(c,0.,1.),1.);
}
