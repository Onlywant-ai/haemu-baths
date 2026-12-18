// Optional offline conversion of Poly Haven's CC0 data maps to runtime assets.
// node tools/pack-walls.mjs <directory containing the original 2k JPEG maps>
// Pass "floors" as the second argument to pack only the three floor scans.
// Accept either Poly Haven's standard filenames or <asset>_<API channel>_2k.jpg.
import {join} from 'node:path';
import {mkdirSync,existsSync,statSync} from 'node:fs';
import {spawnSync} from 'node:child_process';

const root=process.argv[2];
if(!root)throw Error('Pass the local directory containing the CC0 scans');
const size=2048,n=size*size;
const channels={Diffuse:'diff',nor_gl:'nor_gl',Displacement:'disp',Rough:'rough',AO:'ao'};
const pipe=(args,input)=>{
  const r=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-threads','3',...args],
    {input,maxBuffer:24*1024*1024});
  if(r.error || r.status!==0)throw r.error||new Error(r.stderr.toString());
  return r.stdout;
};
const floors=process.argv[3]==='floors';
const out=floors?'assets/floors':'assets/walls';
mkdirSync(out,{recursive:true});
for(const asset of floors?['worn_concrete_floor','rubble','old_mosaic_floor']:
                          ['cracked_concrete_wall','damaged_plaster','peeling_painted_wall']){
  const input=k=>{
    const paths=[channels[k],k].map(kind=>join(root,asset+'_'+kind+'_2k.jpg'));
    const file=paths.find(p=>existsSync(p));
    if(!file)throw Error('Missing '+paths[0]);
    return ['-i',file];
  };
  const path=(suffix)=>join(out,asset+'_'+suffix);
  const gray=k=>{
    const bytes=pipe([...input(k),'-frames:v','1','-pix_fmt','gray','-f','rawvideo','pipe:1']);
    if(bytes.length!==n)throw Error('Expected a 2048 by 2048 '+k+' map');
    return bytes;
  };
  // Full chroma resolution on the non-color channels keeps sub-millimeter edges registered.
  const jpeg=['-frames:v','1','-c:v','mjpeg','-pix_fmt','yuvj444p','-q:v','2'];
  pipe([...input('Diffuse'),'-frames:v','1','-c:v','libwebp','-quality','94','-compression_level','5',path('color.webp')]);
  pipe([...input('nor_gl'),...jpeg,path('normal.jpg')]);
  const height=gray('Displacement'),ao=gray('AO'),rough=gray('Rough');
  const map=Buffer.alloc(n*3);
  for(let i=0;i<n;i++){
    map[3*i]=height[i];
    map[3*i+1]=ao[i];
    map[3*i+2]=rough[i];
  }
  pipe(['-f','rawvideo','-pixel_format','rgb24','-s',size+'x'+size,'-i','pipe:0',...jpeg,path('har.jpg')],map);
  console.log(asset,['color.webp','normal.jpg','har.jpg'].map(k=>statSync(path(k)).size));
}
