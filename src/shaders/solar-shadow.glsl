// Distances here are metres on a plane perpendicular to the light.
// solarScale = (texel width, texel height, depth interval, sun radius).
uniform vec3 solarRight,solarUp;
uniform int shadowQuality;
uniform float jitter;
const mat2 spiral=mat2(-.73736888,.67549029,-.67549029,-.73736888);
struct Receiver {
  vec2 pixel;
  vec2 slope;
  float depth;
  float epsilon;
};
float separation(Receiver r,vec2 offset){
  // Correct each tap for the plane of the receiver at the *actual* sampled
  // texel centre. A common bias across a wide kernel detaches thin shadows.
  vec2 pos=floor(r.pixel+offset/solarScale.xy);
  float z=texelFetch(shadowMap,ivec2(pos),0).x;
  float dz=dot(pos+.5-r.pixel,r.slope);
  return (r.depth-z)*solarScale.z+dz-r.epsilon;
}
float visibility(vec3 p,vec3 normal,bool fast){
  vec3 coord=(lightVP*vec4(p,1.)).xyz*.5+.5;
  if(any(greaterThan(abs(coord-.5),vec3(.496,.493,.50))))return 1.;
  vec3 plane=dot(normal,sun)<0.?-normal:normal;
  float cosN=max(.06,dot(plane,sun));
  vec2 slope=vec2(dot(plane,solarRight),dot(plane,solarUp))/cosN;
  vec2 size=vec2(textureSize(shadowMap,0));
  float pitch=max(solarScale.x,solarScale.y);
  Receiver r=Receiver(coord.xy*size,slope*solarScale.xy,coord.z,
    .00053+(.062+.073*length(slope))*pitch);
  bool lite=fast||shadowQuality==0;
  float spin=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+jitter);
  vec2 ray=vec2(cos(spin*6.2831853),sin(spin*6.2831853));
  // Estimate the blocker distance from the depth map. A nearby handrail
  // must not soften just because a distant tree projects onto the same area.
  float reach=clamp((p.x-pane.x)/max(.25,-sun.x)+3.5,2.5,24.);
  float search=max(pitch*1.75,reach*solarScale.w);
  int first=lite?5:shadowQuality==1?7:10;
  float sum=0.,hits=0.;
  float center=separation(r,vec2(0.));
  if(center>0.){sum=center;hits=1.;}
  for(int i=0;i<10;i++){
    if(i>=first)break;
    ray=spiral*ray;
    float t=(float(i)+.6)/float(first);
    float radius=search*t;
    float d=separation(r,ray*radius);
    if(d>0.){
      float weight=1.-smoothstep(d*solarScale.w+pitch,d*solarScale.w+3.*pitch,radius);
      sum+=d*weight;hits+=weight;
    }
  }
  float avg=sum/max(hits,1.e-5);
  float minR=pitch*(lite?.86:.69);
  float penumbra=clamp(avg*solarScale.w,minR,.127);
  // Separate the nearest, sub-texel contact from broad window shadows.
  // Filter its footprint only when a remote blocker shares the search area.
  if(center>0.&&center*solarScale.w<.66*penumbra){
    penumbra=max(minR,center*solarScale.w);
  }
  int count=lite?8:shadowQuality==1?12:shadowQuality==2?16:24;
  if(penumbra<=minR*1.01)count=lite?5:9;
  float blocked=0.;
  for(int i=0;i<24;i++){
    if(i>=count)break;
    ray=spiral*ray;
    float t=sqrt((float(i)+.37)/float(count));
    float d=separation(r,ray*t*penumbra);
    // Nearby geometry can cast only within its own cone of penumbra.
    float cover=1.-smoothstep(d*solarScale.w+minR,d*solarScale.w+pitch*1.73,t*penumbra);
    blocked+=d>0.?cover:0.;
  }
  return clamp(1.-blocked/float(count),0.,1.);
}
