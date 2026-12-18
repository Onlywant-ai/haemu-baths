precision highp float;
in vec3 position;
in float seed;
out float visibility;
uniform mat4 projectionMatrix,viewMatrix,lightVP;
uniform float time;
uniform vec2 resolution;
uniform sampler2D shadowMap;
uniform highp sampler2DArray scans;
uniform vec3 sun;
/* DAYLIGHT */
void main(){
  float t=time*(.26+.21*seed);
  vec3 p=position+vec3(.174*sin(t+seed*1753.6),.144*cos(t+position.x*2.4),.158*sin(t*.481+seed*468.2));
  vec3 q=(lightVP*vec4(p,1.)).xyz*.5+.5;
  float lit=step(q.z-.00001,textureLod(shadowMap,q.xy,0.).r);
  vec4 clip=projectionMatrix*viewMatrix*vec4(p,1.);
  gl_Position=clip;
  float z=max(.1,clip.w);
  float screenScale=resolution.y/1080.;
  gl_PointSize=clamp(screenScale*(7.2+18.*seed)/z,1.,8.*max(screenScale,.7));
  visibility=lit*panePass(p).a*(.052+.583*pow(seed,3.))*smoothstep(.45,2.27,z)*(1.-smoothstep(8.,18.,z))*(.69+.31*sin(t*3.72+seed*12.3));
}
