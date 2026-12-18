// On the web, fetch only the selected pair. The Kit keeps one HTML per review.
import {readFileSync,writeFileSync,mkdirSync,existsSync,copyFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
const web=process.argv[2]||'.work/preview';
mkdirSync(web,{recursive:true});
for(const name of ['camera.html','camera.css','camera.js','camera-data.js','camera-tracks.mp4',
  'compare.html','compare.js','compare.css','compare-run.mp4','compare-run.jpg','compare-run-a.mp4','compare-run-a.jpg','compare-walk.mp4','compare-hall.mp4','compare-walk.jpg','compare-hall.jpg']){
  copyFileSync(join('preview',name),join(web,name));
}
for(const set of ['walls','floors','sun']){
  const src='preview/'+set+'.html';
  if(!existsSync(src))continue;
  const html=readFileSync(src,'utf8').replace(/(<script id="dataset" type="application\/json">)([\s\S]+?)(<\/script>)/,
    (_,open,json,close)=>{
      const data=JSON.parse(json);
      for(const series of ['before','after','shadow','air']){
        if(!data[series])continue;
        data[series]=data[series].map((uri,i)=>{
          if(!uri.startsWith('data:'))uri='data:image/webp;base64,'+readFileSync('preview/'+uri.split('?')[0]).toString('base64');
          const path=set+'/'+series+'-'+(i+1)+'.webp';
          const bytes=Buffer.from(uri.split(',')[1],'base64');
          if(bytes.toString('ascii',8,12)!=='WEBP')throw Error(path);
          mkdirSync(join(web,set),{recursive:true});
          writeFileSync(join(web,path),bytes);
          return path+'?v='+createHash('sha256').update(bytes).digest('hex').slice(0,12);
        });
      }
      console.log(set,data.before.length+' pairs');
      return open+JSON.stringify(data)+close;
    });
  writeFileSync(join(web,set+'.html'),html);
}
