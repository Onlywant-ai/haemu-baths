import {build} from 'esbuild';
import { readFileSync,writeFileSync,statSync } from 'node:fs';
import { createHash } from 'node:crypto';
const web=process.argv[2]==='--pages';
const url=path=>'./'+path+'?v='+createHash('sha256').update(readFileSync(path)).digest('hex').slice(0,12);
const photo=(path,type='jpeg')=>web?url(path):'data:image/'+type+';base64,'+base64(path);
const scans=['worn_mossy_plasterwall','rough_plaster_broken','rusty_metal_04','concrete_floor_damaged_01','weathered_brown_planks','dry_decay_leaves'];
// Git, the source kit and editors can use different line endings. Normalize
// the text embedded verbatim, including shader strings and the MIT notice.
const get=p=>readFileSync(p,'utf8').replace(/\r\n?/g,'\n');
const base64=p=>readFileSync(p).toString('base64');
const bake=JSON.parse(get('assets/bake.json'));
const packed=(set,names)=>names.map(asset=>['color.webp','normal.jpg','har.jpg'].map(kind=>
  photo('assets/'+set+'/'+asset+'_'+kind,kind.endsWith('webp')?'webp':'jpeg')));
const media={
  firstBake:JSON.parse(get('assets/first-light.json')),
  firstLight:web?url('assets/first-light.bin'):base64('assets/first-light.bin'),
  bake, light:web?url('assets/irradiance.bin'):base64('assets/irradiance.bin'),
  mural:photo('assets/art/freestyle.png','png'),
  walls:packed('walls',['cracked_concrete_wall','damaged_plaster','peeling_painted_wall']),
  floors:packed('floors',['worn_concrete_floor','rubble','old_mosaic_floor']),
  images:['Diffuse','nor_gl'].flatMap(kind=>scans.map(s=>photo('assets/'+s+'_'+kind+'.jpg')))
};
const result=await build({
  entryPoints:['src/main.mjs'],platform:'browser',format:'iife',target:['es2022'],
  bundle:true,write:false,minify:true,legalComments:'none',charset:'utf8',
  plugins:[{name:'embed-media',setup(b){
    b.onLoad({filter:/\.glsl$/},({path})=>({contents:get(path),loader:'text'}));
    b.onResolve({filter:/^virtual:media$/},()=>({path:'media',namespace:'media'}));
    b.onLoad({filter:/.*/,namespace:'media'},()=>({contents:JSON.stringify(media),loader:'json'}));
  }}]
});
const js=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
let page=get('src/page.html').replace('/* STYLES */',()=>get('src/styles.css')).replace('/* APPLICATION */',()=>js);
const notices=get('node_modules/three/LICENSE').replaceAll('--','–');
const output=web?(process.argv[3]||'web.html'):(process.argv[2]||'index.html');
if(web){
  const cover=JSON.parse(get('study/cover.json'));
  page=page.replace('<!-- COMPARISON -->','<a id="sideBySide" href="./preview/compare.html?view=walk&amp;t=2.27&amp;v=132" aria-label="카메라와 햇빛 나란히 비교" title="카메라와 햇빛 나란히 비교">나란히 ↗</a>');
  page=page.replace('</head>',`<meta property="og:title" content="해무 수영장 · HAEMU">
  <meta property="og:description" content="오후의 실내 수영장을 직접 걸어 보는 WebGL 2 조명 연구">
  <meta property="og:image" content="https://onlywant-ai.github.io/haemu-baths/preview/afternoon.jpg">
  <style>
    #loading{background:linear-gradient(#101c1dde,#101917f5),url("${url(cover.path)}") center/cover}
    #process{pointer-events:auto;display:flex;align-items:center;justify-content:center;gap:9px;left:clamp(26px,3.5vw,72px);top:max(26px,4.1vh,env(safe-area-inset-top));width:auto;padding:0 17px;border-radius:24px;font-size:14px;text-decoration:none;color:var(--paper)}
    #sideBySide{color:#f5dec0;text-decoration:none;padding:8px 9px 8px 12px;border-left:1px solid #fff3}
    #sideBySide:hover,#sideBySide:focus-visible{color:#fff;text-decoration:underline;text-underline-offset:4px}
    @media(max-width:700px){#sideBySide{padding:7px 5px 7px 8px}}
    @media(max-width:387px){#versions button{padding-inline:6px}#versions{gap:4px;font-size:12px}#versions span{margin-inline:3px}}
    #process svg{width:18px;height:18px}
    #process:focus-visible{outline:2px solid #ffdc97;outline-offset:4px}
    @media(max-width:700px){#process{left:20px;top:max(19px,env(safe-area-inset-top));padding:0 14px;font-size:13px}}
    @media(max-width:437px){#process span{display:none}#process{width:40px;padding:0}}
    @media(max-width:363px){#compare span{display:none}#compare{width:40px;padding:0}}
    @media(max-height:530px) and (orientation:landscape){#process{height:37px;top:max(15px,env(safe-area-inset-top))}}
    #loading a{color:#c7d0c7;text-decoration:underline;text-underline-offset:4px;font-size:13px;padding:8px}
  </style></head>`).replace('<nav id="tools"',`<a id="process" class="front round" href="./study/index.html" aria-label="제작 과정" title="제작 과정">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1Zm0 0v14"/></svg><span>제작 과정</span>
  </a>
  <nav id="tools"`).replace('<div class="loadline"></div>',`<div class="loadline"></div>
  <div><a href="./study/index.html">제작 과정</a> <a href="./preview/haemu-32s.mp4">32초 영상</a></div>`);
}
writeFileSync(output,page+'\n<!--\n'+notices+'\n-->\n');
console.log((web?'Web build: ':'Offline build: ')+output+' ('+(statSync(output).size/1048576).toFixed(2)+' MiB)');
