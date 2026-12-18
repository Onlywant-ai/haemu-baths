// One-pixel exposure meter. Sample the HDR pyramid in stops before tone mapping.
precision highp float;
in vec2 uv;
out vec4 frag;
uniform sampler2D image,priorMeter,zBuffer;
uniform vec2 sunDisk;
uniform vec3 eye,sun,solarRight,solarUp;
uniform mat4 rasterVP;
uniform highp sampler2DArray scans;
/* DAYLIGHT */
uniform bool cut,useGI,optics;
uniform int stage;
uniform float seconds,divider;
uniform vec2 resolution;
// One visibility estimate per frame. Foreground masonry, trees and window bars
// eclipse the solar disk, even though the sky itself is drawn without depth.
float solarVisibility(){
  if(!optics||any(greaterThan(abs(sunDisk-.5),vec2(.52))))return 0.;
  // Project a disk in the tangent plane, including this frame's subpixel shift.
  // Weight each ray through its own fragment of glass and the solar limb.
  vec2 ray=vec2(-.431,.902);
  float coverage=0.,total=0.;
  const int n=64;
  for(int i=0;i<n;i++){
    float r2=(float(i)+.5)/float(n);
    vec3 dir=sun+(solarRight*ray.x+solarUp*ray.y)*(solarScale.w*sqrt(r2));
    vec4 clip=rasterVP*vec4(dir,0.);
    vec2 p=.5+.5*clip.xy/clip.w;
    float w=.4+.6*sqrt(1.-r2);
    total+=w;
    if(all(lessThan(abs(p-.5),vec2(.5)))&&textureLod(zBuffer,p,0.).r>=.999998)
      coverage+=w*paneRay(eye,dir,0.).a;
    ray=mat2(-.7373689,.6754903,-.6754903,-.7373689)*ray;
  }
  return coverage/total;
}
void main(){
  float lod=max(1.,log2(min(resolution.x,resolution.y)/7.));
  float logSum=0.,weight=0.;
  for(int j=0;j<7;j++)for(int i=0;i<11;i++) {
    vec2 p=(vec2(i,j)+.5)/vec2(11.,7.);
    vec2 delta=p-.5;
    float w=1.-dot(delta,delta)*1.34;
    float y=dot(textureLod(image,p,lod).rgb,vec3(.21,.72,.07));
    logSum+=log2(clamp(y,.009,1.6))*w;
    weight+=w;
  }
  float mean=exp2(logSum/weight);
  float next=clamp(pow(.155/mean,.44),.81,2.12);
  vec3 history=texture(priorMeter,vec2(.5)).rgb;
  float prev=history.r;
  if(stage!=0){frag=vec4(prev>0.?prev:1.,0.,0.,1.);return;}
  float alpha=1.-exp(-seconds*(next>prev?3.45:1.85));
  // Lock metering for the GI comparison. Direct sun should stay the same.
  float gain=cut?next:mix(prev,next,useGI && divider<0.?alpha:0.);
  float visible=solarVisibility();
  float disk=!optics||cut||seconds<.0001?visible:mix(history.b,visible,1.-exp(-seconds*68.));
  frag=vec4(gain,mean,disk,1.);
}
