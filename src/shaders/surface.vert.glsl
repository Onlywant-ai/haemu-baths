precision highp float;
in vec3 position;
in vec3 normal;
in vec4 style;
in vec4 chart;
uniform mat4 projectionMatrix,viewMatrix;
out vec3 vP,vN;
flat out vec4 vStyle;
out vec4 vChart;
void main(){
  vP=position;
  vN=normal;
  vStyle=style;
  vChart=chart;
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0);
}
