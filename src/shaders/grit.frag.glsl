precision highp float;
precision highp sampler2DArray;
in vec3 vPlace,vLocal;
flat in vec3 vTint;
flat in vec4 datum;
in float vHeight;
uniform vec3 eye,sun,sunlight,skylight,torchPos,torchDir,torchBounce,bounceTint;
uniform mat4 lightVP,torchVP;
uniform sampler2D shadowMap,torchMap;
uniform sampler2DArray floorMap,irradiance;
uniform float clipPlane,wetness,levelY,passWidth,divider;
uniform vec2 atlasSize;
uniform int stage;
uniform bool useGI,torchOn;
out vec4 frag;
uniform sampler2DArray scans;
/* DAYLIGHT */
/* SOLAR SHADOW */
void main(){
  // Work in the shard's local frame to retain precision on millimetre chips.
  vec3 dp=cross(dFdx(vLocal),dFdy(vLocal));
  if(vPlace.y<=clipPlane+.000073)discard;
  vec3 V=normalize(eye-vPlace);
  vec3 N=dot(dp,dp)>1.e-23?normalize(dp):vec3(0.,1.,0.);
  if(dot(N,V)<0.)N=-N;
  vec3 geometric=N;
  vec3 col=vTint;
  bool ceramic=datum.w>1.5;
  float lip=smoothstep(.416,.852,vHeight);
  vec3 q=vec3(vPlace.xz*2.46+vec2(datum.z,0.),1.);
  if(datum.w>.5){
    vec3 rubble=texture(floorMap,q).rgb;
    if(ceramic){
      float film=texture(floorMap,vec3(vPlace.xz*2.871+datum.z,0.)).r;
      col=mix(vec3(.459,.369,.292),mix(col,vec3(.377,.278,.193),.369*(1.-film)),lip);
      col*=.679+.833*film;
    }
    col*=mix(.344+rubble*1.091,.564+.732*rubble,ceramic?lip:0.);
    vec2 slope=texture(floorMap,vec3(q.xy,4.)).rg*2.-1.;
    N=normalize(N+vec3(slope.x,0.,slope.y)*(ceramic?.158:.56));
  }
  float mm=vPlace.y>2.?-43.:(levelY-(vPlace.y+(vPlace.y<-.88?1.62:0.)))*1000.;
  float wet=smoothstep(-4.6,.931,mm)*smoothstep(0.,.098,wetness);
  col*=mix(.734,1.,vHeight)*(1.-.256*wet);
  vec4 light=texture(irradiance,vec3(datum.xy/atlasSize,0.));
  vec4 field=texture(irradiance,vec3(datum.xy/atlasSize,1.));
  light*=light;
  vec3 sky=light.a*skylight;
  float at=gl_FragCoord.x/max(1.,passWidth);
  if(clipPlane> -10.)at=1.-at;
  bool bounced=divider<0.?useGI:at>=divider;
  vec3 gradient=(field.xyz*255.-128.)/64.;
  float gain=clamp(1.+.55*dot(N.xz,gradient.xz),.47,1.46);
  vec3 gi=(bounced?4.*light.rgb*gain:sky)+vec3(.009,.014,.023)*(1.-.75*field.a*field.a);
  gi*=vec3(1.163,1.344,1.518);
  float vis=visibility(vPlace,geometric,true);
  vec3 pass=vis>0.?panePass(vPlace).rgb:vec3(1.);
  vec3 directSun=sunlight*pass;
  float nl=max(0.,dot(sun,N));
  if(stage!=0){
    vec3 outColor=col;
    if(stage==2)outColor=.5+.5*N;
    if(stage==3)outColor=pass*(nl*vis);
    if(stage==4){vec3 fill=max(4.*light.rgb-sky,vec3(0.));outColor=sqrt(fill/(.24+fill));}
    if(stage==5)outColor=vec3(.23,.59,0.)*wet;
    if(stage==6)outColor=pass*vis*step(.0,dot(geometric,sun));
    frag=vec4(outColor,1.);
    return;
  }
  vec3 shine=vec3(0.);
  if(ceramic||wet>.25){
    float power=mix(23.,136.,wet);
    float gloss=pow(max(0.,dot(N,normalize(V+sun))),power)*nl;
    shine=directSun*(.097+.125*wet)*gloss*vis;
  }
  if(torchOn){
    vec3 r=torchPos-vPlace;
    float a=dot(torchDir,-normalize(r));
    vec4 pt=torchVP*vec4(vPlace+N*.006,1.);
    vec3 h=pt.xyz/pt.w*.5+.5;
    float beam=smoothstep(.811,.99,a)*(.17+.83*smoothstep(.91,.987,a));
    float dim=step(h.z-.00012,textureLod(torchMap,h.xy,0.).r);
    gi+=vec3(1.,.92,.733)*26.*beam*dim*max(0.,dot(normalize(r),N))/(1.+dot(r,r));
  }
  vec3 lit=pow(clamp(col,vec3(.002),vec3(1.)),vec3(2.2));
  lit=lit*(gi*(.735+.265*N.y)+directSun*vis*nl*.538)+shine;
  float distanceToEye=distance(eye,vPlace);
  if(clipPlane> -10.)lit=mix(lit,vec3(.094,.107,.126),1.-exp(-.015*distanceToEye));
  float tag=wetness>.0&&mm>-.32?-1.-mm:1.;
  frag=vec4(lit,clipPlane> -10.?distanceToEye:tag);
}
