precision highp float;
in vec3 position;
in vec4 timing;
uniform mat4 projectionMatrix,viewMatrix,lightVP;
uniform float time,clipPlane,wetness,levelY;
uniform sampler2D shadowMap;
out float glint;
void main(){
  // A drip's phase reaches zero at the time its matching surface ripple starts.
  float interval=timing.x;
  float toImpact=interval-mod(time+timing.y,interval);
  float elapsed=sqrt(2.*(position.y-timing.z-levelY)/9.81)-toImpact;
  float dt=timing.w*.0074;
  vec3 p=position;
  p.y-=4.905*pow(max(.0,elapsed-dt),2.);
  vec3 st=(lightVP*vec4(p,1.)).xyz*.5+.5;
  float lit=step(st.z,textureLod(shadowMap,st.xy,0.).r);
  float head=1.-timing.w*.78;
  glint=head*(.37+lit*1.2)*step(0.,elapsed)*step(clipPlane,p.y)*min(1.,wetness);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
