precision highp float;
in vec3 position;
uniform mat4 projectionMatrix,viewMatrix;
void main(){gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}
