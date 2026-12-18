// All inputs are our own captures. Put the alternatives in one video frame
// so decoding, scrubbing and pausing cannot move one clock ahead of another.
import {execFileSync} from 'node:child_process';
import {mkdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
// Historical camera reels are export-only. The viewer uses the unmodified
// single-camera films plus three synchronized captures of the building.
const archive=process.argv[2]==='--walk-only',inputs=process.argv.slice(archive?3:2);
const dst=process.env.HAEMU_PREVIEW_DIR||(archive?'.work/film-archive':'preview');

mkdirSync(dst,{recursive:true});
function pack(name,films,fps,count,w,h,stack,first=0,end=count){
  const output=join(dst,'compare-'+name+'.mp4');
  for(const file of films){
    const {streams:[stream]}=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0','-of','json',
      '-show_entries','stream=width,height,nb_frames,avg_frame_rate',file]));
    if(stream.width!==1920||stream.height!==1080||+stream.nb_frames!==count||stream.avg_frame_rate!==fps+'/1')
      throw Error('Unexpected dimensions or timing '+file);
  }
  const trim=first||end!==count?'trim=start_frame='+first+':end_frame='+end+',':'';
  const parts=films.map((_,n)=>'['+n+':v]'+trim+'scale='+w+':'+h+':flags=lanczos,setsar=1,setpts=PTS-STARTPTS[v'+n+'];');
  const filter=parts.join('')+films.map((_,n)=>'[v'+n+']').join('')+stack+'[out]';
  execFileSync('ffmpeg',['-v','error','-y',...films.flatMap(s=>['-i',s]),'-filter_complex',filter,
    '-map','[out]','-an','-pix_fmt','yuv420p','-c:v','libx264','-preset','medium','-threads','9',
    '-crf',fps===30?'23':'20','-g',String(fps/2),'-sc_threshold','0','-colorspace','bt709','-color_primaries','bt709',
    '-color_trc','bt709','-movflags','+faststart',output],{stdio:'inherit'});
  execFileSync('ffmpeg',['-v','error','-y','-i',output,'-frames:v','1','-q:v','2',join(dst,'compare-'+name+'.jpg')]);
  console.log(output,(end-first)+' frames, '+Math.round(statSync(output).size/1024)+' KiB');
}
if(archive){
  const [a='preview/classic-18s.mp4',b='preview/bodycam-18s.mp4',
    side='preview/run-18s.mp4',tempo='preview/tempo-18s.mp4']=inputs;
  pack('run',[b,side],60,1080,1280,720,'vstack',450,750);
  pack('run-a',[a,tempo],60,1080,1280,720,'vstack',450,750);
  pack('walk',[tempo,side],60,1080,1280,720,'vstack');
}else{
  if(inputs.length!==3)throw Error('Supply the 1.0.0, 1.1.1 and stage-hall 32 s films, in order.');
  pack('hall',inputs,30,960,960,540,'vstack=inputs=3');
}
