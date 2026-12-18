// Matching RGB/roughness and tangent normal/height/ambient occlusion layers.
// Both water and dust read the same relief. Measure the surface in millimetres
// relative to the active water plane so subpixel transitions survive at distance.
uniform sampler2DArray floorMap;
const mat2 floorSpin=mat2(.946773,.3219,-.3219,.946773);
const mat2 cornerSpin=mat2(.6689,-.7433,.7433,.6689);

vec2 slopeOf(vec2 p,float f){
  vec2 a=dFdx(p),b=dFdy(p);
  float det=a.x*b.y-a.y*b.x;
  return (dFdx(f)*vec2(b.y,-b.x)+dFdy(f)*vec2(-a.y,a.x))*sign(det)/max(abs(det),1.e-9);
}

// Match the joints of a random piece from the 3 x 3 terrazzo slab scan
// to the real edge of each apron tile, including the cut rows at the ends.
void terrazzo(inout vec3 base,inout vec2 bump,inout float height,inout float rough,vec2 p,float key){
  vec2 low,high;
  if(vP.y>2.){
    low=vec2(6.78,-5.89);high=vec2(11.4,15.4);
  }else if(p.x< -5.25){
    low=vec2(-8.72,-15.51);high=vec2(-5.25,15.51);
  }else if(p.x>5.25){
    low=vec2(5.25,-15.51);high=vec2(11.54,15.51);
  }else{
    low=vec2(-5.25,p.y>0.?11.:-15.51);
    high=vec2(5.25,p.y>0.?15.51:-11.);
  }
  vec2 scale=floor((high-low)*2.5+.50001)/(high-low);
  vec2 q=(p-low)*scale;
  vec2 v=fract(q)-.5;
  vec2 flip=sign(fract(key*vec2(4.31,7.119))-.5);
  vec2 slab=floor(fract(vec2(8.93,3.06)*key)*3.);
  vec2 st=(.5+flip*.946*v+slab)/3.;
  vec2 dx=dFdx(p)*scale*.315,dy=dFdy(p)*scale*.315;
  vec4 terrazzo=textureGrad(floorMap,vec3(st,2.),dx,dy);
  vec4 grain=textureGrad(floorMap,vec3(st,5.),dx,dy);
  float value=lum(terrazzo.rgb);
  base*=mix(vec3(.52+1.19*value),vec3(.176)+terrazzo.rgb*vec3(2.,2.25,2.61),.57);
  bump+=flip*(grain.xy*2.-1.)*.811;
  height+=(grain.b-.688)*3.62;
  rough+=.37*(terrazzo.a-.876)+.061;
}

// Irregular hairline cracks span multiple slabs, and fade before a mosaic
// cell boundary. The atlas also contains the fractured wall stencils.
float fault(vec2 p,vec2 micro,vec2 dx,vec2 dy){
  const vec2 extent=vec2(1.914,1.328);
  vec2 cell=floor((p+.393)/extent);
  vec2 center=(cell+.5)*extent-.393;
  float k=hash(cell+19.97);
  if(k>.48)return 0.;
  vec2 span=extent*(.782+.219*fract(k*63.78));
  if(fract(k*9.244)>.5)span.x=-span.x;
  return marking(p+.004*(micro-.5),dx,dy,center,span,7.+step(.5,fract(k*28.213))).a;
}
float fittingStain(vec2 p,bool pool,bool wash){
  vec2 a=abs(p);
  float d;
  if(pool){
    float box=min(abs(a.x-3.8),abs(a.x-1.46));
    d=max(box,abs(p.y-9.931))-.172;
    d=min(d,length(vec2(a.x-2.75,p.y+7.36))-.091);
    float ladder=p.x>0.?min(abs(p.y+5.27),abs(p.y-7.79)):min(abs(p.y+5.59),abs(p.y-8.52));
    d=min(d,length(vec2(abs(a.x-4.96),abs(ladder-.271)))-.058);
  }else if(wash){
    float z=abs(mod(p.y-13.798+.8785,1.757)-.8785);
    d=max(abs(p.x-17.268),z)-.169;
    d=min(d,length(vec2(p.x-16.192,.8785-z))-.044);
  }else{
    d=abs(a.x-5.85)-.05+max(0.,a.y-11.45);
    d=min(d,abs(p.x-7.043)+abs(mod(p.y,4.4)-2.2)-.43);
  }
  return 1.-smoothstep(.0,.326,max(.0,d));
}

