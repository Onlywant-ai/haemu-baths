// Reproject the last tone-mapped image. Store linear eye depth in A for disocclusion.
precision highp float;
in vec2 uv;
out vec4 frag;
uniform sampler2D grade,history,zBuffer,image;
uniform vec3 eye;
uniform int stage;
uniform float steadyFrames;
uniform mat4 previousVP,stableInverse;
uniform vec2 resolution;
uniform bool fresh;
vec3 ycc(vec3 c){
  return vec3(.25*c.r+.5*c.g+.25*c.b,.5*c.r-.5*c.b,.5*c.g-.25*(c.r+c.b));
}
vec3 rgb(vec3 c){
  return vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z);
}
void main(){
  float z=texture(zBuffer,uv).r;
  vec4 point=stableInverse*vec4(uv*2.-1.,z*2.-1.,1.);
  float viewDepth=1./point.w;
  float tag=stage==0?texelFetch(image,ivec2(gl_FragCoord.xy),0).a:0.;
  if(tag<0.){
    vec3 ray=point.xyz*viewDepth-eye;
    float k=-tag/max(.0001,length(ray));
    viewDepth*=k;
    point=vec4(eye+ray*k,1.)/viewDepth;
  }
  vec3 current=texture(grade,uv).rgb;
  vec4 prev=previousVP*point;
  vec2 st=prev.xy/prev.w*.5+.5;
  if(fresh || prev.w<0. || any(greaterThan(abs(st-.5),vec2(.5)))) {
    frag=vec4(current,viewDepth);
    return;
  }
  vec2 texel=1./resolution;
  float speed=length((st-uv)*resolution);
  vec3 bottom=vec3(1e4),top=vec3(-1e4),mean=vec3(0.),moment=vec3(0.);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec3 c=ycc(textureLod(grade,uv+vec2(i,j)*texel,0.).rgb);
    bottom=min(bottom,c);
    top=max(top,c);
    mean+=c;moment+=c*c;
  }
  mean/=9.;
  vec3 sigma=sqrt(max(vec3(0.),moment/9.-mean*mean));
  vec4 old=textureLod(history,st,0.);
  float mismatch=abs(old.a-prev.w/point.w)/max(.16,viewDepth);
  float inMotion=smoothstep(.35,4.8,speed);
  // Short branches of a penumbra can disappear from all nine current samples.
  // Give the static opaque surface a little room to retain those observations.
  float steady=step(1.,steadyFrames)*(1.-inMotion)*step(abs(tag),.00001);
  float tolerance=mix(2.,1.19,inMotion)+.42*steady;
  float margin=.005+.02*steady;
  vec3 lo=max(bottom,mean-tolerance*sigma)-margin;
  vec3 hi=min(top,mean+tolerance*sigma)+margin;
  vec3 hist=clamp(ycc(old.rgb),lo,hi);
  float gate=mix(.898,.775,inMotion);
  gate=mix(gate,steadyFrames/(steadyFrames+1.),steady);
  gate*=1.-.85*smoothstep(.16,.86,tag);
  if(tag<0.)gate*=1.-.224*inMotion;
  gate*=1.-.94*inMotion*smoothstep(.018,.13,mismatch);
  gate*=1.-.54*inMotion*smoothstep(.12,.53,abs(hist.x-ycc(current).x));
  frag=vec4(mix(current,clamp(rgb(hist),0.,1.),gate),viewDepth);
}
