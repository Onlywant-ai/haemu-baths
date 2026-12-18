precision highp float;
in vec2 uv;
out vec4 frag;
uniform sampler2D zBuffer,shadowMap,noiseTex;
uniform mat4 invVP,lightVP;
uniform vec3 eye,sun;
uniform float time,jitter;
uniform int steps;
uniform bool shafts;

float sampleJitter(vec2 pixel){return fract(52.982*fract(dot(pixel,vec2(.06711056,.00583715))));}
void main() {
  vec4 p=invVP*vec4(uv*2.-1.,texture(zBuffer,uv).r*2.-1.,1.);
  vec3 ray=p.xyz/p.w-eye;
  float len=length(ray);
  float span=min(len,41.);
  vec3 dir=ray/len;
  float increment=span/float(steps);
  float start=increment*fract(sampleJitter(gl_FragCoord.xy)+jitter);
  vec3 begin=(lightVP*vec4(eye,1.)).xyz*.5+.5;
  vec3 vel=(lightVP*vec4(dir,0.)).xyz*.5;
  float sum=0.;
  if(shafts){
    for(int i=0;i<80;i++){
      if(i>=steps) break;
      float t=start+increment*float(i);
      vec3 h=begin+vel*t;
      vec3 q=eye+dir*t;
      if(q.x< -8.85 || abs(q.z)>15.9 || q.y>12.7 || q.x>18.5)break;
      float lit=step(h.z-.000015,textureLod(shadowMap,h.xy,0.).r);
      float vertical=1.+.55*smoothstep(1.2,8.,q.y);
      float nearWindow=1.-.38*smoothstep(-7.,6.,q.x);
      sum+=lit*exp(-.033*t)*increment*vertical*nearWindow;
    }
  }
  float forward=max(0.,dot(dir,sun));
  sum*=.018+.045*pow(forward,3.)+.07*pow(forward,14.);
  frag=vec4(sum,len,0.,1.);
}
