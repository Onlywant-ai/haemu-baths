// Parameterization follows the masonry, so mineral deposits and old water
// levels continue across separate tiles, bevels, patches and exposed grout.
float returnDistance(float z){
  return min(min(abs(z+8.31),abs(z+4.45)),min(abs(z-.585),min(abs(z-5.26),abs(z-9.13))));
}
float boltDistance(float z){
  return min(min(abs(z+9.72),abs(z+2.11)),min(abs(z-4.),abs(z-8.54)));
}
float catchment(vec2 delta,float spread,float lengthScale,float rivulet){
  float width=spread*(1.+.15*max(0.,-delta.y));
  float down=smoothstep(-.03,.047,-delta.y)*exp(-max(0.,-delta.y)/lengthScale);
  float streak=exp(-delta.x*delta.x/(width*width));
  return streak*down*(.35+1.27*rivulet);
}

void ceramicSurface(inout vec3 albedo,inout vec2 slope,inout float rough,
  inout float ao,inout float sheen,int kind,vec2 surfaceUV,vec2 st){
  const vec3 mortar=vec3(.422,.409,.362);
  const vec3 biscuit=vec3(.612,.472,.316);
  bool pool=vP.y<-.029 && abs(vP.x)<5.28 && abs(vP.z)<11.032;
  bool side=abs(abs(vP.x)-5.25)<.023;
  float key=vChart.x;
  float y=vP.y;
  vec2 plane=vec2(surfaceUV.x,y);
  vec2 unique=plane+(abs(vP.x)>5.235&&abs(vP.x)<5.264?sign(vP.x)*vec2(.49,.186):vec2(0.));
  vec4 wide=texture(noiseTex,unique*vec2(.116,.139));
  vec4 grain=texture(noiseTex,unique*.562);
  vec4 grit=texture(noiseTex,st*2.416);
  vec2 bend=vec2(.025*wide.g+.0036*grain.b+.0042*grit.r,0.);
  vec4 drip=texture(noiseTex,(unique+bend)*vec2(.57,.045));
  vec4 thin=texture(noiseTex,(unique-bend*.56)*vec2(2.62,.124));
  float rivulet=dot(drip,vec4(.31,.28,.26,.15))*.6+dot(thin,vec4(.32,.3,.28,.1))*.4;
  float run=smoothstep(.405,.666,rivulet);
  float flakes=lum(scan(0.,st*.89));
  vec3 oxide=scan(2.,st*1.115);
  float pitting=sat((.48-flakes)*1.84+.62*(grit.g-.47)+.35*(grain.a-.3));
  vec2 gdx=dFdx(plane),gdy=dFdy(plane);
  float nearField=1.-smoothstep(.0021,.0067,max(length(gdx),length(gdy)));
  float rimWear=0.,craze=0.;
  float glaze=1.;
  float joint=0.;
  vec2 tilt=vec2(0.);
  if(kind==20){
    // Dark joints and the combed adhesive behind missing tiles.
    vec2 cell=abs(fract(vChart.xy)-.5);
    float edgeDist=.5-max(cell.x,cell.y);
    float flank=1.-smoothstep(.0,.117,edgeDist);
    float wave=dot(plane,vec2(452.,138.))+.88*grain.b+.53*grit.b+3.52*wide.r;
    float frequency=1.-smoothstep(.82,3.35,fwidth(wave));
    vec2 adhesiveUV=st*2.251;
    vec4 cement=textureGrad(wallMap,vec3(adhesiveUV,3.),gdx*2.251,gdy*2.251);
    vec3 dust=textureGrad(wallMap,vec3(adhesiveUV,0.),gdx*2.251,gdy*2.251).rgb;
    float coating=smoothstep(.386,.704,grain.r+.184*grit.b+.18*(cement.b-.5));
    float comb=frequency*coating*(1.-flank*.73);
    float ridge=cos(wave)*comb;
    albedo=mortar*(.422+.25*flakes+.193*grain.b+.19*ridge+.621*lum(dust));
    albedo*=mix(.834,1.175,cement.a);
    tilt=vec2(.227,.061)*sin(wave)*comb+(cement.rg-.5)*2.34;
    ao*=(.743+.257*cement.a)*(1.-.426*flank*nearField);
    key=0.;
    joint=1.;
  }else if(kind==4) {
    // Narrow transition courses that are too small to carry full slabs.
    vec2 grid=plane*8.+vec2(.047,.015);
    vec2 w=clamp(fwidth(grid),vec2(.0001),vec2(.37));
    vec2 pos=fract(grid)-.5,d=.5-abs(pos);
    vec2 body=smoothstep(vec2(.015)-w*.6,vec2(.015)+w*.6,d);
    joint=1.-body.x*body.y;
    tilt=sign(pos)*(1.-smoothstep(vec2(.013),vec2(.041),d))*body*.249*(1.-smoothstep(.02,.134,max(w.x,w.y)));
    key=hash(floor(grid)+vec2(14.,2.));
    albedo*=.859+.242*key;
    albedo=mix(albedo,mortar,joint*.91);
  }else{
    float edge=clamp(vChart.y,0.,1.);
    float lip=smoothstep(-.185,-.023,vChart.y);
    // Capillary crazing in the glassy coat catches the light at close range.
    // Explicit gradients keep the texture sharp across random per-tile offsets.
    if(nearField>.001){
      vec2 pattern=plane*2.621+vec2(.194,-.58)*key;
      vec4 pores=textureGrad(wallMap,vec3(pattern,5.),gdx*2.621,gdy*2.621);
      float local=smoothstep(.34,.76,key+.167*lip)*nearField;
      craze=smoothstep(.116,.632,1.-pores.a)*local;
      tilt+=(pores.rg-.5)*.84*local;
    }
    float frit=.236*grain.a+.294*grit.b+.219*grit.a+.251*(1.-flakes);
    rimWear=lip*smoothstep(.482,.724,frit+.103*edge)*nearField;
    float chip=smoothstep(.169,.819,edge+.14*(.45-flakes)+.43*rimWear);
    albedo*=1.-.234*craze-.091*lip*nearField;
    albedo=mix(albedo,biscuit*(.746+.52*flakes),sat(chip+.28*rimWear));
    joint=chip*.85;
    ao*=1.-.57*max(0.,edge-.193);
  }
  glaze=1.-joint;

  float bottom=pool?max(0.,y+1.62):max(0.,y);
  float foot=exp(-bottom*(pool?4.84:3.77));
  float cap=pool?exp(-abs(y)*4.58):exp(-abs(y-2.21)*4.45)*.45;
  float corner=0.,rust=0.,halo=0.,calcium=0.;
  if(pool){
    corner=exp(-3.6*max(0.,side?11.-abs(vP.z):5.25-abs(vP.x)));
    float waterLevel=y+.416+.013*(wide.r-.5)+.011*(grain.g-.5)+.008*(grit.a-.5);
    calcium=exp(-abs(waterLevel)*81.)*(.45+.68*grain.b)+exp(-abs(waterLevel+.043)*240.)*.54;
    albedo*=mix(vec3(1.),vec3(.843,.917,.904),smoothstep(-.021,.038,waterLevel));
    if(side) {
      float vent=returnDistance(vP.z);
      float ladder=vP.x>0.?min(abs(vP.z-5.27),abs(vP.z+7.79)):min(abs(vP.z-5.59),abs(vP.z+8.52));
      float signEdge=abs(boltDistance(vP.z)-.341);
      float rail=abs(ladder-.35);
      float ring=length(vec2(vent,y+.689));
      halo=exp(-abs(ring-.142)*42.);
      float wobble=(wide.g-.5)*.061+(grain.r-.5)*.016;
      rust=1.21*halo+catchment(vec2(vent+wobble,y+.716),.088,.63,run)*1.24
          +catchment(vec2(abs(vent-.077+wobble),y+.765),.012,.78,run)*.83
          +catchment(vec2(rail,y+.017),.054,.855,run)*1.44
          +catchment(vec2(signEdge,y+.344),.026,.433,run)*1.19;
      ao*=1.-.67*halo;
      ao*=1.-.37*exp(-max(0.,max(boltDistance(vP.z)-.37,abs(y+.328)-.129))*62.);
    }
    rust+=cap*max(0.,run-.528)*1.06*smoothstep(.24,.674,wide.b);
    // Calcium has eaten through the glaze along the meniscus.
    calcium*=.68+.95*grain.r;
  }else if(vP.x>18.14) {
    float post=abs(mod(vP.z+14.69+.5945,1.189)-.5945);
    float tap=abs(mod(vP.z+13.798+.8785,1.757)-.8785);
    rust=catchment(vec2(post,y-.893),.034,.59,run)+catchment(vec2(post,y-1.162),.049,.78,run);
    rust+=catchment(vec2(tap,y-2.33),.068,.81,run)*1.21;
    float h=min(abs(y-1.162),abs(y-.893));
    ao*=1.-.52*exp(-20.*length(vec2(post,h)));
    ao*=1.-.16*exp(-7.85*h);
    calcium=exp(-abs(tap-.165)*10.)*smoothstep(0.,.35,1.51-y)*(.16+.76*run);
  }
  float stain=cap*(.18+.79*run)+foot*.49+corner*.32+run*.39+.37*(wide.r-.49)
             +.28*(grain.g-.49)+.27*(.52-flakes)+.144*pitting;
  float scale=smoothstep(.323,.799,stain);
  float silt=smoothstep(.379,.782,foot+.291*corner+.366*(grain.r-.449)+.31*(.51-flakes)+.134*grit.a);
  float tide=bottom-.138-.115*(grain.r-.5)-.183*(wide.g-.5)-.136*(grain.b-.5)-.15*(.45-flakes)-.031*(grit.a-.5);
  if(pool)silt=max(silt,1.-smoothstep(-.043,.055,tide));
  float scum=smoothstep(.213,.876,silt+.36*(.45-flakes)+.174*(grit.g-.5));
  float damp=sat(.62*scale+.33*foot+.198*run+.084*key+.24*corner);
  float rustMask=smoothstep(.149,.838,rust*(.672+.86*run)+.303*(.357-oxide.b)+.13*pitting);
  float loss=smoothstep(.425,.834,pitting+.118*scale+.135*joint+.21*rustMask);
  vec3 algae=mix(vec3(.437,.474,.326),vec3(.283,.322,.228),grain.g);
  albedo*=.973+.097*(wide.b-.5)+.11*(grit.g-.5)+.091*(grain.a-.5);
  albedo*=mix(vec3(1.),algae,.77*scale);
  albedo=mix(albedo,vec3(.83,.82,.716)*(.73+.46*flakes),.69*sat(calcium));
  albedo=mix(albedo,vec3(.477,.311,.196)*(.678+.59*flakes),loss*.61);
  vec3 ferric=mix(vec3(.431,.188,.07),vec3(.711,.412,.204),sat(.87*oxide.r+.22*grain.a));
  ferric*=.76+.33*grit.g-.22*halo;
  albedo=mix(albedo,ferric,.907*rustMask);
  albedo=mix(albedo,vec3(.131,.169,.102)*(.58+.71*flakes+.25*grain.b),.909*silt);
  albedo*=mix(vec3(1.),vec3(.632,.71,.644),scum);
  albedo*=1.-.177*damp;
  rough=clamp(.133+.207*key+.158*rimWear+.147*craze+.201*scale+.258*loss+.37*joint+.137*rustMask+.146*calcium-.194*damp,.147,.94);
  if(kind==20)rough=.854;
  vec2 grainSlope=bumps(0.,st*1.716);
  slope=tilt+grainSlope*(.045+.58*loss+.258*scale+.412*joint+.29*rustMask+.53*scum+.402*rimWear);
  slope+=(grain.ba-.5)*.018+(grit.rb-.5)*.011;
  ao*=1.-.276*joint-.173*loss-.144*silt-.091*rimWear;
  sheen=glaze*(1.-.74*loss)*(1.-.432*rustMask)*(.946+.178*damp);
  if(kind==21||kind==22)paintedWall(albedo,slope,rough,ao,sheen,plane,kind,glaze,sat(.7*loss+.51*silt+.45*rustMask+.156*key));
}
