precision highp float;
precision highp sampler2DArray;
in vec3 vP,vN;
in vec4 vChart;
flat in vec4 vStyle;
out vec4 frag;
uniform sampler2DArray scans,irradiance;
uniform sampler2D noiseTex,shadowMap,artMap,torchMap;
uniform mat4 torchVP;
uniform vec3 bounceTint;
uniform mat4 lightVP;
uniform vec3 eye,sun,torchPos,torchDir,torchBounce;
uniform vec2 atlasSize;
uniform float clipPlane,time,wetness,divider,passWidth;
uniform bool useGI,useMirror,torchOn;
uniform int stage;
uniform bool probesReady;
uniform samplerCube probeSouth,probeNorth,probeTub,probeWash,probeGallery;
uniform vec3 probeSouthPos,probeNorthPos,probeTubPos,probeWashPos,probeGalleryPos;

uniform vec3 sunlight;
uniform vec3 skylight;
const float PI=3.14159265;
float sat(float a){return clamp(a,0.,1.);}
float lum(vec3 v){return dot(v,vec3(.299,.587,.114));}
float hash(vec2 p){
  vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float field(vec2 st){
  return dot(texture(noiseTex,st),vec4(.51,.268,.152,.07));
}
vec3 scan(float layer,vec2 st){return texture(scans,vec3(st,layer)).rgb;}
vec2 bumps(float layer,vec2 st){return scan(layer+6.,st).xy*2.-1.;}
/* MARKS */
/* MASONRY */
/* CERAMIC */
/* MIRROR */
/* PAVING */
// Blend the color and normal maps with identical triangle weights. The explicit
// derivatives avoid seams at boundaries where the random texture offset changes.
vec3 plasterPatch(vec2 uv,vec2 key,vec2 dx,vec2 dy){
  vec2 at=uv+vec2(hash(key+5.08),hash(key-42.9));
  vec3 color=textureGrad(scans,vec3(at,0.),dx,dy).rgb;
  vec2 slope=textureGrad(scans,vec3(at,6.),dx,dy).xy*2.-1.;
  return vec3(lum(color),slope);
}
vec3 plaster(vec2 uv){
  vec2 grid=mat2(1.,0.,-.57735,1.15470)*uv*1.47;
  vec2 base=floor(grid),f=fract(grid);
  float direction=1.;
  if(f.x+f.y>1.){
    direction=-1.;
    base+=1.;
    f=1.-f;
  }
  vec3 w=vec3(1.-f.x-f.y,f);
  w*=w;
  w/=dot(w,vec3(1.));
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  vec3 value=plasterPatch(uv,base,dx,dy)*w.x
    +plasterPatch(uv,base+vec2(direction,0.),dx,dy)*w.y
    +plasterPatch(uv,base+vec2(0.,direction),dx,dy)*w.z;
  value.x=.47+(value.x-.47)*inversesqrt(dot(w,w));
  return value;
}
float relief(vec3 plane,vec3 normal,vec3 gradient) {
  // First-order response of diffuse illumination to relief and tile tilt.
  // The precomputed tangent vector is independent of resolution and camera.
  vec3 slope=(gradient*255.-128.)/64.;
  vec3 tilt=normal-plane;
  float response=dot(tilt,slope);
  return clamp(1.+.82*response,.45,1.56);
}
/* DAYLIGHT */
/* SOLAR SHADOW */
vec3 brdf(vec3 N,vec3 V,vec3 L,vec3 albedo,float rough,float metal,vec3 f0) {
  vec3 H=normalize(V+L);
  float nv=max(.001,dot(N,V)),nl=sat(dot(N,L)),nh=sat(dot(N,H)),hv=sat(dot(H,V));
  float a=rough*rough,a2=a*a;
  float d=nh*nh*(a2-1.)+1.;
  float D=a2/max(.000001,d*d);
  float k=(1.+rough)*(1.+rough)*.125;
  float G=.25/max(.001,(nl*(1.-k)+k)*(nv*(1.-k)+k));
  vec3 F=f0+(1.-f0)*pow(1.-hv,5.);
  float loss=rough*rough*(.32+.36*(1.-nv));
  vec3 spec=F*min(240.,D*G)*(1.+f0*(loss/(1.-loss)));
  return ((1.-F)*(1.-metal)*albedo+spec)*nl;
}
float localVisibility(vec3 P,vec3 N) {
  vec4 h=torchVP*vec4(P+N*.013,1.);
  vec3 q=h.xyz/h.w*.5+.5;
  if(h.w<.03 || any(greaterThan(abs(q-.5),vec3(.5))))return 0.;
  float sum=0.;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    float d=textureLod(torchMap,q.xy+vec2(i,j)*.0011,0.).r;
    sum+=step(q.z-.00009,d);
  }
  return sum/9.;
}
vec3 skyReflection(vec3 p,vec3 dir) {
  // Highlights on curved metal come from the angular extent of the western arcade.
  float t=(-8.47-p.x)/min(-.001,dir.x);
  vec3 h=p+dir*t;
  float x=abs(mod(h.z+2.2,4.4)-2.2);
  float a=length(vec2(x,max(0.,h.y-5.57)));
  float window=(1.-smoothstep(1.52,1.79,a))*smoothstep(.97,1.33,h.y);
  window*=1.-smoothstep(15.1,15.45,abs(h.z));
  window*=smoothstep(.01,.15,-dir.x)*step(p.x,11.4);
  return vec3(1.35,1.13,.85)*window+vec3(.065,.074,.078)*sat(dir.y);
}
vec3 roomHit(vec3 p,vec3 dir,vec3 lo,vec3 hi){
  vec3 inside=clamp(p,lo+.015,hi-.015);
  vec3 wall=mix(lo,hi,step(vec3(0.),dir));
  vec3 extent=(wall-inside)/(dir+vec3(.000001));
  return inside+dir*max(0.,min(extent.x,min(extent.y,extent.z)));
}
vec3 glossyRoom(vec3 p,vec3 dir,float rough) {
  float lod=clamp(rough*7.8-.32,0.,7.8);
  vec3 c=vec3(0.);
  if(p.x>11.57){
    vec3 h=roomHit(p,dir,vec3(11.71,0.,-15.39),vec3(18.26,4.76,-2.26));
    c=textureLod(probeWash,h-probeWashPos,lod).rgb;
  }else if(p.x>6.92&&p.y>3.68){
    vec3 h=roomHit(p,dir,vec3(-8.5,3.75,-15.4),vec3(11.4,10.,15.4));
    c=textureLod(probeGallery,h-probeGalleryPos,lod).rgb;
  }else{
    vec3 h=roomHit(p,dir,vec3(-8.51,0.,-15.4),vec3(11.4,10.,15.4));
    vec3 a=textureLod(probeSouth,h-probeSouthPos,lod).rgb;
    vec3 b=textureLod(probeNorth,h-probeNorthPos,lod).rgb;
    c=mix(b,a,smoothstep(-4.83,4.83,p.z));
    if(p.y<.15) {
      vec3 q=roomHit(p,dir,vec3(-5.25,-1.62,-11.),vec3(5.25,0.,11.));
      float mixin=(1.-smoothstep(-.37,.12,p.y))*(1.-smoothstep(-.22,.01,q.y));
      c=mix(c,textureLod(probeTub,q-probeTubPos,lod).rgb,mixin);
    }
  }
  return c;
}
void main(){
  if(vP.y<=clipPlane+.000073) discard;
  int id=int(vStyle.w+.1);
  if(stage==7){frag=vec4(0.,0.,0.,1.);return;}
  if(stage!=0 && (id==11||id>=15&&id<=17))discard;
  vec3 V=normalize(eye-vP);
  // Use the authored receiver normal. Reconstructing it from world-position
  // derivatives is unstable when a bevel spans a fraction of a pixel.
  vec3 N0=normalize(vN);
  if(dot(N0,V)<0.) N0=-N0;
  vec3 an=abs(N0);
  bool horizontal=an.y>max(an.x,an.z);
  vec3 T=horizontal||an.z>an.x?vec3(1,0,0):vec3(0,0,1);
  vec3 B=horizontal?vec3(0,0,-1):vec3(0,1,0);
  bool paved=id==2||id==3||id==18||(id>=23&&id<=25);
  if(paved){T=vec3(1.,0.,0.);B=vec3(0.,0.,-1.);}
  bool glazed=id==20||id==21||id==22||(id==4&&!horizontal);
  if(id==21||id==22){
    T=id==21?vec3(0.,0.,1.):vec3(1.,0.,0.);
    B=vec3(0.,1.,0.);
  }
  vec2 faceST=vec2(dot(T,vP),dot(B,vP));
  // Keep grout aligned. Parallel walls get different patterns of wear.
  float planeOffset=horizontal?0.:(an.z>an.x?vP.z:vP.x);
  if(id==21||id==22)planeOffset=id==21?vP.x:vP.z;
  vec2 st=faceST+vec2(.677,.239)*planeOffset;
  vec2 uv=vChart.xy;
  vec3 base=vStyle.rgb;
  float dist=distance(eye,vP);
  if(id==11) {
    float wash=lum(scan(0.,st*.42));
    float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
    float ridge=1.-smoothstep(.0,.086,edge);
    float speck=1.-smoothstep(.134,.553,wash);
    float streak=field(st*vec2(.937,.102));
    float fresnel=pow(1.-abs(dot(N0,V)),4.);
    float sunFace=max(0.,dot(-V,sun));
    float scatter=.41*pow(sunFace,6.)+1.6*pow(sunFace,55.);
    bool stained=base.b>base.r||base.g<.8*base.r;
    float opacity=.031+.239*speck+(.119+.24*speck)*ridge+.089*streak+.19*fresnel;
    vec3 col=base*(vec3(1.12,1.27,1.49)+vec3(1.34,1.1,.75)*scatter);
    if(stained){opacity+=.37;col*=.86;}
    col*=1.-.44*speck-.34*ridge;
    frag=vec4(col,min(.94,opacity));
    return;
  }
  if(id==12 && stage==0){frag=vec4(base*3.,clipPlane> -10.?dist:1.);return;}
  if(id==16||id==17) {
    float seaNoise=id==17?field(vP.xz*vec2(.03,.6)):.5;
    float d=smoothstep(25.,120.,dist);
    frag=vec4(mix(base*(.71+seaNoise*.54),vec3(2.25,2.11,1.84),d*.71),clipPlane> -10.?dist:1.);
    return;
  }
  vec4 grain=texture(noiseTex,st*.147+vec2(vP.y*.032,vP.x*.015));
  float clouds=dot(grain,vec4(.485,.30,.14,.075));
  float moss=lum(scan(0.,st/3.17));
  vec3 chip=scan(1.,st/3.93+.57);
  float dirt=lum(scan(3.,st/4.87));
  float rough=.75,metal=0.,wet=0.,water=0.,ao=1.,microShade=1.,sheen=0.;
  vec2 bump=vec2(0.);
  float mm=-42.;
  bool tile=glazed||paved||id==4;
  bool plasterWall=(id==0||id==1||id==19)&&an.y<.415;
  if(paved){
    paving(base,bump,rough,ao,wet,water,mm,sheen,id,faceST);
  }else if(glazed){
    ceramicSurface(base,bump,rough,ao,sheen,id,faceST,st);
  }else if(plasterWall){
    plasterSurface(base,bump,rough,ao,microShade,sheen,N0,T,B,V,id,st,dist);
  }else if(id==0||id==1||id==19){
    vec3 plasterData=plaster(st/3.17);
    moss=plasterData.x;
    vec2 stretch=vec2(st.x*.29,st.y*.064);
    float runoff=field(stretch+vec2(.025*clouds,0.));
    float edge=exp(-2.1*abs(vP.y));
    float exposed=smoothstep(.53,.68,clouds+.46*(.47-moss)+.24*(runoff-.5)+edge*.11);
    float light=.956+1.03*(moss-.46)+.65*(clouds-.48)+.681*(runoff-.5);
    vec3 peel=chip*vec3(1.2,1.29,1.46);
    base*=clamp(light,.24,1.32);
    base=mix(base,peel*(.42+dirt),exposed*(id==0?.85:.38));
    base*=mix(vec3(1.),vec3(.41,.45,.27),smoothstep(.597,.82,runoff+.14*edge+(.45-moss)*.43));
    if(id==1)base*=.63+1.12*dirt;
    if(id==19){
      vec2 q=faceST*vec2(3.4,8.3);q.x+=mod(floor(q.y),2.)*.5;
      vec2 g=abs(fract(q)-.5);
      base=mix(base*vec3(.95,.62,.48)*(.62+.42*hash(floor(q))),vec3(.53,.44,.33),smoothstep(.42,.49,max(g.x,g.y)));
    }
    bump=plasterData.yz*.64+bumps(1.,st/3.93+.57)*(.27+exposed*.68);
    rough=.86;
  }else if(id==4){
    // The pool coping and stair nosings have smaller, non-slip ribbed mosaics.
    vec2 grid=faceST/.18;
    vec2 t=fract(grid)-.5,d=.5-abs(t);
    vec2 width=clamp(fwidth(grid),vec2(.002),vec2(.45));
    vec2 inside=smoothstep(vec2(.012)-width*.58,vec2(.012)+width*.58,d);
    float grout=1.-inside.x*inside.y;
    vec2 bevel=sign(t)*(1.-smoothstep(vec2(.012),vec2(.046),d))*inside;
    bevel*=1.-smoothstep(vec2(.012),vec2(.174),width);
    float key=hash(floor(grid));
    vec4 stone=texture(floorMap,vec3(st*.563,0.));
    vec4 relief=texture(floorMap,vec3(st*.563,3.));
    float soil=sat((.415-moss)*1.09+.48*(clouds-.31)+(.36-lum(stone.rgb))*.91);
    base*=.884+key*.148;
    base*=mix(vec3(1.),vec3(.298,.288,.196),soil);
    base=mix(base,vec3(.51,.458,.372)*(.388+dirt),grout);
    ao*=1.-grout*.34;
    float tread=dot(st,vec2(0.,467.));
    float rib=cos(tread)*(1.-smoothstep(1.2,3.8,fwidth(tread)))*step(-1.48,vP.y);
    bump=bevel*.227+(relief.xy*2.-1.)*(.54+soil)+vec2(0.,rib*.021);
    rough=.261+key*.166+grout*.33+soil*.367;
  }else if(id==5){
    vec2 q=st/2.15;
    if(!horizontal)q=q.yx;
    vec3 wood=scan(4.,q);
    base*=wood*vec3(2.46,2.99,3.54)*(.72+clouds*.51);
    bump=bumps(4.,q)*.68;
    rough=.56+clouds*.22;
  }else if(id==6||id==7){
    vec2 a=st*(id==7?1.25:.66);
    vec3 iron=scan(2.,a);
    float rust=1.-smoothstep(.17,.45,iron.b+.38*(clouds-.48)+(id==7?.235:0.));
    base=mix(base*(.83+.31*clouds),iron*vec3(1.45,1.14,.76),rust*(id==7?.76:.89));
    metal=mix(id==7?.84:.51,.13,rust);
    rough=(id==7?.183:.39)+rust*.38;
    bump=bumps(2.,a)*(.135+.69*rust);
  }else if(id==9||id==26||id==27){
    vec4 art=texture(artMap,uv);
    if(art.a<.45)discard;
    float wear=smoothstep(.47,.734,(.51-moss)+clouds*.52+dirt*.25);
    vec2 aging=bumps(0.,st/3.17);
    if(id==26){
      // The original inlay follows the swimmer's contours. Find its fine relief
      // in the atlas, rather than embossing a second square grid on top.
      vec2 a=vec2(1./4096.,0.),b=vec2(0.,1./3072.);
      vec2 chips=vec2(lum(texture(artMap,uv-a).rgb)-lum(texture(artMap,uv+a).rgb),
                      lum(texture(artMap,uv-b).rgb)-lum(texture(artMap,uv+b).rgb));
      float salt=smoothstep(.54,.811,.6*clouds+.29*field(st*vec2(.4,.063))+.49*(.58-moss));
      float dark=exp(-6.*max(0.,min(5.847-abs(vP.x+.22),2.584-abs(vP.y-5.))));
      base=art.rgb*(.79+.365*moss+.108*clouds);
      base=mix(base,chip*.61,sat(.8*wear+.36*salt));
      base*=mix(vec3(1.),vec3(.47,.493,.337),salt)*(.99-.317*dark);
      bump=aging*(.16+.53*wear)+chips*.78;
      rough=clamp(.265+.25*clouds+.29*wear+.22*salt,.21,.87);
      sheen=.36*(1.-wear);
    }else if(id==27){
      base=art.rgb*(.74+.418*moss+.118*clouds);
      base=mix(base,chip*.68,wear*.47);
      rough=.812;
      bump=aging*.19+bumps(3.,st/.518)*.127;
    }else{
      base=art.rgb*(.524+.841*moss+.21*clouds);
      base=mix(base,chip*.71,wear*.74);
      bump=aging*.42;
      rough=.67;
    }
  }else if(id==10||id==15){
    base*=.684+clouds*.53;
    base*=1.-.26*abs(uv.y-.5);
    rough=.74;
  }else if(id==32){
    vec2 q=(vP.xz+vec2(.367,.71)*vP.y)*1.689;
    vec4 salt=texture(floorMap,vec3(q,0.));
    vec4 chalk=texture(floorMap,vec3(q,3.));
    float worn=smoothstep(.24,.651,.531-salt.r+.32*grain.b+.442*uv.y);
    float belly=1.-smoothstep(-1.601,-1.504,vP.y);
    float seam=1.-smoothstep(.003,.017,abs(abs(uv.x-.5)-.123));
    float ends=1.-smoothstep(.0,.195,min(uv.x,1.-uv.x));
    float scratch=smoothstep(.196,.379,lum(scan(3.,q*5.46)));
    base*=.737+.091*scratch+.25*salt.r;
    base=mix(base,vec3(.489,.415,.316)*(.18+.62*salt.r),.378*worn+.277*belly);
    base=mix(base,vec3(.245,.173,.092),.64*seam+.36*ends);
    ao*=1.-.272*seam-.222*ends-.261*belly;
    bump=(chalk.xy*2.-1.)*.496;
    sheen=.674;
    rough=.26+.141*worn+.053*belly;
  }else if(id==34){
    vec2 q=cornerSpin*faceST*.923;
    vec4 slab=texture(floorMap,vec3(q,1.));
    vec4 depth=texture(floorMap,vec3(q,4.));
    base=slab.rgb*vec3(.813,.762,.654)*(.54+1.12*(depth.z-.19)+.33*clouds);
    ao*=depth.a*.72;
    bump=transpose(cornerSpin)*(depth.xy*2.-1.)*.81;
    rough=slab.a;
    mm=(levelY-(vP.y+(vP.y<-.9?1.62:0.)))*1000.;
    wet=smoothstep(-6.,1.,mm)*smoothstep(0.,.11,wetness);
    base*=1.-.31*wet;
  }else if(id==28||id==30){
    vec2 ston=cornerSpin*st*1.331;
    vec4 rock=texture(floorMap,vec3(ston,1.));
    vec4 dust=texture(floorMap,vec3(ston,4.));
    float shade=.625+.451*clouds+.421*(moss-.46)+.75*(lum(rock.rgb)-.611);
    base*=shade;
    bump=transpose(cornerSpin)*(dust.xy*2.-1.)*(id==30?.82:.32);
    rough=(id==30?.804:.471)+.132*clouds;
    ao*=dust.a*.87;
    if(vP.y<.035 && (abs(vP.y)<.039||vP.y< -1.573)){
      mm=(levelY-(vP.y+(vP.y< -1.?1.62:0.)))*1000.;
      wet=smoothstep(-8.,.5,mm)*smoothstep(.0,.16,wetness);
      base*=1.-.319*wet;
    }
  }else if(id==29){
    float midrib=1.-smoothstep(.008,.044,abs(uv.y));
    float x=uv.x*8.-abs(uv.y)*.723;
    float veins=1.-smoothstep(.02,.088,abs(fract(x)-.5));
    float worn=lum(scan(5.,vP.xz*1.45));
    base*=.522+1.39*worn+.419*midrib+.174*veins+.119*abs(uv.y);
    bump=bumps(5.,vP.xz*1.45)*.227;
    rough=.518+.122*clouds;
    ao=.873;
    if(vP.y<.02 && (abs(vP.y)<.03||vP.y< -1.59)){
      mm=(levelY-(vP.y+(vP.y< -1.?1.62:0.)))*1000.;
      base*=1.-.253*smoothstep(-6.,1.,mm)*smoothstep(0.,.086,wetness);
    }
  }else if(id==13||id==14) {
    vec3 soil=scan(5.,st/2.37);
    base*=id==13?vec3(.81+.72*(moss-.36)):(soil*vec3(2.,2.63,2.81));
    bump=bumps(id==13?0.:5.,st/2.37)*.8;
    rough=.82;
  }else{
    base*=.85+.41*clouds-.21*sat(.43-moss);
    bump=bumps(0.,st/.79)*.139;
    rough=.54;
  }
  // The rope, timber and rusty hardware can pierce a puddle. Include just
  // the submerged portion, keeping the deck water off the basin walls.
  if((id>=5&&id<=8)||id==32){
    bool inPool=abs(vP.x)<5.25 && abs(vP.z)<11.;
    float h=vP.y+(inPool?1.62:0.);
    if(abs(h)<.025){
      mm=(levelY-h)*1000.;
      wet=smoothstep(-8.,-.3,mm)*smoothstep(0.,.12,wetness);
      base*=1.-(id==5?.246:.11)*wet;
      rough*=1.-.34*wet;
    }
  }
  vec3 N=normalize(N0+T*bump.x+B*bump.y);
  float variance=dot(dFdx(N),dFdx(N))+dot(dFdy(N),dFdy(N));
  rough=sqrt(clamp(rough*rough+min(.098,.16*variance),.0064,1.));
  vec3 color=pow(clamp(base,vec3(.002),vec3(1.)),vec3(2.2));
  vec3 f0=mix(vec3(.036),color,metal);
  vec2 lightUV=vChart.zw/atlasSize;
  vec4 baked=texture(irradiance,vec3(lightUV,0.));
  vec4 fieldData=texture(irradiance,vec3(lightUV,1.));
  // Props that do not own a chart use the reserved texel at the origin.
  if(vChart.w<1.)fieldData=vec4(vec3(128./255.),0.);
  float contact=fieldData.a*fieldData.a;
  baked*=baked;
  vec3 sky=skylight*baked.a;
  float sceneX=gl_FragCoord.x/max(1.,passWidth);
  if(clipPlane> -10.)sceneX=1.-sceneX;
  bool bounced=divider<0.?useGI:sceneX>=divider;
  vec3 gi=bounced?4.*baked.rgb:sky;
  if(id==15) gi=vec3(.36,.425,.41);
  gi+=vec3(.009,.014,.023)*(1.-.75*contact);
  if(plasterWall||glazed||id==26||id==27)gi*=vec3(1.,1.19,1.39);
  if(paved||id>=28)gi*=vec3(1.186,1.364,1.571);
  float directionality=bounced?relief(N0,N,fieldData.xyz):1.;
  gi*=(.9+.1*dot(N,N0))*directionality;
  float vis=dot(N0,sun)>-.1||id==10||id==15?visibility(vP,N0,clipPlane> -10.):0.;
  vec4 glass=vis>.0?panePass(vP):vec4(1.);
  vis*=microShade;
  if(stage!=0){
    vec3 inspected=vec3(0.);
    if(stage==1)inspected=base;
    if(stage==2)inspected=.5+.5*N;
    if(stage==3)inspected=glass.rgb*(vis*max(0.,dot(N,sun)));
    if(stage==4){
      vec3 diffuse=max(4.*baked.rgb-sky,vec3(0.))*directionality;
      inspected=sqrt(diffuse/(.24+diffuse));
    }
    if(stage==5)inspected=vec3(.23*wet,.59*wet,water);
    if(stage==6)inspected=glass.rgb*vis*step(.0,dot(N0,sun));
    frag=vec4(inspected,1.);
    return;
  }
  vec3 surface=gi*(color*(1.-.76*metal)+f0*.21)*ao;
  float direct=glazed?.264:(plasterWall?.35:1.);
  if(id==8)direct=.448;
  if(id==5)direct=.563;
  if(id==6||id==7)direct=.721;
  if(id==9 && vP.y<0.)direct=.193;
  if(id==26||id==27)direct=.344;
  if(paved)direct=(id==23?.56:.52)*(1.-.28*water);
  if(id==4&&!glazed)direct=.523;
  if(id>=28)direct=.57;
  if(id==32)direct=.422;
  if((id==6||id==7) && abs(abs(vP.x)-5.208)<.04 && abs(vP.y+.689)<.165)direct=.386;
  surface+=brdf(N,V,sun,color,rough,metal,f0)*sunlight*glass.rgb*vis*ao*direct;
  if(id==10||id==15){
    // A leaf lit from behind transmits a little light. Trunks do not glow.
    bool leaf=id==10||vStyle.g>vStyle.r;
    float back=pow(max(0.,dot(-V,sun)),4.);
    if(leaf)surface+=color*(vis*(.6+back*1.42)+.29)*vec3(1.35,1.38,.785);
    else surface+=color*vec3(.31,.39,.51);
  }
  if(vP.x>11.59 && vP.z< -2.21) {
    vec3 L=vec3(14.66,3.27,clamp(vP.z,-12.47,-10.64))-vP;
    float down=smoothstep(-.12,.62,L.y);
    vec3 emission=vec3(1.,.824,.54)*1.67;
    surface+=brdf(N,V,normalize(L),color,rough,metal,f0)*emission*down/(.85+dot(L,L));
    if(bounced)surface+=emission*color*(.128/(1.+.34*dot(L,L)));
  }
  float fres=pow(1.-max(0.,dot(V,N)),4.);
  if(probesReady && (tile||id==7||id==6||id==8||sheen>.026)){
    vec3 reflectance=f0+(max(vec3(1.-rough),f0)-f0)*fres;
    vec3 ray=reflect(-V,N);
    vec3 env=glossyRoom(vP,ray,rough);
    if(glazed){
      // The view through the basin lip is not visible to a submerged probe.
      // Add the high windows only if the ray clears the opposite coping.
      float h=vP.y+(vP.x+5.25)*ray.y/max(.001,-ray.x);
      float window=smoothstep(.025,.18,h)*(1.-smoothstep(.24,.591,rough));
      env+=skyReflection(vP,ray)*window*1.02;
    }
    float coverage=id==7?.94:(id==6?.59:(tile?.535:.16));
    if(plasterWall||glazed||id==26||id==32)coverage=sheen;
    if(paved)coverage=sheen*(1.-wet)*.745;
    surface+=min(env,vec3(6.))*reflectance*coverage*(1.-rough*.62)*ao*(1.-.84*contact);
  }else if(id==7||id==6){
    surface+=skyReflection(vP,reflect(-V,N))*(f0+(1.-f0)*fres)*(.12+.75*metal);
  }
  if(useMirror && clipPlane< -10. && paved && vP.y<.03 && eye.y>(vP.y<-.82?-1.62:0.)+levelY && wetness>.002 && sheen>.015 && water<.997 && N0.y>.7){
    float glaze=(1.-water)*mix(.671*sheen,.35+.65*sheen,wet);
    vec3 coat=normalize(mix(vec3(0.,1.,0.),N,mix(.85,.53,wet)));
    float pathLength;
    vec3 reflected=mirrorColor(vP,V,coat,rough*(.793+.189*wet),id==3||id==24,pathLength);
    float film=fresnelWater(sat(dot(coat,V)));
    surface+=reflected*glaze*(film+.037)*(1.-.56*rough);
  }
  if(torchOn) {
    vec3 offset=torchPos-vP;
    vec3 L=normalize(offset);
    float theta=dot(-L,torchDir);
    float beam=smoothstep(.811,.99,theta)*(.17+.83*smoothstep(.91,.987,theta));
    vec3 lamp=vec3(1.,.921,.74)*(26.*beam/(1.+dot(offset,offset)));
    if(beam>.0001)surface+=brdf(N,V,L,color,rough,metal,f0)*lamp*localVisibility(vP,N0);
    vec3 dv=torchBounce-vP;
    if(bounced) surface+=bounceTint*color*(.41/(.81+dot(dv,dv)))*sat(.25+dot(N,normalize(dv)));
  }
  if(clipPlane> -10.) {
    float air=1.-exp(-.0085*dist);
    surface=mix(surface,vec3(.067,.085,.117),air);
  }
  // Store submerged depth in mm for refraction without masking out rubble.
  float depthTag=wetness>.0001 && mm>-.32?-(mm+1.):1.;
  frag=vec4(min(surface,vec3(38.)),clipPlane> -10.?dist:depthTag);
}
