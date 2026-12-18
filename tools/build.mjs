import {build} from 'esbuild';
import { readFileSync,writeFileSync,statSync } from 'node:fs';
import { createHash } from 'node:crypto';
const web=process.argv[2]==='--pages';
const url=path=>'./'+path+'?v='+createHash('sha256').update(readFileSync(path)).digest('hex').slice(0,12);
const photo=(path,type='jpeg')=>web?url(path):'data:image/'+type+';base64,'+base64(path);
const scans=['worn_mossy_plasterwall','rough_plaster_broken','rusty_metal_04','concrete_floor_damaged_01','weathered_brown_planks','dry_decay_leaves'];
const get=(p)=>readFileSync(p,'utf8');
const base64=p=>readFileSync(p).toString('base64');
const bake=JSON.parse(get('assets/bake.json'));
const packed=(set,names)=>names.map(asset=>['color.webp','normal.jpg','har.jpg'].map(kind=>
  photo('assets/'+set+'/'+asset+'_'+kind,kind.endsWith('webp')?'webp':'jpeg')));
const media={
  bake, light:web?url('assets/irradiance.bin'):base64('assets/irradiance.bin'),
  mural:photo('assets/art/freestyle.png','png'),
  walls:packed('walls',['cracked_concrete_wall','damaged_plaster','peeling_painted_wall']),
  floors:packed('floors',['worn_concrete_floor','rubble','old_mosaic_floor']),
  images:['Diffuse','nor_gl'].flatMap(kind=>scans.map(s=>photo('assets/'+s+'_'+kind+'.jpg')))
};
const result=await build({
  entryPoints:['src/main.mjs'],platform:'browser',format:'iife',target:['es2022'],
  bundle:true,write:false,minify:true,legalComments:'none',charset:'utf8',
  loader:{'.glsl':'text'},
  plugins:[{name:'embed-media',setup(b){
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
  page=page.replace('</head>',`<meta property="og:title" content="해무 수영장 · HAEMU">
  <meta property="og:description" content="오후의 실내 수영장을 직접 걸어 보는 WebGL 2 조명 연구">
  <meta property="og:image" content="https://onlywant-ai.github.io/haemu-baths/preview/entrance.jpg">
  <style>
    #loading{background:linear-gradient(#101c1dde,#101917f5),url("${url(cover.path)}") center/cover}
    #loading a{color:#c7d0c7;text-decoration:underline;text-underline-offset:4px;font-size:13px;padding:8px}
  </style></head>`).replace('<div class="loadline"></div>',`<div class="loadline"></div>
  <div><a href="./study/index.html">제작 과정</a> <a href="./preview/haemu-32s.mp4">32초 영상</a></div>`);
}
writeFileSync(output,page+'\n<!--\n'+notices+'\n-->\n');
console.log((web?'Web build: ':'Offline build: ')+output+' ('+(statSync(output).size/1048576).toFixed(2)+' MiB)');
