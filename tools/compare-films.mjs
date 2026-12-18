// All inputs are our own captures. Put the alternatives in one video frame
// so decoding, scrubbing and pausing cannot move one clock ahead of another.
import {execFileSync} from 'node:child_process';
import {mkdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
const [currentWalk,previousWalk,initialLight,currentLight,previousTour,hall]=process.argv.slice(2);
if(!hall)throw Error('Expected the two 18 s walks followed by the 1.0, 1.1, 1.2.2 and stage-hall tours.');
const dst=process.env.HAEMU_PREVIEW_DIR||'preview';
mkdirSync(dst,{recursive:true});
function pack(name,films,fps,count,w,h,stack){
  const output=join(dst,'compare-'+name+'.mp4');
  for(const file of films){
    const {streams:[stream]}=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0','-of','json',
      '-show_entries','stream=width,height,nb_frames,avg_frame_rate',file]));
    if(stream.width!==1920||stream.height!==1080||+stream.nb_frames!==count||stream.avg_frame_rate!==fps+'/1')
      throw Error('Unexpected dimensions or timing '+file);
  }
  const parts=films.map((_,n)=>'['+n+':v]scale='+w+':'+h+':flags=lanczos,setsar=1,setpts=PTS-STARTPTS[v'+n+'];');
  const filter=parts.join('')+films.map((_,n)=>'[v'+n+']').join('')+stack+'[out]';
  execFileSync('ffmpeg',['-v','error','-y',...films.flatMap(s=>['-i',s]),'-filter_complex',filter,
    '-map','[out]','-an','-pix_fmt','yuv420p','-c:v','libx264','-preset','medium','-threads','9',
    '-crf',fps===30?'23':'20','-g',String(fps/2),'-sc_threshold','0','-colorspace','bt709','-color_primaries','bt709',
    '-color_trc','bt709','-movflags','+faststart',output],{stdio:'inherit'});
  execFileSync('ffmpeg',['-v','error','-y','-i',output,'-frames:v','1','-q:v','2',join(dst,'compare-'+name+'.jpg')]);
  console.log(output,count+' frames, '+Math.round(statSync(output).size/1024)+' KiB');
}
pack('walk',[currentWalk,previousWalk],60,1080,1280,720,'vstack');
pack('hall',[initialLight,currentLight,previousTour,hall],30,960,960,540,'xstack=inputs=4:layout=0_0|w0_0|0_h0|w0_h0');
