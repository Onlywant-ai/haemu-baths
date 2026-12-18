precision highp float;
in vec2 uv;
out vec4 frag;
uniform sampler2D resolved,zBuffer,image;
uniform vec3 eye;
uniform mat4 stableInverse,previousVP;
uniform vec2 resolution;
uniform float time,divider,seconds,classicShutter;
uniform bool optics,fresh;
uniform int stage;
float dither(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
vec2 displacement(vec2 st){
  if(fresh||seconds<.001)return vec2(0.);
  float depth=textureLod(zBuffer,st,0.).r;
  vec4 hit=stableInverse*vec4(st*2.-1.,depth*2.-1.,1.);
  float tag=texelFetch(image,clamp(ivec2(st*resolution),ivec2(0),ivec2(resolution)-1),0).a;
  if(tag<0.)hit=vec4(eye-normalize(hit.xyz/hit.w-eye)*tag,1.);
  vec4 previous=previousVP*hit;
  if(previous.w<=0.)return vec2(0.);
  vec2 velocity=previous.xy*.5/previous.w+.5-st;
  float lengthPx=length(velocity*resolution);
  return velocity*min(24./max(.01,lengthPx),min(1.,.0085/seconds));
}
void main(){
  vec2 tc=1./resolution;
  vec2 pos=uv*2.-1.;
  float r2=dot(pos,pos);
  bool camera=optics&&divider<0.;
  vec2 at=camera?.5+pos*(.488+.006*r2):uv;
  // Keep all passes registered when toggling the lighting breakdown.
  if(stage!=0){frag=vec4(texture(resolved,at).rgb,1.);return;}
  vec2 velocity=camera?displacement(at)*classicShutter:vec2(0.);
  // Readout from the upper to the lower scanlines of a moving sensor.
  at+=velocity*(.13*pos.y);
  vec2 separation=camera?.44*tc*pos*r2:vec2(0.);
  vec3 c=texture(resolved,at).rgb;
  c.r=mix(c.r,texture(resolved,at+separation).r,.62);
  c.b=mix(c.b,texture(resolved,at-separation).b,.69);
  vec3 a=texture(resolved,at+vec2(0.,tc.y)).rgb;
  vec3 b=texture(resolved,at-vec2(0.,tc.y)).rgb;
  vec3 d=texture(resolved,at+vec2(tc.x,0.)).rgb;
  vec3 e=texture(resolved,at-vec2(tc.x,0.)).rgb;
  vec3 lo=min(min(a,b),min(d,e));
  vec3 hi=max(max(a,b),max(d,e));
  float weight=.34-.21*smoothstep(.1,.55,length(hi-lo));
  c+=(c-.25*(a+b+d+e))*weight;
  float extent=length(velocity*resolution);
  if(extent>.82){
    // Suppress exposure streaks that would travel across a foreground edge.
    float front=texture(resolved,at).a;
    float total=2.;
    vec3 motion=c*total;
    for(int i=-3;i<=3;i++){
      if(i==0)continue;
      float offset=float(i)/6.;
      vec4 tap=textureLod(resolved,at+velocity*offset,0.);
      float w=(1.-.72*abs(offset))*(1.-smoothstep(.03,.25,abs(front-tap.a)/max(.1,front)));
      motion+=w*tap.rgb;
      total+=w;
    }
    c=mix(c,motion/total,smoothstep(.82,3.2,extent));
  }
  float grain=dither(gl_FragCoord.xy+fract(time*17.17)*601.91)-.5;
  if(camera){
    c+=grain*(.013+.011*(1.-c.g));
    float r=.041*min(resolution.x,resolution.y);
    vec2 corner=max(vec2(0.),r-min(uv,1.-uv)*resolution);
    c*=1.-smoothstep(r-1.1,r+.75,length(corner));
  }
  frag=vec4(clamp(c,0.,1.),1.);
}
