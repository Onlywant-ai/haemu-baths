// Three registered CC0 scans, stored as 3 color/roughness layers followed by
// 3 normal XY / height / occlusion layers. The paint sits above the substrate.
uniform sampler2DArray wallMap;
uniform bool wallRelief;
const mat2 spin=mat2(.87593,.48245,-.48245,.87593);
const float coatScale=.688;
const float paintScale=.642;
vec2 paintUV(vec2 p){return p*paintScale+vec2(.312,.24);}
const float bondScale=.526;
vec2 coatA(vec2 p){return p*coatScale;}
vec2 coatB(vec2 p){return spin*p*.912+vec2(.137,.716);}
vec2 brickUV(vec2 p){return p*bondScale+vec2(.51,.28);}

float wallDepth(vec2 p,vec4 w,float lod){
  float v=0.;
  if(w.x>.001)v+=w.x*(.62-.55*textureLod(wallMap,vec3(coatA(p),3.),lod).b);
  if(w.y>.001)v+=w.y*(.62-.55*textureLod(wallMap,vec3(coatB(p),3.),lod).b);
  if(w.z>.001)v+=w.z*(1.0-.87*textureLod(wallMap,vec3(brickUV(p),4.),max(0.,lod-.53)).b);
  if(w.w>.001)v+=w.w*(.461-.522*textureLod(wallMap,vec3(paintUV(p),5.),lod).b);
  return v;
}
// Trace the local relief in meters. A bracketed refinement keeps small pits
// stationary as the eye moves past the wall at grazing angles.
vec2 plasterHit(vec2 p,vec4 weights,vec3 viewTS,float span,float lod,out float depth){
  vec2 ray=viewTS.xy/max(.23,viewTS.z)*span;
  vec2 front=p+ray*.283;
  float stepHeight=.88/mix(18.,8.,viewTS.z);
  float d=.02;
  for(int i=0;i<19;i++){
    if(d>=wallDepth(front-d*ray,weights,lod))break;
    d+=stepHeight;
  }
  float left=d-stepHeight,right=d;
  for(int i=0;i<4;i++){
    float cut=(left+right)*.5;
    if(cut>=wallDepth(front-cut*ray,weights,lod))right=cut;
    else left=cut;
  }
  depth=(left+right)*.5;
  return front-depth*ray;
}
float plasterHorizon(vec2 p,vec4 weights,vec3 lightTS,float span,float depth,float lod){
  float nz=lightTS.z;
  if(nz<.035)return 1.;
  vec2 stepUV=span*lightTS.xy/max(nz,.09);
  float occlusion=0.;
  for(int i=0;i<6;i++){
    float travel=.019+.018*float(i*i);
    float height=wallDepth(p+stepUV*travel,weights,lod);
    occlusion=max(occlusion,smoothstep(.012,.072+.18*travel,depth-travel-height));
  }
  return 1.-.88*occlusion;
}
void plasterSurface(inout vec3 albedo,inout vec2 slope,inout float rough,inout float ao,
  inout float shadowing, inout float sheen,vec3 N,vec3 T,vec3 B,vec3 V,
  int kind,vec2 st,float range){
  vec2 dx=dFdx(st),dy=dFdy(st);
  vec4 n=texture(noiseTex,st*.089+vec2(.28,.12));
  vec4 skew=texture(noiseTex,st*vec2(.18,.029)+.002*n.xy);
  vec4 mist=texture(noiseTex,st*.204+.03*n.rg);
  vec2 flowCoord=vec2(st.x+.043*mist.g+.012*mist.a+.021*n.b,st.y);
  vec4 flow=texture(noiseTex,flowCoord*vec2(.524,.028));
  float stream=dot(flow,vec4(.38,.28,.25,.09));
  float run=dot(skew,vec4(.51,.21,.18,.10));
  bool gallery=vP.x>11.28 && vP.x<11.56 && (vP.z>5.89 || vP.y>3.67);
  float floorY=gallery?3.75-clamp((vP.z-5.89)/7.56,0.,1.)*3.75:0.;
  float ground=exp(-abs(vP.y-floorY)*2.92);
  float bay=abs(mod(vP.z,4.4)-2.2);
  float leak=exp(-4.3*bay)*smoothstep(3.9,6.56,vP.y);
  float head=exp(-abs(vP.y-(vP.x>11.58?4.67:7.76))*1.39);
  float plasterLine=abs(vP.z)>15.22?2.18:(vP.x>11.56?2.31:1.84);
  float seam=exp(-abs(vP.y-plasterLine)*7.);
  float grime=smoothstep(.519,.82,stream*.49+run*.51+ground*.24+seam*.124+leak*.221+head*.17);
  float wash=smoothstep(.51,.837,run*.42+n.r*.31+mist.g*.27+grime*.148);
  // Only the masonry infill has brick underneath. The lintels and freestanding
  // piers reveal aggregate. The mask follows broad, water-eroded regions.
  bool solid=kind==1 || (abs(vP.x)<10.95 && abs(vP.z)<15.26);
  vec2 p=st+vec2(.028*(n.g-.5),.017*(n.r-.5));
  float damage=.385*n.g+.139*mist.b+.081*n.a+.395*run+.19*grime+.11*seam;
  float bond=solid?0.:smoothstep(.551,.611,damage);
  if(kind==19)bond=1.;
  float alt=smoothstep(.386,.576,.74*n.r+.26*mist.g);
  // Flaking is driven by the photographed paint boundary and slow water
  // migration. At intact areas only the upper relief is traced.
  vec2 du=dx*paintScale,dv=dy*paintScale;
  vec4 top=textureGrad(wallMap,vec3(paintUV(p),2.),du,dv);
  vec4 skin=textureGrad(wallMap,vec3(paintUV(p),5.),du,dv);
  float paint=smoothstep(.046,.166,top.r-top.g);
  float health=.65-damage*.66-grime*.094+.072*(mist.r-.45)+.106*(n.b-.5);
  vec4 plasterEdge=textureGrad(wallMap,vec3(coatA(p),3.),dx*coatScale,dy*coatScale);
  health+=.127*(plasterEdge.a-.97)+.048*(plasterEdge.b-.581);
  // Let the brittle substrate, not a low-frequency blend, set the silhouette.
  health+=.049*(texture(noiseTex,p*1.436).a-.5);
  health+=.188*(skin.a-.888)+.106*(top.r-.58);
  float cover=smoothstep(.251,.289,health)*paint*(1.-bond);
  if(kind==1)cover*=.51;
  vec4 weights=vec4((1.-alt)*(1.-bond),alt*(1.-bond),bond,0.)*(1.-cover);
  weights.w=cover;
  float parallax=wallRelief&&clipPlane< -10.?1.-smoothstep(3.2,7.8,range):0.;
  if(parallax>.002){
    float lod=max(0.,log2(max(.01,max(length(dx),length(dy))*float(textureSize(wallMap,0).x)*.654)));
    vec3 viewTS=vec3(dot(V,T),dot(V,B),max(0.,dot(V,N)));
    float depth=0.,span=parallax*mix(.029,.044,bond);
    p=plasterHit(p,weights,viewTS,span,lod,depth);
    vec3 lightTS=vec3(dot(sun,T),dot(sun,B),dot(sun,N));
    shadowing=mix(1.,plasterHorizon(p,weights,lightTS,span,depth,lod),parallax);
  }
  vec2 a=coatA(p),b=coatB(p),c=brickUV(p);
  vec4 gA=textureGrad(wallMap,vec3(a,3.),dx*coatScale,dy*coatScale);
  vec4 gB=textureGrad(wallMap,vec3(b,3.),spin*dx*.912,spin*dy*.912);
  vec4 gC=textureGrad(wallMap,vec3(c,4.),dx*bondScale,dy*bondScale);
  vec4 gD=textureGrad(wallMap,vec3(paintUV(p),5.),du,dv);
  vec4 coat=textureGrad(wallMap,vec3(paintUV(p),2.),du,dv);
  // Lime paint was applied to the top half. A faded sea-green band survives
  // beside the locker gallery. The old coat has no highlights baked into it.
  float topLine=gallery?5.22-2.42*clamp((vP.z-9.184)/5.156,0.,1.):(abs(vP.z)>15.2?3.04:2.8);
  float stripeY=vP.y-topLine+.006*(mist.b-.5)+.004*(skin.a-.5);
  float strip=1.-smoothstep(-.008,.008,stripeY);
  float pinstripe=1.-smoothstep(.013,.018,abs(stripeY-.054));
  vec3 cream=mix(vec3(.865,.816,.701),albedo,.305);
  vec3 stripe=mix(vec3(.461,.62,.574),vec3(.286,.446,.415),pinstripe);
  if(kind==1)stripe=vec3(.583,.554,.505);
  if(gallery)strip*=smoothstep(-.09,.041,vP.y-floorY);
  vec3 whitewash=mix(cream,stripe,max(pinstripe,strip)*.93);
  whitewash*=clamp(.22+1.25*coat.r,.22,1.19);
  whitewash*=.922+.085*mist.g+.062*(n.r-.45)+.22*(gD.a-.78);
  vec4 pigment=textureGrad(wallMap,vec3(a,0.),dx*coatScale,dy*coatScale)*weights.x
              +textureGrad(wallMap,vec3(b,0.),spin*dx*.912,spin*dy*.912)*weights.y
              +textureGrad(wallMap,vec3(c,1.),dx*bondScale,dy*bondScale)*weights.z
              +vec4(whitewash,coat.a)*cover;
  vec2 reliefSlope=(gA.rg*2.-1.)*weights.x+transpose(spin)*(gB.rg*2.-1.)*weights.y
                   +(gC.rg*2.-1.)*weights.z+(gD.rg*2.-1.)*cover*1.43;
  float cavity=dot(weights,vec4(gA.a,gB.a,gC.a,gD.a));
  float elevation=dot(weights,vec4(gA.b,gB.b,gC.b,gD.b));
  float salt=lum(scan(0.,p*.493));
  float moisture=sat(grime*.72+wash*.44+(.425-salt)*.58+ground*.47+leak*.126);
  float flake=smoothstep(.34,.61,.58*(1.-elevation)+.6*(.76-lum(pigment.rgb))+.1*n.b);
  vec3 tint=mix(vec3(.839,.85,.855),albedo,kind==1?.74:.42);
  vec3 dry=mix(vec3(lum(pigment.rgb)),pigment.rgb,.711+.289*max(bond,cover))*tint*1.074;
  vec3 powder=vec3(.772,.748,.674)*(.86+.25*salt);
  dry*=1.+(n.r-.5)*.132+(mist.a-.5)*.085+(.19-.125*cover)*(salt-.54);
  vec3 leach=mix(vec3(.577,.573,.423),vec3(.591,.414,.289),smoothstep(.31,.69,n.b+skew.g*.21));
  dry*=mix(vec3(1.),leach,moisture*.801);
  float mold=smoothstep(.421,.749,moisture*.6+(.56-salt)*.82+max(.0,stream-.38)*.43);
  dry=mix(dry,vec3(.193,.233,.139)*(.68+.52*salt),mold*.86);
  float bloomCrust=smoothstep(.34,.67,moisture)*smoothstep(.16,.46,salt)*(1.-mold);
  albedo=mix(dry,powder,bloomCrust*.16);
  // Derivatives transformed back into meters give the old paint a raised edge.
  float det=dx.x*dy.y-dx.y*dy.x;
  vec2 edge=(vec2(dy.y,-dy.x)*dFdx(cover)+vec2(-dx.y,dx.x)*dFdy(cover))*sign(det)/max(1e-10,abs(det));
  vec2 curl=clamp(-.00287*edge,vec2(-.536),vec2(.536));
  float border=length(curl);
  albedo*=.862+.138*sat(cavity)-.172*border;
  vec2 fine=bumps(0.,p*1.632)*.22;
  slope=reliefSlope*(1.57+flake*.36)+fine*(.41+.42*moisture)+curl;
  rough=clamp(.362+.408*pigment.a+flake*.166+.091*(1.-salt)-.38*moisture,.267,.96);
  ao*=mix(.34,1.,pow(max(.001,cavity),1.93))*(1.-.087*flake-.092*mold-.245*border);
  sheen=moisture*moisture*.41;
  paintedWall(albedo,slope,rough,ao,sheen,vec2(dot(T,vP),vP.y),kind,.28+.72*cover,sat(.68*flake+.38*mold));
}
