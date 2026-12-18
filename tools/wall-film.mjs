// Close dolly paths, with the same lighting and optics used for free walking.
// Each cubic key stores eye XYZ, aim XYZ and vertical field of view.
const shots=[
  {start:0,keys:[
    [3.368,-.063,2.442, 5.25,-.709,.053, 64],
    [4.149,-.378,1.864, 5.243,-.824,.221, 63],
    [4.581,-.611,.923, 5.239,-.777,.681, 61],
    [4.69,-.554,.369, 5.244,-.698,.621, 62]
  ]},
  {start:4.4,keys:[
    [10.721,4.526,7.046, 11.4,4.638,6.772, 63],
    [10.862,4.521,6.772, 11.4,4.572,6.604, 62],
    [10.856,4.642,6.368, 11.4,4.629,6.618, 63],
    [10.695,4.671,6.114, 11.4,4.616,6.634, 65]
  ]},
  {start:8.4,keys:[
    [-4.317,-.548,-6.352, -5.245,-.625,-8.126, 63],
    [-3.878,-.497,-6.465, -5.247,-.745,-8.928, 63],
    [-2.637,-.368,-7.118, -5.143,-.623,-10.221, 65],
    [-1.928,-.331,-7.537, -4.285,-.356,-10.974, 66]
  ]}
];
export const wallDuration=12;
export const wallCuts=shots.map(s=>s.start);
export function wallPose(time){
  const idx=shots.findLastIndex(s=>s.start<=Math.max(time,0));
  const {start,keys}=shots[idx],end=shots[idx+1]?.start??wallDuration;
  const t=Math.max(0,Math.min(1,(time-start)/(end-start))),u=1-t;
  const k=keys[0].map((a,i)=>u*u*u*a+3*t*u*u*keys[1][i]+3*t*t*u*keys[2][i]+t*t*t*keys[3][i]);
  return {p:k.slice(0,3),look:k.slice(3,6),fov:k[6],time};
}
