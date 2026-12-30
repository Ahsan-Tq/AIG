import water from './water.json' with {type:'json'}
export type Point=[number,number]
export const distance=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const W=192
const center=(i:number):Point=>[(i%W)*8+4,Math.floor(i/W)*8+4]
export function sail(from:Point,target:Point,tolerance=12):Point[]{
 function nearest(p:Point,limit:number){
 let best=-1,d=limit
 for(let y=Math.max(0,Math.floor((p[1]-limit)/8));y<Math.min(128,(p[1]+limit)/8+1);y++)
 for(let x=Math.max(0,Math.floor((p[0]-limit)/8));x<Math.min(W,(p[0]+limit)/8+1);x++){
 const i=y*W+x,k=distance(center(i),p)
 if(water[y]?.[x]==='1'&&k<d){best=i;d=k}
 }
 return best}
 const start=nearest(from,16),end=nearest(target,tolerance)
 if(start<0||end<0)return []
 const prev=new Int32Array(24576).fill(-1),queue=[start];prev[start]=start
 for(let h=0;h<queue.length&&prev[end]<0;h++){const i=queue[h],x=i%W,y=Math.floor(i/W)
 for(const [dx,dy] of [[-1,-1],[1,-1],[-1,1],[1,1],[0,1],[1,0],[0,-1],[-1,0]]){
 const j=i+dy*W+dx
 if(water[y+dy]?.[x+dx]!=='1'||prev[j]>=0||dx&&dy&&(water[y]?.[x+dx]!=='1'||water[y+dy]?.[x]!=='1'))continue
 prev[j]=i;queue.push(j)
 }}
 if(prev[end]<0)return []
 const path:Point[]=[];for(let i=end;i!==start;i=prev[i])path.push(center(i))
 return [center(start),...path.reverse()]
}
export const docks:Record<string,Point>={Forest:[312,355],Mountain:[852,262],Desert:[1209,320],Home:[550,585],School:[1312,595],Laboratory:[358,885],City:[648,888],Warehouse:[1161,815]}
