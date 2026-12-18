precision highp float;
precision highp sampler2DArray;
in vec2 uv;
out vec4 frag;
uniform sampler2D zBuffer,shadowMap,noiseTex;
uniform sampler2DArray scans;
uniform mat4 invVP,lightVP;
uniform vec3 eye,sun,sunlight;
uniform float time,jitter;
uniform int steps,stage;
uniform bool shafts;
/* DAYLIGHT */

float phase(float g,float mu){
  float a=max(.001,1.+g*g-2.*g*mu);
  return (1.-g*g)*inversesqrt(a)/a;
}
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
float haze(vec3 p){
  // A warm, dustier layer under the vault, and cooler air near the water.
  float high=smoothstep(.37,8.8,p.y);
  float window=1.-smoothstep(-8.7,3.9,p.x);
  float freeAir=smoothstep(-1.54,.95,p.y);
  vec2 st=vec2(.038*p.x+.023*p.z,.041*p.y-.033*p.z);
  vec4 f=textureLod(noiseTex,st+vec2(.0009,-.0004)*time,0.);
  float wisp=.66+dot(f.rgb,vec3(.41,.198,.066));
  return (.0051+.0108*high+.0172*window*freeAir)*wisp;
}
void main() {
  vec4 p=invVP*vec4(uv*2.-1.,textureLod(zBuffer,uv,0.).r*2.-1.,1.);
  vec3 ray=p.xyz/p.w-eye;
  float len=max(.0001,length(ray));
  vec3 dir=ray/len;
  // Clip the march to the hall. Sampling twenty metres of scenery beyond
  // an open window would veil the detail outside and bias sky silhouettes.
  vec3 side=mix(vec3(-8.86,-1.72,-15.74),vec3(18.7,12.76,15.74),step(vec3(0.),dir));
  vec3 reach=(side-eye)/(dir+vec3(.0000001));
  float span=clamp(min(reach.x,min(reach.y,reach.z)),0.,min(41.,len));
  if((stage!=7&&(!shafts||stage!=0))||span<=0.){
    frag=vec4(0.,0.,0.,1.);return;
  }
  float stepSize=span/float(steps);
  float start=fract(hash(gl_FragCoord.xy)+jitter)*stepSize;
  vec3 origin=(lightVP*vec4(eye,1.)).xyz*.5+.5;
  vec3 vel=(lightVP*vec4(dir,0.)).xyz*.5;
  float trans=1.;
  vec3 scattered=vec3(0.);
  // A sample covers a small portion of the apparent solar disc. Its rotation
  // and the offset along the camera ray decorrelate between successive frames.
  float theta=6.2831853*fract(hash(gl_FragCoord.yx+31.8)-jitter);
  vec2 spread=vec2(cos(theta),sin(theta))*solarScale.w*sqrt(fract(jitter+hash(gl_FragCoord.xy+4.19)));
  spread/=solarScale.xy*vec2(textureSize(shadowMap,0));
  for(int i=0;i<96;i++){
    if(i>=steps)break;
    float t=start+stepSize*float(i);
    vec3 h=origin+vel*t;
    vec3 q=eye+dir*t;
    float sigma=haze(q);
    float dt=exp(-sigma*stepSize);
    float toGlass=max(0.,(pane.x-q.x)/sun.x);
    spread=mat2(-.737369,.67549,-.67549,-.737369)*spread;
    float z=textureLod(shadowMap,h.xy+spread*toGlass,0.).r;
    if(h.z-.000008<z) {
      // Integrate single scattering with transmittance on both segments.
      float tau=trans*(1.-dt)*exp(-toGlass*.0091);
      vec3 through=panePass(q).rgb;
      scattered+=tau*through;
    }
    trans*=dt;
  }
  float mu=clamp(dot(dir,sun),-1.,1.);
  float angular=.29+.773*phase(.546,mu)+.023*phase(.832,mu);
  // Store the three spectral channels and Beer–Lambert transmittance.
  frag=vec4(scattered*angular*(.86/12.56637)*sunlight,trans);
}
