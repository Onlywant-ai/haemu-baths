import {build} from 'esbuild';
import { readFileSync,writeFileSync,statSync } from 'node:fs';
const scans=['worn_mossy_plasterwall','rough_plaster_broken','rusty_metal_04','concrete_floor_damaged_01','weathered_brown_planks','dry_decay_leaves'];
const get=(p)=>readFileSync(p,'utf8');
const base64=p=>readFileSync(p).toString('base64');
const bake=JSON.parse(get('assets/bake.json'));
const packed=(set,names)=>names.map(asset=>['color.webp','normal.jpg','har.jpg'].map(kind=>
  'data:image/'+(kind.endsWith('webp')?'webp':'jpeg')+';base64,'+base64('assets/'+set+'/'+asset+'_'+kind)));
const media={
  bake, light:base64('assets/irradiance.bin'),
  mural:'data:image/png;base64,'+base64('assets/art/freestyle.png'),
  walls:packed('walls',['cracked_concrete_wall','damaged_plaster','peeling_painted_wall']),
  floors:packed('floors',['worn_concrete_floor','rubble','old_mosaic_floor']),
  images:['Diffuse','nor_gl'].flatMap(kind=>scans.map(s=>'data:image/jpeg;base64,'+base64('assets/'+s+'_'+kind+'.jpg')))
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
const page=get('src/page.html').replace('/* STYLES */',()=>get('src/styles.css')).replace('/* APPLICATION */',()=>js);
const notices=get('node_modules/three/LICENSE').replaceAll('--','–');
const output=process.argv[2]||'index.html';
writeFileSync(output,page+'\n<!--\n'+notices+'\n-->\n');
console.log('Offline build: '+output+' ('+(statSync(output).size/1048576).toFixed(2)+' MiB)');