void paving(inout vec3 albedo,inout vec2 slope,inout float rough,inout float ao,
  inout float wet,inout float water,inout float mm,inout float sheen,int id,vec2 p) {
  bool pool=id==3||id==24;
  bool shower=id==18||id==25;
  bool mortar=id==2||id==3||id==18;
  bool upper=vP.y>2.;
  vec2 dx=dFdx(p),dy=dFdy(p);
  float key=hash(vec2(dot(vStyle.rgb,vec3(91.256,79.39,9.71)),vStyle.b*71.14));
  float edge=vChart.y;
  float breakage=mortar?1.:smoothstep(.112,.53,edge);
  float lip=mortar?0.:smoothstep(-.17,.06,edge);
  float rim=mortar?0.:smoothstep(-.025,.086,edge);
  float silt=vChart.x;
  vec2 plan=pool?(vP.xz+vec2(5.3,11.05))/vec2(10.6,22.1):
    shower?(vP.xz-vec2(11.5,-15.5))/vec2(7.,13.4):
    upper?(vP.xz-vec2(6.73,-15.5))/vec2(4.76,21.5):
          (vP.xz+vec2(8.8,15.6))/vec2(20.5,31.2);
  vec4 footprint=texture(floorMap,vec3(plan,6.));
  float shadow=pool?footprint.r:(shower?footprint.b:(upper?footprint.a:footprint.g));
  vec4 blot=texture(noiseTex,p*.177+vec2(.137,.877));
  vec4 speck=texture(noiseTex,p*1.548);
  vec2 warp=(blot.rb-.5)*.037+(speck.ga-.5)*.0036;
  vec2 uv=floorSpin*(p+warp)*.431;
  vec4 stain=texture(floorMap,vec3(uv,0.));
  vec4 wear=texture(floorMap,vec3(uv,3.));
  vec2 sedimentUV=cornerSpin*p*.756+vec2(.43,.31);
  vec4 plaster=texture(floorMap,vec3(sedimentUV,1.));
  vec4 crumble=texture(floorMap,vec3(sedimentUV,4.));
  vec2 dust=transpose(cornerSpin)*(crumble.xy*2.-1.);
  float fleck=lum(scan(3.,p*1.483+blot.gb*.006));
  float wearMask=1.-smoothstep(.173,.411,lum(stain.rgb)+.12*(speck.g-.5)+.122*(blot.r-.37));
  float abrasion=clamp(.423*(blot.g-.35)+.24*blot.r+.357*wearMask+.12*key+.294*silt,.022,.94);
  float lowSpot=.39*blot.b+.42*blot.g+.19*speck.r;
  float occluded=1.-crumble.a;
  float chalk=1.-smoothstep(.287,.413,crumble.b);
  float sediment=smoothstep(.481,.754,silt*.862+.331*wearMask+.369*(lowSpot-.47)
                      +.278*occluded+.218*(.42-crumble.b)+.074*speck.a);
  float loose=smoothstep(.674,.779,silt*.43+.317*blot.b+.18*speck.r+.071*speck.b+.437*occluded+.066*wearMask);
  sediment=max(sediment,loose);
  float faultInk=fault(p,speck.rb,dx,dy);
  float ox=fittingStain(p+warp*1.46,pool,shower);
  ox=sat(ox*(.31+.74*wearMask+.478*lowSpot+.63*occluded));
  float tone=clamp(1.006+.469*(fleck-.369)+.183*(blot.r-.5)+.115*(speck.g-.5)+.096*(speck.a-.5),.523,1.21);
  float reliefMM=(wear.z-.452)*7.4+.31*(fleck-.377);
  slope=transpose(floorSpin)*(wear.xy*2.-1.)*(.37+.64*abrasion);
  if(!mortar){
    rough=(pool?.171:(shower?.241:.29))+.115*key+.141*abrasion;
    if(id==23)terrazzo(albedo,slope,reliefMM,rough,p,key);
    // Crazing and accumulated oxide follow the ceramic lip. Wear through the
    // glaze exposes a warm, porous interior in highlights as well as shadow.
    float chips=smoothstep(.447,.627,.29*lip+.37*(.47*speck.b+.53*speck.a)+.161*wearMask+.17*chalk+.216*silt);
    float lost=max(breakage,rim*chips);
    vec3 core=vec3(.676,.573,.459)*(.33+lum(plaster.rgb));
    albedo=mix(albedo,core,lost);
    rough=mix(rough,.773,sat(lost+.91*rim));
    reliefMM-=chips*lip*.391;
    slope+=dust*(.033+.136*abrasion+.23*lost+.22*chips*lip);
    ao*=1.-.117*rim-.216*lost;
    albedo*=1.-.12*lip-.148*rim;
  }else{
    float notch=dot(p,vec2(542.,233.))+.84*speck.g+blot.r*4.77;
    float trowel=sin(notch)*(1.-smoothstep(.66,4.7,fwidth(notch)))*step(1.76,edge);
    albedo=vec3(.46,.412,.339)*(.71+.46*fleck+.266*trowel+.051*key);
    albedo=mix(albedo,plaster.rgb*.884,smoothstep(1.7,1.94,edge)*.38);
    ao*=mix(.673,.765,step(1.75,edge))*crumble.a;
    slope+=dust*.44+vec2(.146,.076)*trowel;
    rough=.838;
  }
  albedo*=tone*(1.03-.153*abrasion-.067*wearMask);
  vec3 umber=vec3(.308,.208,.148)*(.477+lum(plaster.rgb));
  vec3 mould=mix(umber,vec3(.187,.207,.135),smoothstep(.16,.84,blot.g));
  float mud=sat(.064*abrasion+wearMask*abrasion*(.116+.258*blot.b)+.19*silt+.637*sediment+.109*chalk*wearMask);
  albedo=mix(albedo,mould,mud);
  albedo=mix(albedo,vec3(.485,.254,.128)*(.457+stain.r),.821*ox);
  vec3 loam=plaster.rgb*mix(vec3(.459,.413,.362),vec3(1.198,1.142,.977),smoothstep(.339,.622,crumble.b));
  albedo=mix(albedo,loam,sediment);
  albedo*=1.-.62*faultInk;
  albedo*=mix(vec3(1.),vec3(.716,.695,.624),shadow);
  ao*=1.-.713*shadow;
  reliefMM+=shadow*.73;
  vec2 cut=slopeOf(p,faultInk);
  slope+=clamp(cut*.001,vec2(-.344),vec2(.344));
  slope+=dust*sediment*.943;
  ao*=wear.a*(1.-.53*faultInk)*mix(1.,crumble.a*.76,sediment);
  rough=mix(rough,plaster.a,sat(.15*mud+.63*ox+sediment+.79*faultInk));
  reliefMM+=sediment*(1.664+(crumble.b-.312)*17.4)-faultInk*.873;
  // A narrow, absorbent joint stays dark until the adjacent lips overflow.
  // Keep a broad missing patch a little wetter than the narrow grout.
  reliefMM+=mortar?mix(2.78,2.21,step(1.75,edge)):(2.13*breakage+.375*rim);
  mm=upper?-42.:(levelY-(vP.y+(pool?1.62:0.)))*1000.-reliefMM;
  float enabled=smoothstep(.0,.144,wetness);
  wet=enabled*(upper?0.:smoothstep(-4.82,-.39,mm+.51*wearMask+.24*blot.a));
  float aa=clamp(fwidth(mm)*.481,.076,.68);
  water=enabled*smoothstep(-aa,aa,mm);
  float sealed=sat(1.-.82*breakage-.64*sediment-.56*ox);
  sheen=(.59+.293*key)*sealed;
  // Fine salts remain on the previous high-water line after evaporation.
  float oldLine=upper?-42.:mm-1000.*levelY+1.515;
  float highWater=1.-smoothstep(.13,.65,abs(oldLine+.817*(blot.r-.4)));
  float bloom=highWater*wearMask*(.123+.392*speck.a);
  albedo=mix(albedo,vec3(.825,.781,.62),bloom*.648);
  rough+=.202*bloom;
  // A wet glaze has a narrower lobe than damp concrete. Bed colour remains
  // visible through the thin sheet which is refracted in the later water pass.
  float coat=wet*(.326+.674*sealed);
  rough=mix(rough,.089+(.079+.125*abrasion)*(1.-sealed*.53)+.043*key,coat);
  rough=mix(rough,.61,water);
  albedo*=mix(vec3(1.),vec3(.826,.847,.858),wet);
  albedo*=mix(vec3(1.),vec3(.821,.856,.879),water);
  slope*=1.-.431*coat;
}
