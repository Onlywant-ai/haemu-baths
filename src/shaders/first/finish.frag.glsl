precision highp float;
in vec2 uv;
out vec4 frag;
uniform sampler2D image,zBuffer,fog,meter;
uniform vec2 resolution;
uniform vec4 sunDisk;
uniform mat4 invVP;
uniform vec3 eye,sun;
uniform float exposure,time,fade,bloom;
uniform bool occlusion;
uniform int stage;

float hash(vec2 p){
  vec3 p3=fract(p.xyx*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float luminance(vec3 a){return dot(a,vec3(.24,.67,.09));}
// Diffraction streaks from an eight-bladed aperture, evaluated in screen space.
vec3 sunGlint(vec2 at,float coverage){
  vec2 p=(at-sunDisk.xy)*vec2(resolution.x/resolution.y,1.);
  float radius=length(p);
  if(coverage<.002||radius>.51)return vec3(0.);
  vec2 axis=vec2(.95106,.30902);
  float streak=0.;
  for(int i=0;i<4;i++){
    float width=.00059+.0107*radius+.58/resolution.y;
    streak+=exp(-abs(dot(axis,p))/width);
    axis=mat2(.7071,.7071,-.7071,.7071)*axis;
  }
  float scatter=.170*exp(-radius*8.1)+.33*exp(-radius*48.);
  float diffraction=streak*(1.34*exp(-radius*13.)+.094*exp(-radius*6.));
  return vec3(1.,.727,.389)*coverage*(diffraction+scatter)*(1.-smoothstep(.32,.51,radius));
}
vec3 world(vec2 co){
  vec4 p=invVP*vec4(co*2.-1.,textureLod(zBuffer,co,0.).r*2.-1.,1.);
  return p.xyz/p.w;
}
float ssao(vec2 co,vec3 p,float dist){
  vec3 A=dFdx(p),B=dFdy(p);
  vec3 N=normalize(cross(A,B));
  if(!occlusion||dist>26.)return 1.;
  float angle=hash(gl_FragCoord.xy)*6.283;
  vec2 r=vec2(cos(angle),sin(angle));
  vec2 footprint=vec2(resolution.y/resolution.x,1.)*min(.113,.36/max(dist,.2));
  float occ=0.;
  for (int i=0;i<15;i++) {
    r=mat2(-.7374,.6755,-.6755,-.7374)*r;
    float f=(float(i)+.9)/15.;
    vec2 q=co+r*footprint*f*f;
    vec3 delta=world(q)-p;
    float d=length(delta);
    float cosine=max(0.,(dot(N,delta)-.007)/max(d,.001)-.11);
    occ+=cosine*(1.-smoothstep(.07,.55,d));
  }
  return max(.32,1.-occ*.139);
}
float beams(vec2 coord,float distanceToScene) {
  vec2 size=vec2(textureSize(fog,0));
  vec2 pixel=coord*size-.5;
  vec2 base=floor(pixel);
  float total=0.,radiance=0.;
  for(int j=-1;j<=2;j++) for(int i=-1;i<=2;i++) {
    vec2 tap=base+vec2(float(i),float(j));
    vec2 datum=texture(fog,(tap+.5)/size).rg;
    vec2 d=tap-pixel;
    float error=abs(distanceToScene-datum.g)/(.125+.047*distanceToScene);
    float w=exp(-.57*dot(d,d))/(1.+error*error);
    radiance+=datum.x*w;
    total+=w;
  }
  return radiance/max(total,.000001);
}
// White shoulder with a little cross-channel desaturation for a photographic roll-off.
vec3 film(vec3 c){
  c=max(vec3(0.),c);
  c=mix(c,vec3(luminance(c)),.17*smoothstep(1.3,5.,luminance(c)));
  c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
  c=clamp(c,0.,1.);
  c=pow(c,vec3(.465));
  return c;
}
void main(){
  vec2 ndc=uv*2.-1.;
  vec2 coord=uv;
  float r2=dot(ndc,ndc);
  vec3 p=world(coord);
  vec3 ray=p-eye;
  float dist=length(ray);
  vec3 c=textureLod(image,coord,0.).rgb;
  if(stage!=0){frag=vec4(c,1.);return;}
  float ao=ssao(coord,p,dist);
  c*=mix(ao,1.,.49*smoothstep(.18,.95,luminance(c)));
  float way=min(38.,dist);
  float air=1.-exp(-way*.0152);
  float skyFacing=max(0.,dot(sun,normalize(ray)));
  c=mix(c,vec3(.079,.104,.146)*(.8+skyFacing*.69),air);
  float scattering=beams(coord,dist);
  c+=scattering*vec3(.848,.591,.321);
  vec3 halo=vec3(0.);
  for(int level=2;level<=7;level++){
    vec3 a=textureLod(image,coord,float(level)).rgb;
    halo+=max(vec3(0.),a-.53)*(.017+.006*float(level));
  }
  c+=halo*bloom*vec3(1.,.93,.87);
  vec3 measurement=texture(meter,vec2(.5)).rgb;
  c+=sunGlint(coord,measurement.b);
  c*=exposure*measurement.r*max(.49,1.0-.205*r2-.085*r2*r2);
  c=film(c);
  c=mix(vec3(luminance(c)),c,.982);
  c=c*(.905+.117*smoothstep(.12,.8,luminance(c)));
  c+=vec3(.003,.008,.022)*pow(max(0.,1.-luminance(c)),3.);
  frag=vec4(clamp(c*fade,0.,1.),1.);
}
