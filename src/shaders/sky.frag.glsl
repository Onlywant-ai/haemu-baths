precision highp float;
in vec2 uv;
uniform mat4 invVP;
uniform vec3 eye,sun;
uniform float clipPlane;
uniform sampler2D noiseTex;
out vec4 frag;
void main(){
  vec4 p=invVP*vec4(2.*uv-1.,1.,1.);
  vec3 d=normalize(p.xyz/p.w-eye);
  float a=max(0.,dot(d,sun));
  vec2 f=d.xz/(abs(d.y)+.18);
  vec4 cloud=texture(noiseTex,f*.094);
  float b=smoothstep(.38,.68,dot(cloud,vec4(.57,.28,.125,.025)));
  vec3 horizon=vec3(3.72,3.58,3.21);
  vec3 sky=mix(horizon,vec3(.32,.87,1.53),smoothstep(-.1,.82,d.y));
  sky=mix(sky,vec3(3.6,3.21,2.55),.67*b);
  sky+=vec3(1.0,.762,.438)*(pow(a,5.)*3.8+pow(a,82.)*8.+pow(a,2800.)*40.);
  frag=vec4(sky,clipPlane> -10.?110.:1.);
}
