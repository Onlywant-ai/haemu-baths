// All inputs are our own captures. Put the alternatives in one video frame
// so decoding, scrubbing and pausing cannot move one clock ahead of another.
import {execFileSync} from 'node:child_process';
import {mkdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
const walkOnly=process.argv[2]==='--walk-only';
const inputs=process.argv.slice(walkOnly?3:2);
const [currentWalk='preview/classic-18s.mp4',previousWalk='preview/bodycam-18s.mp4',initialLight,currentLight,previousTour,hall]=inputs;
const adjustedWalk=inputs[walkOnly?2:6]??'preview/run-18s.mp4';
const adjustedClassic=inputs[walkOnly?3:7]??'preview/tempo-18s.mp4';
if(!walkOnly&&!hall)throw Error('Expected the two original 18 s walks, the 1.0, 1.1, 1.2.2 and stage-hall tours, then the new run.');
const dst=process.env.HAEMU_PREVIEW_DIR||'preview';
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
// Both sprint comparisons use frames 450 to 749 from the same route.
pack('run',[previousWalk,adjustedWalk],60,1080,1280,720,'vstack',450,750);
pack('run-a',[currentWalk,adjustedClassic],60,1080,1280,720,'vstack',450,750);
pack('walk',[adjustedClassic,adjustedWalk],60,1080,1280,720,'vstack');
if(!walkOnly)pack('hall',[initialLight,currentLight,previousTour,hall],30,960,960,540,'xstack=inputs=4:layout=0_0|w0_0|0_h0|w0_h0');
