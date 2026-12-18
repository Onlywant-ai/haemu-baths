precision highp float;
in float visibility;
out vec4 frag;
void main(){
  vec2 pt=gl_PointCoord*2.-1.;
  float k=max(0.,1.-dot(pt,pt));
  frag=vec4(vec3(1.,.81,.46),k*k*visibility);
}
