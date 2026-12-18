// Measure the real flashlight-independent GLSL solar kernel on a controlled
// half-plane. All lengths are metres. Sampling 128 rows averages the jitter.
import {chromium} from 'playwright-core';
import {readFileSync} from 'node:fs';
import {SUN_RADIUS} from '../src/scene/daylight.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,
  args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=d3d11']});
const shader=readFileSync('src/shaders/solar-shadow.glsl','utf8');
try{
  const page=await browser.newPage({offline:true});
  const table=await page.evaluate(({shader,radius})=>{
    const canvas=document.createElement('canvas');
    const W=640,H=128;
    canvas.width=W;canvas.height=H;
    const gl=canvas.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true});
    if(!gl)throw Error('WebGL 2 required');
    const prog=gl.createProgram();
    function compile(type,text){
      const s=gl.createShader(type);gl.shaderSource(s,'#version 300 es\n'+text);
      gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(prog,s);
    }
    compile(gl.VERTEX_SHADER,`
      void main(){
        vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
        gl_Position=vec4(p*2.-1.,0.,1.);
      }`);
    // The light looks down the +X axis, with Z increasing to its right.
    compile(gl.FRAGMENT_SHADER,`
      precision highp float;
      uniform sampler2D shadowMap;
      uniform vec4 solarScale,pane;
      uniform vec3 sun;
      uniform mat4 lightVP;
      uniform float tilt;
      out vec4 color;
      ${shader}
      void main(){
        float z=(gl_FragCoord.x-${W/2}.)*.0005;
        vec3 p=vec3(z*tilt,0.,z);
        float lit=visibility(p,normalize(vec3(-1.,0.,tilt)),false);
        color=vec4(lit,lit,lit,1.);
      }`);
    gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const at=k=>gl.getUniformLocation(prog,k);
    gl.uniform3f(at('sun'),-1,0,0);
    gl.uniform3f(at('solarRight'),0,0,1);
    gl.uniform3f(at('solarUp'),0,1,0);
    gl.uniform4f(at('pane'),-13,1/32,1/8,12);
    gl.uniform1f(at('jitter'),.219);
    const n=256,m=96,range=88;
    const map=new Float32Array(n*m);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    const pixels=new Uint8Array(4*W*H), rows=[];
    function run(separation,slope,quality,pitch){
      gl.uniform1i(at('shadowQuality'),quality);
      gl.uniform1f(at('tilt'),slope);
      gl.uniform4f(at('solarScale'),pitch,pitch,range,radius);
      gl.uniformMatrix4fv(at('lightVP'),false,new Float32Array([
        0,0,2/range,0, 0,2/(m*pitch),0,0, 2/(n*pitch),0,0,0, 0,0,0,1]));
      for(let j=0;j<m;j++)for(let i=0;i<n;i++){
        const along=(i+.5-n/2)*pitch*slope;
        map[j*n+i]=.5+(along-(i<n/2?separation:0))/range;
      }
      gl.texImage2D(gl.TEXTURE_2D,0,gl.R32F,n,m,0,gl.RED,gl.FLOAT,map);
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      if(gl.getError())throw Error('Readback failed');
      const curve=Array.from({length:W},(_,i)=>{
        let sum=0;
        for(let j=0;j<H;j++)sum+=pixels[4*(j*W+i)];
        return sum/(255*H);
      });
      const average=(i,n)=>curve.slice(i,i+n).reduce((a,b)=>a+b,0)/n;
      const edge=q=>curve.findIndex(x=>x>=q);
      const width=(edge(.9)-edge(.1))*.5;
      const offset=(edge(.5)-W/2)*.5;
      const acne=1-Math.min(...curve);
      rows.push({quality,separation,slope,pitch,width,offset,acne,
        dark:average(0,40),clear:average(W-40,40)});
    }
    for(const quality of [0,1,2,3]){
      const pitch=quality===0?.0135:.0051;
      for(const slope of [0,.84,3.21,8.])run(0,slope,quality,pitch);
      for(const distance of [.08,.5,3,6,12,18])run(distance,0,quality,pitch);
      run(9,3.21,quality,pitch);
    }
    return rows;
  },{shader,radius:SUN_RADIUS});
  for(let q=0;q<=3;q++){
    const rows=table.filter(r=>r.quality===q);
    const edge=rows.filter(r=>r.separation>0);
    const width=d=>edge.find(r=>r.separation===d).width;
    const acne=Math.max(...rows.filter(r=>r.separation===0).map(r=>r.acne));
    console.log({quality:q,widthsMm:edge.map(r=>r.width),offsetMm:edge.map(r=>r.offset),acne});
    assert.ok(acne<.01,'False shadows on tilted receivers');
    for(const row of edge){
      assert.ok(row.clear>.99&&row.dark<.01,'Lost full shadow or unobstructed light');
      assert.ok(Math.abs(row.offset)<.7+row.pitch*1000,'Detached shadow edge');
    }
    assert.ok(width(.08)<1.9*edge[0].pitch*1000,'Contact too soft');
    assert.ok(width(12)>width(6)&&width(6)>width(.08),'Penumbra must broaden with distance');
    if(q>0)for(const d of [3,6,12,18]){
      // The analytic 10–90% interval for an unclipped uniform solar disc
      // is 1.3741 radii wide. Allow for quantisation and sample variance.
      const predicted=d*SUN_RADIUS*1374.1;
      assert.ok(Math.abs(width(d)-predicted)<5+.17*predicted,'Penumbra disagrees with disc');
    }
  }
}finally{await browser.close()}
