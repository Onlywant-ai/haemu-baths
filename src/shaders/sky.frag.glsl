precision highp float;
in vec2 uv;
uniform mat4 invVP;
uniform vec3 eye,sun;
uniform vec4 solarScale;
uniform float clipPlane;
uniform int stage;
uniform sampler2D noiseTex;
out vec4 frag;
void main(){
  if(stage==6||stage==7){frag=vec4(0.,0.,0.,1.);return;}
  vec4 p=invVP*vec4(2.*uv-1.,1.,1.);
  vec3 d=normalize(p.xyz/p.w-eye);
  float a=max(0.,dot(d,sun));
  vec2 f=d.xz/(abs(d.y)+.18);
  vec4 cloud=texture(noiseTex,f*vec2(.103,.152));
  float b=smoothstep(.395,.688,dot(cloud,vec4(.52,.311,.144,.025)));
  vec3 horizon=vec3(2.64,2.71,2.81);
  vec3 sky=mix(horizon,vec3(.315,.85,1.956),smoothstep(-.06,.66,d.y));
  sky=mix(sky,vec3(2.82,2.91,3.1),.63*b);
  // Keep a compact highlight inside a much wider circumsolar aureole.
  // Direction distance stays well conditioned near the centre of the sun.
  float dSun=length(d-sun);
  float radius=solarScale.w;
  float halfPixel=max(.00001,.58*fwidth(dSun));
  float disk=1.-smoothstep(radius-halfPixel,radius+halfPixel,dSun);
  float halo=1.89*pow(a,7.)+5.1*pow(a,119.)+12.*pow(a,1904.);
  sky+=vec3(1.,.765,.478)*(halo+disk*64.);
  frag=vec4(sky,clipPlane> -10.?110.:1.);
}
