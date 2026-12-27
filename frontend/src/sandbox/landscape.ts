import {pen, random, surface} from './pixel'
import type {Layout, World} from './world'
import {materials} from './terrain'

type Cell = Layout['cells'][number]
const water = new Set(['water','lake','sea','river'])
const deck=(k:string)=>k?.endsWith('_bridge')
const wet=(k:string)=>water.has(k)||deck(k)
const route=(k:string)=>k==='road'||k==='trail'||deck(k)
const offsets=[[-1,0],[0,-1],[1,0],[0,1]]

// Each land cell shares four corner samples with its neighbors. A river cuts its
// own lower surface. Draw exposed sections of the two facing edges down to base.
function paint(ctx:CanvasRenderingContext2D,cell:Cell,w:World) {
  const {x,y,kind:k,elevation}=cell
  const {box,poly,line}=pen(ctx)
  const rng=random(w.seed+Math.imul(x,73291)+Math.imul(y,267113))
  const z=elevation*16
  function nearby(a:number,b:number) {return w.terrain[b]?.[a]}
  function height(a:number,b:number) {return w.geography!.heights[b][a]*8}
  function corner(i:number,j:number) {
    const samples=[z]
    for(const [a,b] of [[x+i,y],[x,y+j],[x+i,y+j]]){
      const other=nearby(a,b)
      if(other && other!=='outside' && wet(other)===wet(k)) samples.push(height(a,b))
    }
    const mean=samples.reduce((s,t)=>s+t,0)/samples.length
    return Math.max(-10,Math.min(10,Math.round(z-mean)))
  }
  const cut=wet(k)?4:0
  const north=-16+corner(-1,-1)+cut, east=corner(1,-1)+cut
  const south=16+corner(1,1)+cut, west=corner(-1,1)+cut
  const top=[0,north,32,east,0,south,-32,west]
  const stone=k==='shale'||k==='snow'
  const palette=materials['tile.'+k]?.colors??['#e065bf']
  let base=palette[Math.floor(rng()*palette.length)]
  if(k==='grass') base=elevation>3?'#87a654':elevation>1?'#77aa51':base
  if(deck(k)) base='#248da4'
  for(const dir of [-1,1]){
    const edge=dir===1?east:west
    const next=dir===1?nearby(x+1,y):nearby(x,y+1)
    const outer=!next||next==='outside'
    const bank=wet(next)&&!wet(k)
    const depth=outer ? z+21 : 12+Math.max(0,z-height(x+(dir===1?1:0),y+(dir===1?0:1)))
    const wall=wet(k)?['#22617b','#25495f']:stone?['#65686c','#424856']:['#966745','#654331']
    for(let i=0;i<32;i++){
      const a=i*dir-(dir===1?0:1),b=Math.round(south+(edge-south)*i/32)-1
      box(wall[dir===1?1:0],a,b,1,depth)
      if(outer) {
        box('#26253370',a,b+depth-5,1,5)
        box('#39283a55',a,b+depth*.58+rng()*3,1,2)
      }
      box(wet(k)?'#249da9':stone?'#909399':bank?'#dda868':'#476333',a,b,1,4+rng()*4)
      if(rng()<.32) box('#161e2b38',a,b+6,1,rng()*depth*.52)
    }
  }
  poly(base,...top)
  const shade=(east-west)*.015
  const face=shade<0?'#14233a':'#fff4a1'
  ctx.globalAlpha=Math.min(.4,Math.abs(shade))
  poly(face,...top)
  ctx.globalAlpha=1
  if(stone) {
    poly('#d4e7ed5e',0,north,6,-3,-8,6,-32,west)
    poly('#27394936',32,east,0,south,6,-3)
  }
  if(wet(k)){
    for(let i=0;i<18;i++) box(i%3?'#c6fffaa0':'#12648788',rng()*30-16,cut+rng()*10-5,1+rng()*6)
  } else {
    for(let i=0;i<35;i++){
      const a=rng()*36-18,b=(rng()-.5)*(18-Math.abs(a)*.66)
      box(i%3?'#2b36242a':'#ffffba66',a,b,1+rng()*3,1+rng())
      if(k==='grass' && i%9===0) {
        box('#467e3b',a,b-2,1,3);box('#d3e979',a+1,b-2,1,2)
      }
    }
  }
  const corners=[[-32,west],[0,north],[32,east],[0,south]]
  offsets.forEach(([i,j],n)=>{
    const other=nearby(x+i,y+j)
    const [a,b]=corners[n],[c,d]=corners[(n+1)%4]
    if(wet(k) && !wet(other) && other!=='outside' && other) {
      line('#8fe1d5',a,b,c,d,2)
      line('#d1f6da',a,b,c,d)
    } else if(!wet(k) && wet(other) && !deck(other)) {
      line('#d5ba78',a,b,c,d,2)
    } else if(route(k)&&route(other)&&!deck(k)) {
      line(k==='road'?'#575d60':'#dbb371',-3,-3,(a+c)/2-3,(b+d)/2-3,6)
      if(k==='road') line('#f9d480',0,0,(a+c)/4,(b+d)/4,2)
    }
  })
  if(deck(k)){
    const wood=k==='wood_bridge'
    poly('#413032',-32,-3,0,-19,32,-3,0,13)
    for(let i=-14;i<=14;i+=4)
      line(wood?(i%3?'#c38950':'#e0ad69'):'#a5abab',i-16,i/2+3,i+13,i/2-11,3)
    for(const s of [-1,1]){
      const x0=s*13-16,y0=-s*6-13
      line(wood?'#794229':'#4d575b',x0,y0,x0+32,y0+16,3)
      line(wood?'#ffe09a':'#cfd8dd',x0,y0,x0+32,y0+16)
      for(const t of [0,16]) box(wood?'#7e4c33':'#6a7277',x0+t,y0+t/2-2,3,13)
    }
  }
}

// Render narrow diagonal strips to interleave raised ground, shadows and actors.
export function bands(world:World,layout:Layout) {
  const rows=new Map<number,Cell[]>()
  for(const c of layout.cells) {
    if(c.kind==='outside') continue
    const row=c.x+c.y
    if(!rows.has(row)) rows.set(row,[])
    rows.get(row)!.push(c)
  }
  return Array.from(rows,([row,cells])=>{
    const left=Math.min(...cells.map(c=>c.at.x))-34
    const right=Math.max(...cells.map(c=>c.at.x))+34
    const top=Math.min(...cells.map(c=>c.at.y))-40
    const ctx=surface(right-left,row*16+55-top)
    for(const c of cells){
      ctx.save()
      ctx.translate(c.at.x-left,c.at.y-top)
      paint(ctx,c,world)
      ctx.restore()
    }
    return {left,top,row,canvas:ctx.canvas}
  })
}
