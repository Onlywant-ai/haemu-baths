// Original, painted-in-place marks for Haemu. Render once at startup, then
// weather the pigment in material space, below the surface lighting.
import {randomSource,tau} from './mesh.mjs';

export function wallPaint(){
  const w=1024,h=512,layers=15;
  const pixels=new Uint8Array(w*h*layers*4);
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  const g=c.getContext('2d',{willReadFrequently:true}),r=randomSource(79791);
  const oil='#121d1e',carbon='#171415',oxide='#b3311f',lime='#efd9a7',petrol='#256362';
  function layer(id,paint){
    g.clearRect(0,0,w,h);g.save();g.lineJoin='round';g.lineCap='round';
    paint();
    g.restore();
    const data=g.getImageData(0,0,w,h).data;
    // Premultiply before mip generation to keep the spray soft at a distance.
    const start=id*w*h*4;
    for(let i=0;i<data.length;i+=4){
      const a=data[i+3]/255;
      for(let j=0;j<3;j++)pixels[start+i+j]=Math.round(data[i+j]*a);
      pixels[start+i+3]=data[i+3];
    }
  }
  function stroke(s,color,width=0,opacity=1,mist=0){
    const p=new Path2D(s);
    g.save();
    g.strokeStyle=g.fillStyle=color;
    g.lineWidth=width;g.globalAlpha=opacity;
    if(mist){g.shadowBlur=mist;g.shadowColor=color;}
    if(width)g.stroke(p);else g.fill(p);
    g.restore();
  }
  function spray(s,col,width,alpha=1){
    stroke(s,col,width+7,alpha*.155,width*.93);
    stroke(s,col,width,alpha,4);
    // Separate tails from the dense center of each pass.
    g.save();g.translate(1.4,-2.1);stroke(s,col,width*.79,alpha*.412);g.restore();
  }
  function run(x,y,length,color,thickness=2){
    const end=x+r(-3,3);
    stroke('M'+x+' '+y+'q-2 '+length*.42+' '+(end-x)+' '+length,color,thickness,.82,1.2);
    g.save();g.fillStyle=color;g.globalAlpha=.86;
    g.beginPath();g.ellipse(end,y+length,thickness*.76,thickness*1.34,0,0,tau);g.fill();g.restore();
  }
  function drops(points,color){
    for(const [x,y,d] of points){
      run(x,y,d,color,r(1.2,3.9));
      if(r()<.7)run(x+r(2,12),y-1,d*r(.17,.62),color,r(.8,1.8));
    }
  }
  function dust(points,color,amount=120){
    g.save();g.fillStyle=color;
    for(const [x,y] of points)for(let i=0;i<amount;i++){
      const angle=r(0,tau),radius=r()**2*96,sz=r(.65,3.7);
      g.globalAlpha=r(.15,.69);
      g.fillRect(x+Math.cos(angle)*radius,y+Math.sin(angle)*radius,sz,sz);
    }
    g.restore();
  }
  layer(0,()=>{
    // 해무, painted quickly with the can still moving between strokes.
    const title='M210 86 Q239 87 292 65 M94 172 Q194 116 369 114 M267 193 C164 132 81 321 202 308 C302 299 366 165 231 184 Q165 192 140 257 M397 89 L309 376 M363 245 L479 178 M499 57 Q464 144 409 384 M581 112 L547 240 L758 205 L821 75 L564 123 M484 320 Q714 245 919 244 M670 274 L608 421';
    g.save();g.translate(23,23);g.transform(1,-.054,0,1,0,0);
    spray('M77 362 Q297 364 765 230 Q481 367 249 413 Q560 294 933 333',oxide,14,.73);
    spray(title,carbon,27,.936);
    stroke('M376 103 L424 44 L324 366 L330 286Z M479 65 L527 29 L432 360 L414 415 L430 311Z M599 420 L663 271 L701 263Z',oil,0,.94);
    spray('M741 374 Q784 316 783 374 Q787 316 836 347 M806 306 L818 312 M860 320 Q910 280 944 310 M104 222 L78 260',oil,9);
    drops([[165,305,55],[252,280,78],[317,355,64],[586,215,47],[768,202,74],[609,411,39],[535,307,25]],oil);
    dust([[192,303],[324,282],[509,89],[748,192]],oil);
    g.restore();
  });
  layer(1,()=>{
    // A rust-red marker left near the return duct.
    g.transform(1,-.102,-.095,1,51,45);
    spray('M89 238 Q251 99 306 163 C371 250 224 295 175 251 C135 194 283 146 290 275 Q307 391 189 369 Q110 337 191 294 L450 186 L351 343 L370 164 C402 266 419 346 471 315 Q543 267 472 150 M280 254 L628 208 M495 325 C680 288 691 238 621 195 C548 158 485 345 677 345 Q715 345 764 312 M702 266 Q855 151 794 120 Q741 114 678 255 L800 331 Q862 353 938 291',oxide,16,.97);
    spray('M116 383 Q392 286 927 386 Q469 362 367 406 M793 176 L834 227 M836 176 L790 230 M196 110 L230 81 L239 117 L322 76',oxide,10,.95);
    drops([[123,225,109],[324,238,74],[458,199,31],[612,328,120],[785,330,72]],oxide);
    dust([[213,191],[456,309],[632,318]],oxide);
  });
  layer(2,()=>{
    // Chalk fish, a second hand has drawn the spine over a faded outline.
    const fish='M296 238 Q448 89 698 213 C792 226 888 303 926 327 Q688 441 492 354 Q411 336 296 238 L109 333 Q181 182 157 87 Z';
    spray(fish,petrol,35,.58);
    spray('M171 113 L256 232 L104 318 M306 243 L782 308 M392 242 L467 176 M395 258 L445 335 M487 258 L552 165 M483 264 L547 362 M561 276 L634 189 M563 283 L626 361 M654 292 L706 210 M653 301 L689 355',oil,19,.98);
    const head='M734 229 Q845 217 954 331 Q888 374 734 367 C766 314 758 290 734 229Z';
    stroke(head,lime,0,.63);spray(head,carbon,13);
    spray('M793 264 L840 310 M846 263 L790 298 M926 328 L874 322',oxide,13);
    spray('M203 162 Q118 112 126 68 M872 156 Q823 118 803 178 Q773 131 737 132 M697 87 Q725 71 750 102 Q751 80 792 78',carbon,8,.9);
    drops([[160,302,61],[394,254,51],[822,310,36],[609,270,41],[705,333,73]],carbon);
    dust([[107,318],[292,234],[820,279],[936,321]],carbon);
  });
  layer(3,()=>{
    const breaker='M94 337 L189 161 L224 229 L379 91 L355 220 Q475 128 533 148 L473 227 L716 91 L613 241 Q770 129 886 113 L788 242 L949 200 L811 329 L702 362 L737 296 L540 402 L561 310 L344 405 L380 307 L185 420 L257 301 Z';
    const crest='M54 298 Q352 37 596 102 Q415 109 270 232 Q516 118 765 161 Q527 214 404 312 Q652 209 946 207';
    g.save();g.translate(11,23);spray(breaker,oxide,37,.87);g.restore();
    stroke(breaker,petrol,0,.94);spray(breaker,oil,18,.97);
    spray('M131 283 L204 220 M238 256 L329 170 M602 240 L718 98 M673 226 Q827 122 867 134 M815 323 L911 229',lime,9,.8);
    spray(crest,carbon,33,.944);spray(crest,lime,17,.964);
    spray('M109 378 Q438 325 807 284 M562 428 Q775 306 938 330',oil,9);
    drops([[102,314,104],[227,346,94],[743,327,108],[530,381,71]],oxide);
    dust([[151,256],[753,300],[901,275]],oil);
  });
  layer(4,()=>{
    spray('M71 282 C37 166 506 79 491 171 C470 295 197 391 159 311 Q128 224 343 132 L342 382 L229 185 L167 390 L263 122 Q345 138 423 281 Q540 534 560 136 C649 131 519 428 434 389 C403 311 652 77 748 171 Q765 199 539 302 Q728 244 807 282 L692 378 Q814 342 907 240 M218 331 L770 262 M730 194 L765 93 L816 260 L935 137 L820 372',oil,18,.859);
    spray('M129 141 Q404 19 390 150 M125 416 Q605 296 908 376 L821 409 M925 119 L866 91 M864 159 L887 55',carbon,8,.913);
    drops([[133,224,141],[276,309,64],[471,309,71],[737,308,120],[818,360,70]],oil);
    dust([[126,219],[293,171],[506,327],[862,117]],oil);
  });
  layer(5,()=>{
    spray('M138 314 Q514 174 898 159 M184 355 Q288 325 619 315 L435 369 M744 336 L897 258 L802 225 M850 113 L889 75 L919 132',petrol,18,.71);
    spray('M148 182 C203 24 368 154 245 242 Q100 331 120 212 Q147 139 221 273 C366 466 284 76 447 147 L349 371 L454 252 L470 327 C491 343 625 320 572 198 C542 126 457 258 607 284 Q721 303 690 392 Q795 222 735 138 L631 351 L782 249 L744 348 Q823 347 886 233 M209 385 C301 354 536 345 597 414 M843 301 L948 299 L868 365',carbon,13,.94);
    spray('M577 97 L611 48 L647 87 L686 44 L723 88 L757 55 M581 113 Q619 103 736 113',oxide,12,.922);
    drops([[289,300,98],[480,319,72],[744,337,75]],carbon);
    dust([[167,214],[295,249],[496,320],[829,302]],carbon);
  });
  layer(6,()=>{
    // Stencilled directions remaining on the stair landing.
    const st='#773127';
    g.fillStyle=st;
    g.font='900 266px "Bahnschrift","Arial Black",sans-serif';
    g.textAlign='right';g.fillText('2F',925,286);
    stroke('M490 108 L119 218 L490 325 L490 262 L578 262 L578 173 L490 173 Z',st);
    g.font='900 82px "Malgun Gothic",sans-serif';
    g.fillText('탈  의  실',908,389);
    g.globalCompositeOperation='destination-out';
    for(const x of [302,685,843])g.fillRect(x,61,8,268);
    for(let i=0;i<3250;i++)g.fillRect(r(119,937),r(68,420),r(1,7),r(1,4));
  });
  // Thin fractured edges are a separate mask so a crack can cross many tiles
  // and can open through a sprayed mark without lighting either one twice.
  for(let j=0;j<2;j++)layer(7+j,()=>{
    function fault(x,y,angle,length,width,branches) {
      const segments=Math.ceil(length/6);
      let heading=angle;
      for(let k=0;k<segments;k++){
        heading+=r(-.414,.414)+(angle-heading)*.179;
        const t=heading+r(-.434,.434);
        const d=r(3,10),a=x+Math.cos(t)*d,b=y+Math.sin(t)*d;
        const f=1-k/segments;
        const str='M'+x+' '+y+'L'+a+' '+b;
        const size=Math.max(.5,width*(.23+.77*f)*r(.66,1.34));
        stroke(str,'#ffffff',size+.12,.96);
        if(branches && r()<.052)fault(x,y,heading+(r()<.5?-1:1)*r(.53,1.59),length*r(.11,.41),size*.51,branches-1);
        x=a;y=b;
      }
    }
    if(!j){
      fault(283,222,.14,582,4.16,2);fault(282,222,2.49,255,3.43,2);
      fault(282,222,4.95,168,3.41,2);fault(283,222,1.03,195,2.4,2);
    }else{
      fault(533,210,1.62,251,5.52,2);fault(533,210,-.5,345,5.82,2);
      fault(532,210,3.62,351,3.45,2);fault(533,210,2.54,311,4.4,2);
      fault(533,210,.29,342,2.72,2);
    }
  });
  layer(9,()=>{
    // Three overlapping, weathered throws along the west side.
    spray('M58 326 Q95 109 413 175 L279 314 L375 123 L455 329 L595 142 Q590 213 682 235 L934 154 L841 297 M199 357 L773 264',lime,57,.54);
    spray('M82 318 L166 83 L176 366 L246 203 L284 343 L367 242 Q440 134 279 100 C95 75 174 332 404 315 L461 157 L435 277 L546 183 L591 346 L628 96 Q680 401 772 251 L869 171 Q880 124 782 189 Q736 211 910 341 M707 351 L945 179',carbon,22,.89);
    spray('M147 385 Q465 241 874 377 Q595 313 461 420 M85 180 Q345 55 520 182 L417 212 M565 274 Q631 7 913 131',carbon,13,.8);
    spray('M721 180 C586 328 731 359 802 282 C932 148 792 84 687 243 Q798 51 868 122 M228 369 L479 367',oxide,9,.88);
    drops([[154,274,85],[276,310,128],[569,311,39],[801,329,92]],carbon);
    dust([[216,245],[583,336],[836,204]],carbon);
  });
  layer(10,()=>{
    spray('M85 353 C255 26 290 425 127 322 Q73 270 327 164 Q274 397 431 291 Q635 140 397 148 L271 355 M290 269 Q572 213 746 270 M480 375 L732 98 L635 312 L872 161 L788 334 Q820 367 928 249 M661 383 L939 356',petrol,30,.93);
    spray('M577 106 L607 151 L661 92 M209 116 L285 97 L289 123 M144 395 L559 356',carbon,11,.93);
    drops([[314,321,84],[519,304,60],[741,192,105]],petrol);
  });
  layer(11,()=>{
    const body='M119 240 Q190 179 302 282 L355 351 L375 109 L513 235 L546 156 L611 357 L684 158 Q856 93 930 239 Q802 318 701 286';
    spray(body,oil,32,.86);spray(body,lime,11,.74);
    spray('M123 155 Q283 428 438 294 Q571 194 695 319 L901 204 M557 389 L810 347',oxide,13);
    drops([[121,230,91],[511,229,96],[651,271,87]],oil);
  });
  layer(12,()=>{
    // A small paper boat scratched into the film of salt.
    const boat='M92 252 L451 307 L893 190 L724 360 L310 404 Z M230 252 L400 110 L519 254 L656 77 L806 197 M400 110 L403 256 M653 88 L676 233';
    spray(boat,carbon,17,.867);spray('M117 409 L263 394 M375 439 L774 398 M824 370 L906 332',oil,8,.78);
    drops([[517,377,72],[818,262,77]],carbon);
  });
  layer(13,()=>{
    spray('M87 282 C62 161 299 143 354 271 Q352 335 213 351 Q99 279 232 168 Q368 68 298 384 Q460 342 575 214 M411 107 L405 380 L556 110 L539 331 L642 168 Q755 86 731 193 Q610 271 582 370 M593 226 L900 224 M721 102 L931 356 L773 335 Q936 274 914 136 L655 369 M178 411 Q476 296 860 388',oil,16,.886);
    spray('M114 122 L258 77 M416 164 Q572 71 667 129 M682 90 L745 141 L816 87 M831 122 L895 63',oxide,12,.87);
    dust([[197,215],[535,300],[833,182]],carbon);
    drops([[234,315,76],[585,355,84],[867,337,86]],oil);
  });
  layer(14,()=>{
    spray('M157 204 Q220 180 260 224 L389 125 L278 380 Q561 166 506 209 Q331 481 658 239 M612 376 Q656 202 780 187 Q956 144 940 301 Q817 387 668 304 C514 107 859 116 833 395 M119 381 Q556 323 768 348',oil,21,.847);
    spray('M355 113 C270 62 106 74 88 169 C76 246 238 162 214 134 M314 97 L464 85 L447 147 L587 103 L562 171 M95 201 Q442 144 631 182',oxide,10,.889);
    drops([[114,154,78],[269,110,79],[484,316,97],[836,308,121]],oil);
  });
  return {pixels,w,h,layers};
}
