precision highp float;
in vec4 stone,site,axis,paint,bake;
uniform mat4 projectionMatrix,viewMatrix;
out vec3 vPlace,vLocal;
flat out vec3 vTint;
flat out vec4 datum;
out float vHeight;
void main(){
  vec2 footprint=stone.xy;
  float jitter=fract(dot(footprint,vec2(8.57,2.135))+bake.z*7.65);
  float tile=step(1.5,bake.w);
  vec2 q=footprint*vec2(1.,axis.z)*site.w;
  q*=1.+(jitter-.5)*mix(.52,.256,tile);
  float y=stone.z*axis.w*(1.+(jitter-.5)*(.632-.626*tile))+paint.w*q.x;
  vLocal=vec3(axis.x*q.x-axis.y*q.y,y,axis.y*q.x+axis.x*q.y);
  vPlace=site.xyz+vLocal;
  vTint=paint.rgb;
  datum=bake;
  vHeight=stone.w;
  gl_Position=projectionMatrix*viewMatrix*vec4(vPlace,1.);
}
