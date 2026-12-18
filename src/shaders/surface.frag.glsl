precision highp float;
precision highp sampler2DArray;
in vec3 vP,vN;
in vec4 vChart;
flat in vec4 vStyle;
out vec4 frag;
uniform sampler2DArray scans;
uniform sampler2D noiseTex,irradiance,shadowMap,artMap,basinMirror,deckMirror,torchMap;
uniform mat4 torchVP;
uniform vec3 bounceTint;
uniform vec4 stepsInWater[6];
uniform mat4 lightVP,basinVP,deckVP;
uniform vec3 eye,sun,torchPos,torchDir,torchBounce;
uniform vec2 atlasSize;
uniform float clipPlane,time,wetness,shadowPixel,jitter,divider,passWidth;
uniform bool useGI,useMirror,torchOn;
uniform int stage;
uniform bool probesReady;
uniform samplerCube probeSouth,probeNorth,probeTub,probeWash,probeGallery;
uniform vec3 probeSouthPos,probeNorthPos,probeTubPos,probeWashPos,probeGalleryPos;

uniform vec3 sunlight;
const vec3 skylight=vec3(.67,.82,1.05);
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
float relief(vec3 p,vec3 plane,vec3 normal,float energy){
  // Estimate the local direction of incoming light from the irradiance slope
  // on this receiver. The response is bounded at abrupt chart transitions.
  vec3 dx=dFdx(p),dy=dFdy(p);
  vec3 a=cross(dy,plane),b=cross(plane,dx);
  float det=dot(dx,a);
  vec3 slope=(dFdx(energy)*a+dFdy(energy)*b)*sign(det)/max(abs(det),1.e-10);
  return 1.+.48*dot(normal-plane,slope)/(length(slope)+2.1*energy+.026);
}
float shadowAt(vec3 p,vec3 N){
  vec3 q=(lightVP*vec4(p+.007*N,1.)).xyz*.5+.5;
  if(any(greaterThan(abs(q-.5),vec3(.5)))) return 1.;
  float bias=.000039+.000049*(1.-max(dot(N,sun),0.));
  float a=(hash(gl_FragCoord.xy)+jitter)*6.2831853;
  vec2 offset=vec2(cos(a),sin(a))*shadowPixel*vec2(1.,1.29);
  const mat2 rotateTap=mat2(-.7374,.6755,-.6755,-.7374);
  // Blockers close to a receiver make sharp contact shadows, distant ones spread out.
  float blockers=0.,delta=0.;
  for(int i=0;i<7;i++){
    offset=rotateTap*offset;
    float dz=q.z-textureLod(shadowMap,q.xy+offset*float(i)*.799,0.).r;
    float valid=step(bias*1.25,dz);
    delta+=dz*valid;
    blockers+=valid;
  }
  float width=clamp((delta/max(1.,blockers))*88.9*.00324,shadowPixel*40.7,.089);
  float radius=width/(44.*shadowPixel);
  float cover=0.;
  float slope=1.-clamp(dot(sun,N),.0,1.);
  for(int i=0;i<14;i++){
    offset=rotateTap*offset;
    float tap=sqrt((float(i)+.26)/14.);
    vec2 uv=q.xy+offset*tap*radius;
    cover+=step(q.z-bias-width*tap*slope*.016,textureLod(shadowMap,uv,0.).r);
  }
  return cover/14.;
}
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
vec2 wave(vec2 point,vec2 center,float age,float speed){
  vec2 q=point-center;
  float r=length(q);
  float x=r-age*speed;
  float envelope=exp(-max(6.*abs(x),20.*x)-1.65*age)*smoothstep(0.,.058,age);
  return q/max(.001,r)*sin(76.*x)*envelope;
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
vec3 mirrorColor(vec3 pos,bool pool,vec2 slope,float roughness) {
  mat4 project=pool?basinVP:deckVP;
  vec4 h=project*vec4(pos,1.);
  vec2 uv=h.xy/h.w*.5+.5;
  uv+=clamp(slope,vec2(-.042),vec2(.042));
  float level=clamp(roughness*7.2-.74,0.,5.5);
  vec3 c=pool?textureLod(basinMirror,uv,level).rgb:textureLod(deckMirror,uv,level).rgb;
  return c;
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
  if(vP.y<=clipPlane+.0015) discard;
  int id=int(vStyle.w+.1);
  if(stage!=0 && (id==11||id>=15&&id<=17))discard;
  vec3 V=normalize(eye-vP);
  vec3 N0=normalize(vN);
  if(dot(N0,V)<0.) N0=-N0;
  vec3 an=abs(N0);
  bool horizontal=an.y>max(an.x,an.z);
  vec3 T=horizontal||an.z>an.x?vec3(1,0,0):vec3(0,0,1);
  vec3 B=horizontal?vec3(0,0,-1):vec3(0,1,0);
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
    float wash=lum(scan(0.,st*.32));
    float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
    float speck=1.-smoothstep(.14,.59,wash);
    float alpha=.047+speck*.34+(.085+.15*speck)*(1.-smoothstep(.0,.075,edge));
    if(base.b>base.r || base.g<.8*base.r)alpha+=.42;
    vec3 col=base*(1.6+1.5*pow(max(0.,dot(-V,sun)),5.));
    frag=vec4(col,alpha);
    return;
  }
  if(id==12 && stage==0){frag=vec4(base*3.,1.);return;}
  if(id==16||id==17) {
    float seaNoise=id==17?field(vP.xz*vec2(.03,.6)):.5;
    float d=smoothstep(25.,120.,dist);
    frag=vec4(mix(base*(.71+seaNoise*.54),vec3(2.25,2.11,1.84),d*.71),1.);
    return;
  }
  vec4 grain=texture(noiseTex,st*.147+vec2(vP.y*.032,vP.x*.015));
  float clouds=dot(grain,vec4(.485,.30,.14,.075));
  float moss=lum(scan(0.,st/3.17));
  vec3 chip=scan(1.,st/3.93+.57);
  float dirt=lum(scan(3.,st/4.87));
  float rough=.75,metal=0.,wet=0.,water=0.,ao=1.,microShade=1.,sheen=0.;
  vec2 bump=vec2(0.);
  bool tile=glazed||id==2||id==3||id==4||id==18;
  bool plasterWall=(id==0||id==1||id==19)&&an.y<.415;
  if(glazed){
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
  }else if(tile){
    float side=id==2?.38:(id==3?.235:(id==18?.147:.18));
    vec2 grid=(faceST+vec2(.001,.006))/side;
    vec2 coord=fract(grid)-.5;
    vec2 outside=abs(coord);
    vec2 width=clamp(fwidth(grid),vec2(.002),vec2(.4));
    vec2 d=.5-outside;
    float gap=.0028/side;
    vec2 inside=smoothstep(vec2(gap)-width*.55,vec2(gap)+width*.55,d);
    float grout=1.-inside.x*inside.y;
    vec2 bevel=sign(coord)*(1.-smoothstep(vec2(gap),vec2(gap+.008/side),d))*inside;
    bevel*=1.-smoothstep(vec2(.015),vec2(.087),width);
    vec2 tileId=floor(grid)+floor(planeOffset*3.)*vec2(57.,18.);
    float key=hash(tileId);
    float edge=0.;
    if(id==3){
      float X=abs(vP.x);
      float Z=abs(vP.z);
      float lane=abs(mod(vP.x+1.41,2.82)-1.41);
      float stripe=1.-smoothstep(.113,.126,lane);
      stripe*=step(-9.38,vP.z)*step(vP.z,6.5)*step(X,4.72);
      stripe=max(stripe,(1.-smoothstep(.11,.127,abs(vP.z+9.26)))*step(lane,.68));
      base=mix(base,vec3(.052,.177,.204),stripe);
      edge=exp(-1.72*max(0.,min(5.25-X,11.-Z)));
      edge=max(edge,exp(-2.25*abs(vP.z-7.76))*step(X,3.));
    }else if(id==4 && vP.y<-.05){
      float mark=smoothstep(-.54,-.44,vP.y);
      base*=mix(vec3(.82,.91,.86),vec3(.64,.81,.78),mark);
      edge=exp(-3.21*(1.62+vP.y))+.48*exp(-16.*abs(vP.y+.43));
    }else {
      edge=exp(-1.8*min(abs(vP.x+8.32),abs(abs(vP.z)-15.3)));
    }
    float amt=sat((.48-dirt)*1.14+(.44-moss)*1.14+.74*(clouds-.38)+edge*.34);
    float broken=smoothstep(.53,.79,key)*smoothstep(.42,.62,amt+.68*(.5-moss));
    base*=.925+key*.14;
    base*=mix(vec3(1.),vec3(.32,.34,.225),amt*.89);
    base=mix(base,vec3(.76,.71,.6)*(.33+dirt),grout*.86);
    base=mix(base,chip*vec3(.8,.76,.73),broken);
    ao*=1.-grout*.23-broken*.27;
    bump=bevel*(.23-.15*broken)+(bumps(3.,st/4.87)*.38+bumps(0.,st/3.17)*.32)*(.32+amt*1.35);
    bump+=bumps(1.,st/3.93+.57)*broken;
    bump+=(vec2(hash(tileId+9.),hash(tileId-27.))-.5)*.032*(1.-grout);
    rough=.27+key*.16+grout*.29+amt*.35;
    bool pool=id==3;
    if(horizontal && N0.y>.81 && (pool || ((id==2 || id==18)&&abs(vP.y)<.03))) {
      vec2 p=vP.xz;
      // Leaf litter and efflorescence accumulate along the perimeter, not in the lanes.
      float seam=pool?min(5.25-abs(p.x),11.-abs(p.y)):min(abs(p.x+8.26),abs(abs(p.y)-15.21));
      float along=pool?min(seam,abs(abs(p.x)-4.3)+.81):min(seam,abs(p.x-6.91)+.35);
      float grime=exp(-.77*max(0.,along))*.45+(.45-moss)*.71+(.37-dirt)*.54;
      float soilMask=smoothstep(.36,.65,grime+.49*(grain.b-.28)+.106*(grain.a-.5));
      vec3 debris=scan(5.,p/2.51);
      float dry=lum(debris);
      base=mix(base,vec3(.78,.746,.58)*dry*dry+.071,soilMask*.97);
      bump+=bumps(5.,p/2.51)*soilMask*.73;
      ao*=1.-soilMask*.38;
      float f=field(p*.063+vec2(.124,.486))*.69+field(p*.192)*.26+.05*grain.a;
      float threshold=pool?.479:(id==18?.477:.597);
      float height=f+.051*(moss-.42)+.134*(wetness-1.)-.053*soilMask;
      float leak=pool?min(length(p-vec2(-2.13,3.8)),length(p-vec2(2.7,-6.3)))
                     :min(length(p-vec2(14.5,-8.2)),length(p-vec2(17.309,-8.527)));
      height+=.203*(1.-smoothstep(.17,1.13,leak));
      wet=smoothstep(threshold-.136,threshold+.04,height)*sat(wetness*2.);
      water=smoothstep(threshold-.003,threshold+.011,height)*sat(wetness*2.);
      base*=1.-.19*wet-.13*water;
      rough=mix(rough,.18,wet*.85);
      rough=mix(rough,.105,water);
      vec2 micro=bumps(3.,st/2.72)*.046;
      vec2 rip=pool?(wave(p,vec2(-2.13,3.8),mod(time+.3,3.7),.48)+wave(p,vec2(2.7,-6.3),mod(time+2.1,4.3),.48))
                   :wave(p,vec2(14.5,-8.2),mod(time+1.,2.7),.48);
      if(id==18)rip+=wave(p,vec2(17.309,-8.527),mod(time,1.08),.52)*.82;
      for(int k=0;k<6;k++){
        vec4 stepInfo=stepsInWater[k];
        float age=time-stepInfo.w;
        if(age>.0 && age<2.01 && abs(vP.y-stepInfo.z)<.1) rip+=wave(p,stepInfo.xy,age,.89)*1.6;
      }
      bump=mix(bump,micro+rip*.084,water*.986);
    }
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
  }else if(id==9){
    vec4 art=texture(artMap,uv);
    if(art.a<.45)discard;
    base=art.rgb*(.524+.841*moss+.21*clouds);
    base=mix(base,chip*.71,smoothstep(.49,.69,(.51-moss)+clouds*.51+dirt*.25)*.74);
    bump=bumps(0.,st/3.17)*.42;
    rough=.67;
  }else if(id==10||id==15){
    base*=.684+clouds*.53;
    base*=1.-.26*abs(uv.y-.5);
    rough=.74;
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
  vec3 N=normalize(N0+T*bump.x+B*bump.y);
  float variance=dot(dFdx(N),dFdx(N))+dot(dFdy(N),dFdy(N));
  rough=sqrt(clamp(rough*rough+min(.098,.16*variance),.0064,1.));
  vec3 color=pow(clamp(base,vec3(.002),vec3(1.)),vec3(2.2));
  vec3 f0=mix(vec3(.036),color,metal);
  vec4 baked=texture(irradiance,vChart.zw/atlasSize);
  baked*=baked;
  vec3 sky=skylight*baked.a;
  float sceneX=gl_FragCoord.x/max(1.,passWidth);
  if(clipPlane> -10.)sceneX=1.-sceneX;
  bool bounced=divider<0.?useGI:sceneX>=divider;
  vec3 gi=bounced?4.*baked.rgb:sky;
  if(id==15) gi=vec3(.36,.425,.41);
  gi+=vec3(.009,.014,.023);
  if(plasterWall||glazed)gi*=vec3(1.,1.19,1.39);
  float directionality=relief(vP,N0,N,lum(4.*baked.rgb));
  gi*=(.9+.1*dot(N,N0))*directionality;
  float vis=dot(N0,sun)>-.1||id==10||id==15?shadowAt(vP,N0):0.;
  vis*=microShade;
  if(stage!=0){
    vec3 inspected=vec3(0.);
    if(stage==1)inspected=base;
    if(stage==2)inspected=.5+.5*N;
    if(stage==3)inspected=vec3(vis*max(0.,dot(N,sun)));
    if(stage==4){
      vec3 diffuse=max(4.*baked.rgb-sky,vec3(0.))*directionality;
      inspected=sqrt(diffuse/(.24+diffuse));
    }
    if(stage==5)inspected=vec3(.23*wet,.59*wet,water);
    frag=vec4(inspected,1.);
    return;
  }
  vec3 surface=gi*(color*(1.-.76*metal)+f0*.21)*ao;
  float direct=glazed?.241:(plasterWall?.325:1.);
  if(id==9 && vP.y<0.)direct=.193;
  if((id==6||id==7) && abs(abs(vP.x)-5.208)<.04 && abs(vP.y+.689)<.165)direct=.386;
  surface+=brdf(N,V,sun,color,rough,metal,f0)*sunlight*vis*ao*direct;
  if(id==15||id==10)surface+=color*(vis*.58+.17)*vec3(1.43,1.25,.64);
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
    if(plasterWall||glazed)coverage=sheen;
    if(id==2||id==3||id==18)coverage*=.48*(1.-wet);
    surface+=min(env,vec3(6.))*reflectance*coverage*(1.-rough*.62)*ao;
  }else if(id==7||id==6){
    surface+=skyReflection(vP,reflect(-V,N))*(f0+(1.-f0)*fres)*(.12+.75*metal);
  }
  if(useMirror && clipPlane< -10. && wet>.018) {
    vec2 distortion=bump*mix(.095,.45,water)+bumps(3.,st/2.17)*.002;
    vec3 reflected=mirrorColor(vP,id==3,distortion,rough);
    float amount=mix(.12,.81,water)*wet;
    float F=.053+.88*fres;
    surface=mix(surface,reflected,amount*F);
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
    float air=1.-exp(-.015*dist);
    surface=mix(surface,vec3(.094,.107,.126),air);
  }
  frag=vec4(min(surface,vec3(38.)),1.);
}
