import { add,sub,mix,mul,arc,tau,pi } from './mesh.mjs';
import { mat,tint } from './palette.mjs';

const olive=mat(10,'536329',1),sage=mat(10,'5e732f',1);
const stem=mat(10,'52512a',.8);
const dry=mat(10,'9d7439',.8);
const bend=(x,t)=>Math.sin(t*pi)**x;

function frond(w,r,base,bearing,size,lean){
  const X=[Math.sin(bearing),0,Math.cos(bearing)],Y=[0,1,0],Z=[X[2],0,-X[0]];
  const rise=r(.75,1.19),sag=r(.44,.79);
  const p=t=>add(base,add(mul(X,size*lean*t**1.31),mul(Y,size*(rise*t-sag*t*t*t))));
  const m=r()<.075?dry:tint(olive,r(.79,1.17));
  w.tube(stem,arc(9,0,1,p),t=>size*.0083*(1-.83*t),4);
  const parts=14;
  for(const k of [-1,1]){
    for(let i=0;i<parts;i++){
      const t=.166+(i+(k===1?.28:.01))*.812/parts;
      const point=p(t);
      const chord=sub(p(t+.045),point);
      const len=size*r(.15,.196)*Math.pow(Math.sin((t-.092)*pi*1.08),.62);
      const width=mul(chord,.47);
      const displacement=add(mul(Z,k*len),mul(X,len*(.344+.43*t)));
      const lift=r(-.039,.061)*size;
      const tip=add(add(point,displacement),[0,lift,0]);
      const middle=add(mix(point,tip,.476),[0,len*.125,0]);
      const x1=add(middle,width),x2=sub(middle,width);
      const vein=add(middle,[0,.004,0]);
      const col=tint(m,r(.84,1.12));
      w.face(col,point,x1,tip,vein);
      w.face(tint(col,.83),point,vein,tip,x2);
    }
  }
}
function blade(w,r,p,a,l,b){
  const horizontal=[Math.sin(a),0,Math.cos(a)],across=[horizontal[2],0,-horizontal[0]];
  const tip=r(.21,.84);
  const pAt=t=>add(p,add(mul(horizontal,l*(.088*t+tip*t*t)),[0,l*(1.2*t-t*t*t*tip*.96),0]));
  const m=tint(r()<.19?dry:sage,r(.66,1.23));
  const edges=(t,k)=>add(pAt(t),add(mul(across,k*b*(.025+.97*bend(.82,t))),[0,-Math.abs(k)*b*.18,0]));
  for(let i=0;i<5;i++){
    const a=i*.2,q=a+.2;
    w.face(m,edges(a,0),edges(a,1),edges(q,1),edges(q,0));
    w.face(tint(m,.81),edges(a,-1),edges(a,0),edges(q,0),edges(q,-1));
  }
}
export function seedPlant(w,r,[x,y,z]){
  for(let j=0;j<14;j++){
    const p=[x+r(-.189,.213),y,z+r(-.203,.23)];
    frond(w,r,p,j*2.39674,r(.29,.748),r(.52,1.146));
  }
  for(let j=0;j<24;j++){
    const p=[x+r(-.247,.233),y,z+r(-.34,.349)];
    blade(w,r,p,r(0,tau),r(.057,.342),r(.009,.031));
  }
}
