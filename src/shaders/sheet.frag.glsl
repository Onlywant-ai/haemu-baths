// Thin, optically separate water sheet over a displaced tiled bed. The base
// render stores signed optical thickness in A only where the liquid is present.
// An opaque object above the water always wins the first pass depth test.
precision highp float;
in vec2 uv;
out vec4 frag;
uniform sampler2D dryImage,zBuffer,noiseTex;
uniform mat4 invVP,rasterVP;
uniform vec3 eye,sun;
uniform float wetness,time;
uniform bool useMirror,torchOn;
uniform vec4 stepsInWater[6],emitters[15];
uniform float emitterGround[15];
/* MIRROR */

vec2 ringSlope(vec2 delta,float age,float scale){
  float r2=dot(delta,delta);
  if(r2>2.9||age<0.||age>2.24)return vec2(0.);
  float r=sqrt(r2);
  float q=r/(.57*scale)-age;
  if(q>.14||q<-.82)return vec2(0.);
  // A narrow capillary front leads a dispersive train of wider ripples.
  float a=smoothstep(0.,.038,age)*exp(-age*1.36)*smoothstep(0.,.016,r);
  float near=exp(-abs(q)*13.4)*sin(q*47.);
  float wake=exp(-abs(q+.113)*6.01)*sin(q*33.-.76);
  float tail=exp(-abs(q+.331)*6.74)*sin(q*25.+1.58);
  return delta/max(.0001,r)*a*(near+.751*wake+.316*tail);
}
vec2 impulses(vec2 p,bool pool){
  vec2 ring=vec2(0.);
  if(pool){
    for(int i=0;i<2;i++){
      if(levelY<=emitterGround[i])continue;
      vec4 d=emitters[i];
      float age=mod(time+d.w,d.z);
      ring+=ringSlope(p-d.xy,age,1.)*.117;
    }
  }else if(p.x>11.54){
    vec4 drop=emitters[2];
    if(levelY>emitterGround[2])ring+=ringSlope(p-drop.xy,mod(time+drop.w,drop.z),.93)*.083;
    if(p.x>15.762 && abs(p.y+8.527)<1.48){
      for(int i=3;i<15;i++){
        if(levelY<=emitterGround[i])continue;
        vec4 d=emitters[i];
        float t=mod(time+d.w,d.z);
        ring+=ringSlope(p-d.xy,t,.731)*.032;
        ring+=ringSlope(p-d.xy,t+d.z,.731)*.032;
      }
    }
  }
  for(int i=0;i<6;i++){
    vec4 foot=stepsInWater[i];
    float age=time-foot.w;
    if(age<.0||age>2.178||abs(foot.z-(pool?-1.62:0.))>.06)continue;
    ring+=ringSlope(p-foot.xy,age,1.387)*.19;
    ring+=ringSlope(p-foot.xy-vec2(.039,-.099),age-.076,1.185)*.113;
  }
  return ring;
}
vec2 project(vec3 q){
  vec4 c=rasterVP*vec4(q,1.);
  return c.xy/c.w*.5+.5;
}
vec3 bedRefraction(vec3 here,vec3 direction,vec3 original,float thick){
  // Trace from the air/water interface to the bottom. Reject samples crossing
  // a dry foreground edge, then correct once for a lower neighbouring joint.
  vec3 R=refract(direction,here,.750188);
  vec2 st=project(original+R*(thick*.001/max(.42,-R.y)));
  vec4 tap=textureLod(dryImage,st,0.);
  float d=-1.-tap.a;
  if(fineWater && d>.0){
    vec2 second=project(original+R*(clamp(d,.12,thick+3.5)*.001/max(.42,-R.y)));
    tap=textureLod(dryImage,mix(st,second,.68),0.);
  }
  float ok=1.-smoothstep(.466,.5,max(abs(st.x-.5),abs(st.y-.5)));
  ok*=smoothstep(.0,.27,-1.-tap.a);
  ok*=1.-smoothstep(3.1,7.2,abs(thick+1.+tap.a));
  return mix(textureLod(dryImage,uv,0.).rgb,tap.rgb,ok);
}
void main(){
  vec4 bottom=texelFetch(dryImage,ivec2(gl_FragCoord.xy),0);
  float mm=-1.-bottom.a;
  vec4 pt=invVP*vec4(uv*2.-1.,texelFetch(zBuffer,ivec2(gl_FragCoord.xy),0).r*2.-1.,1.);
  vec3 hit=pt.xyz/pt.w;
  vec2 dx=dFdx(hit.xz),dy=dFdy(hit.xz);
  vec2 edge=vec2(dFdx(mm),dFdy(mm));
  bool pool=hit.y<-.82;
  float plane=(pool?-1.62:0.)+levelY;
  if(bottom.a>=0.||hit.y>=eye.y-.001||eye.y<=plane){
    frag=vec4(bottom.rgb,0.);
    return;
  }
  vec3 incident=normalize(hit-eye);
  float t=(plane-eye.y)/min(incident.y,-.0001);
  vec3 p=eye+t*incident;
  vec2 xz=p.xz;
  float depth=max(.0,mm);
  float dist=length(eye-p);
  float area=max(length(dx),length(dy));
  float blend=smoothstep(-.133,.206,mm)*smoothstep(0.,.095,wetness);
  float ledge=exp(-depth*1.61);
  float footprint=1.-smoothstep(.012,.06,area);
  float det=dx.x*dy.y-dx.y*dy.x;
  vec2 bend=(edge.x*vec2(dy.y,-dy.x)+edge.y*vec2(-dx.y,dx.x))*sign(det)/max(abs(det),1.e-10);
  bend=bend*inversesqrt(2400.+dot(bend,bend));
  vec4 a=textureGrad(noiseTex,xz*.279+time*vec2(.0025,.00083),dx*.279,dy*.279);
  vec4 b=textureGrad(noiseTex,xz*.177-time*vec2(.0008,.0026),dx*.177,dy*.177);
  vec4 c=textureGrad(noiseTex,xz*.985+vec2(.002,.0008)*time,dx*.985,dy*.985);
  float slick=smoothstep(.476,.799,.4*a.r+.26*b.g+.21*c.r+.13*b.a);
  vec2 flow=vec2(a.b-b.r,b.b-a.r)*.00277+(c.gb-a.ga)*.00145;
  flow+=(vec2(sin(dot(xz,vec2(13.,7.))+time*1.47+a.r*4.),sin(dot(xz,vec2(-7.,19.))-time*1.666)))*.00081;
  vec2 ripple=impulses(xz,pool)*mix(.39,1.,footprint)*smoothstep(.05,1.05,depth);
  // The lobe widens where adjacent pixels see substantially different
  // normals across a ripple. This suppresses sparkling along its leading edge.
  vec2 normal=flow*(1.+1.141*slick+3.68*ledge)+ripple+.0432*bend*ledge*footprint;
  vec3 N=normalize(vec3(normal.x,1.,normal.y));
  float fres=fresnelWater(dot(-incident,N));
  float rough=.036+.036*slick+.018*a.a+.139*ledge+.011*(1.-footprint);
  float waveSlope=length(dFdx(ripple))+length(dFdy(ripple));
  rough=sqrt(rough*rough+min(.015,waveSlope*.417));
  vec3 refracted=bedRefraction(N,incident,p,depth);
  // Double passage through suspended sediment. At the shore a thin meniscus
  // remains over the exposed aggregate, picking up a small, rough highlight.
  float path=.001*depth*(1.27+1./max(.68,sqrt(1.-.563*(1.-incident.y*incident.y))));
  vec3 tau=exp(-vec3(18.1,11.4,8.3)*path*(.774+.71*slick));
  vec3 through=mix(vec3(.016,.026,.027),refracted,tau);
  vec3 layer=through;
  float reflectedWeight=0.,opticalPath=0.;
  if(useMirror){
    vec3 reflected=mirrorColor(p,-incident,N,rough,pool,opticalPath);
    // The film carries the sky and the window highlights in scene-linear HDR.
    vec3 luminous=reflected*vec3(1.071,1.097,1.132);
    float sheen=.012*(1.-ledge)*(.6+.4*slick);
    vec3 specular=luminous*(fres+sheen)*(1.-.134*ledge);
    layer=through*(1.-fres)+specular;
    reflectedWeight=blend*length(specular)/(.007+length(layer));
  }
  if(torchOn){
    float shine=pow(max(.0,dot(-incident,N)),295.);
    layer+=vec3(.88,.785,.671)*(shine*2.3/(1.+dist*dist));
  }
  // Resolve the motion of a window at its virtual position behind the
  // floor. During an impact the shape changes, so discard its stale history.
  float reactive=clamp(length(ripple)*38.+.166,0.,1.);
  float motion=reactive*blend;
  if(reactive<.312&&reflectedWeight>.51&&rough<.138)motion=-opticalPath;
  frag=vec4(mix(bottom.rgb,layer,blend),motion);
}
