// Five camera paths rendered through the live water shader. Move the
// animation clock forward 5.5 s so the ceiling leaks strike in shot.
const shots=[
  {start:0,keys:[
    [4.735,-0.882,-5.892,1.638,-1.627,-6.831,58],
    [4.577,-1.381,-6.22,2.098,-1.624,-6.423,60],
    [2.706,-0.842,-7.825,0.293,-1.574,-5.927,59],
    [1.093,-0.268,-6.745,-0.087,-1.552,-5.868,61]
  ]},
  {start:4.2,keys:[
    [-1.338,-.37,4.561, -2.237,-1.446,3.534, 59],
    [-1.083,-.607,4.415, -2.191,-1.454,3.691, 60],
    [-.961,-.849,4.318, -2.276,-1.429,3.742, 60],
    [-.738,-1.129,4.465, -2.239,-1.523,3.789, 57]
  ]},
  {start:8.4,keys:[
    [15.511,1.147,-5.82, 14.66,.079,-9.212, 61],
    [15.26,.904,-6.652, 14.824,.111,-9.413, 62],
    [15.013,.722,-7.196, 14.936,.175,-10.18, 62],
    [14.841,.512,-7.286, 14.936,.203,-10.667, 60]
  ]},
  {start:11.6,keys:[
    [1.831,-.021,-7.446, -.244,4.286,-15.2, 60],
    [3.15,-.038,-7.712, -.236,4.594,-15.2, 59],
    [4.015,.06,-7.826, -.259,4.931,-15.2, 57],
    [4.598,.23,-8.128, -.31,5.137,-15.2, 56]
  ]},
  {start:15.2,keys:[
    [2.787,1.59,-14.125, 2.012,1.485,-15.26, 61],
    [2.644,1.617,-14.311, 2.111,1.478,-15.26, 62],
    [2.414,1.631,-14.387, 2.185,1.468,-15.26, 64],
    [2.314,1.59,-14.42, 2.199,1.469,-15.26, 65]
  ]}
];
export const floorDuration=18;
export const floorCuts=shots.map(s=>s.start);
export function floorPose(time){
  const idx=shots.findLastIndex(s=>s.start<=Math.max(time,0));
  const {start,keys}=shots[idx],end=shots[idx+1]?.start??floorDuration;
  const t=Math.max(0,Math.min(1,(time-start)/(end-start))),u=1-t;
  const k=keys[0].map((a,i)=>u*u*u*a+3*t*u*u*keys[1][i]+3*t*t*u*keys[2][i]+t*t*t*keys[3][i]);
  return {p:k.slice(0,3),look:k.slice(3,6),fov:k[6],time:time+5.5};
}
