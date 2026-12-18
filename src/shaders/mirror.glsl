// Two horizontal reflectors. Their HDR buffers also hold the distance from
// the mirrored eye to the opaque hit in alpha. The glass is blended over RGB.
uniform sampler2D basinMirror,deckMirror;
uniform mat4 basinVP,deckVP;
uniform float levelY;
uniform bool fineWater;

vec4 mirrorFetch(bool pool,vec2 at,float lod){
  return pool?textureLod(basinMirror,at,lod):textureLod(deckMirror,at,lod);
}
vec2 mirrorProject(mat4 project,vec3 p){
  vec4 h=project*vec4(p,1.);
  return h.xy/max(.0001,h.w)*.5+.5;
}
vec3 mirrorColor(vec3 p,vec3 V,vec3 N,float rough,bool pool,out float opticalPath){
  mat4 project=pool?basinVP:deckVP;
  vec2 at=mirrorProject(project,p);
  vec3 R=reflect(-V,N);
  float gap=distance(p,eye);
  float initial=max(.015,mirrorFetch(pool,at,0.).a-gap);
  // A small ripple barely offsets an object touching the water. The same
  // perturbation moves the reflected roof across a much longer path.
  vec2 rayUV=mirrorProject(project,p+R*initial);
  float travel=initial;
  if(fineWater){
    float second=max(.015,mirrorFetch(pool,rayUV,0.).a-gap);
    float tolerance=.06+.19*min(initial,second);
    float confidence=1.-smoothstep(tolerance,tolerance*3.68,abs(second-initial));
    travel=mix(min(initial,second),second,confidence);
    rayUV=mirrorProject(project,p+R*travel);
  }
  // The extra border in the reflection camera covers oblique glints. Pull
  // samples outside it back towards the unperturbed ray, avoiding clamp streaks.
  vec2 ext=abs(rayUV-.5);
  rayUV=mix(rayUV,at,smoothstep(.461,.502,max(ext.x,ext.y)));
  float size=float(pool?textureSize(basinMirror,0).y:textureSize(deckMirror,0).y);
  opticalPath=gap+travel;
  float blur=size*.436*rough*rough*travel/max(.035,travel+gap);
  float lod=clamp(log2(max(1.,blur)),0.,7.61);
  vec3 c=mirrorFetch(pool,rayUV,lod).rgb;
  if(fineWater && lod>.852){
    // Slightly wider lobe across the viewing direction at grazing incidence.
    vec2 along=normalize(vec2(R.z,-R.x)+vec2(1e-5));
    vec2 shift=mirrorProject(project,p+travel*(R+vec3(along.x,0.,along.y)*(.137*rough*rough)))-rayUV;
    shift=clamp(shift,vec2(-.029),vec2(.029));
    c=.5*c+.25*(mirrorFetch(pool,rayUV+shift,lod-.39).rgb+mirrorFetch(pool,rayUV-shift,lod-.39).rgb);
  }
  return c;
}
float fresnelWater(float cosI){
  float c=clamp(cosI,.001,1.);
  float t=sqrt(1.-.56277*(1.-c*c));
  float s=(c-1.333*t)/(c+1.333*t);
  float p=(1.333*c-t)/(1.333*c+t);
  return .5*(s*s+p*p);
}
