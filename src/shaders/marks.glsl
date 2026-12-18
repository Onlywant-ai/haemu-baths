// World-space markings. A layer can cover multiple ceramic slabs while the
// pile of paint stops at the chipped edges and missing tiles.
uniform sampler2DArray wallMarks;
vec4 marking(vec2 p,vec2 dx,vec2 dy,vec2 center,vec2 size,float layer){
  vec2 scale=vec2(1.,-1.)/size;
  vec2 uv=(p-center)*scale+.5;
  if(max(abs(uv.x-.5),abs(uv.y-.5))>.497)return vec4(0.);
  vec4 sampleInk=textureGrad(wallMarks,vec3(uv,layer),dx*scale,dy*scale);
  sampleInk*=1.-smoothstep(.439,.5,max(abs(uv.x-.5),abs(uv.y-.5)));
  return sampleInk;
}
void paintedWall(inout vec3 base,inout vec2 slope,inout float rough,inout float ao,
  inout float sheen,vec2 plane,int mat,float glaze,float erosion) {
  bool ceramic=mat==21||mat==22;
  bool basin=ceramic && vP.y<0.;
  float facing=basin && mat==21?sign(vP.x):1.;
  vec2 p=plane*vec2(facing,1.);
  vec2 dx=dFdx(p),dy=dFdy(p);
  vec4 spray=texture(noiseTex,p*1.479);
  vec4 fleck=texture(noiseTex,p*4.566+.001*spray.ba);
  // Irregular passes from a hand-held nozzle. Keep the coordinates fixed to
  // the wall so that the spray does not swim as the camera changes position.
  p+=(spray.rg-.5)*.008+(fleck.ba-.5)*.0035;
  vec4 paint=vec4(0.);
  float opacity=.854;
  if(basin){
    if(mat==21&&vP.x>0.){
      paint=marking(p,dx,dy,vec2(-.756,-.979),vec2(1.98,.936),0.);
      paint+=marking(p,dx,dy,vec2(1.504,-.774),vec2(1.303,.562),1.);
      paint+=marking(p,dx,dy,vec2(-5.921,-.977),vec2(2.086,.848),2.);
      paint+=marking(p,dx,dy,vec2(7.061,-.965),vec2(1.411,.715),10.);
    }else if(mat==21){
      paint=marking(p,dx,dy,vec2(2.631,-.984),vec2(3.146,1.114),9.);
      paint+=marking(p,dx,dy,vec2(6.154,-.956),vec2(2.788,1.067),5.);
      paint+=marking(p,dx,dy,vec2(-3.81,-1.074),vec2(1.756,.92),11.);
      paint+=marking(p,dx,dy,vec2(-7.274,-1.008),vec2(1.432,.936),12.);
    }else if(vP.z<0.){
      paint=marking(p,dx,dy,vec2(1.358,-.913),vec2(2.593,1.106),3.);
      paint+=marking(p,dx,dy,vec2(-1.538,-1.047),vec2(1.973,.955),4.);
      paint+=marking(p,dx,dy,vec2(-4.132,-.923),vec2(1.956,1.045),13.);
      paint+=marking(p,dx,dy,vec2(4.06,-.847),vec2(1.809,.883),14.);
    }
  }else if(vP.x>11.38 && vP.x<11.419 && mat==0){
    paint=marking(p,dx,dy,vec2(8.514,4.565),vec2(2.15,1.059),6.);
    opacity=.741;
  }
  if(paint.a>.001){
    vec3 pigment=paint.rgb/max(.001,paint.a);
    float crumble=smoothstep(.441,.753,.41*spray.b+.22*fleck.a+.24*spray.g+.13*fleck.r+.29*erosion);
    float old=smoothstep(.041,.584,lum(scan(0.,plane*1.526))+.065);
    float coverage=sat(paint.a*opacity)*glaze*(1.-.66*erosion);
    coverage*=sat(.886+.23*old+.093*(fleck.b-.5)-.73*crumble);
    if(ceramic)coverage*=.96+.09*sin(vChart.x*45.);
    pigment=mix(pigment,vec3(lum(pigment)),.214);
    base=mix(base,pigment*(.672+.271*lum(base)),coverage);
    rough=mix(rough,.652,coverage);
    sheen*=1.-.78*coverage;
  }

  // Sparse branches break up otherwise continuous patches. The density and
  // orientation vary for each bay, independent of the regular ceramic grid.
  vec2 cell=ceramic?vec2(1.311,.936):vec2(1.927,1.372);
  vec2 origin=floor((plane+vec2(.382,.301))/cell);
  vec2 center=(origin+.5)*cell-vec2(.382,.301);
  float h=hash(origin+floor((vP.x+vP.z-plane.x)*.46)+.132);
  float activeFault=0.;
  if(h<(basin?.439:(ceramic?.233:.34))){
    vec2 span=cell*(.794+.26*fract(h*11.79));
    if(fract(h*28.221)>.5)span.x=-span.x;
    activeFault=marking(plane,dx*vec2(facing,1.),dy*vec2(facing,1.),center,span,7.+step(.5,fract(h*12.1))).a;
  }
  float fissure=activeFault*glaze*(.72+.274*spray.g);
  if(!basin)fissure*=.814;
  float det=dx.x*dy.y-dy.x*dx.y;
  vec2 cuts=(dFdx(fissure)*vec2(dy.y,-dy.x)+dFdy(fissure)*vec2(-dx.y,dx.x))*sign(det)/max(abs(det),1e-10);
  slope+=clamp(cuts*vec2(facing,1.)*.00163,vec2(-.427),vec2(.427));
  base*=1.-fissure*.569;
  ao*=1.-.46*fissure;
  rough=mix(rough,.71,fissure);
  sheen*=1.-fissure;
}
