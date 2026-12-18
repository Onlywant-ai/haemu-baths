precision highp float;
in float strength;
in vec3 color;
out vec4 frag;
void main(){
  vec2 p=(gl_PointCoord-.5)*2.;
  float d=dot(p,p);
  if(d>=1.)discard;
  float edge=.113+.379*d*d;
  vec2 h=p+vec2(.25,.312);
  float light=exp(-dot(h,h)*11.3);
  frag=vec4(color*(.43+light*1.91),strength*(edge+.787*light)*(1.-smoothstep(.72,1.,d)));
}
