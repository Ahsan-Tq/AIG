import { pen, random, surface } from './pixel.ts'
import type { Layout, World } from './world'

type Cell = Layout['cells'][number]
type Material = {style:'ground'|'sea'|'cosmos'|'metal'|'wall'; colors:string[]}
export const materials:Record<string,Material> = {
  'tile.outside':{style:'ground',colors:['#00000000']},
  'tile.shale':{style:'ground',colors:['#807e79','#90918a','#777d78']},
  'tile.snow':{style:'ground',colors:['#ecf5ed','#c2d2df','#e2e7eb']},
  'tile.road':{style:'metal',colors:['#575d60','#54565c']},
  'tile.lane':{style:'ground',colors:['#bd854b','#c18a54']},
  'tile.trail':{style:'ground',colors:['#c49c61','#e2bb71']},
  'tile.river':{style:'sea',colors:['#2e98ae','#32b6bc']},
  'tile.sea':{style:'sea',colors:['#266e9b','#237ea6']},
  'tile.lake':{style:'sea',colors:['#2a8f9d','#2f9aab']},
  'tile.wood_bridge':{style:'metal',colors:['#b27442']},
  'tile.stone_bridge':{style:'metal',colors:['#838388']},
  'tile.partition':{style:'wall',colors:['#cdd3d0','#96b9b6']},
  'tile.threshold':{style:'metal',colors:['#ad8768']},
  'tile.grass':{style:'ground',colors:['#72aa59','#78ae59','#80b65c','#89bb60','#94c565']},
  'tile.earth':{style:'ground',colors:['#bc9256','#caa35e','#d1aa64']},
  'tile.sand':{style:'ground',colors:['#e6bf77','#eeca84','#f2d28e']},
  'tile.water':{style:'sea',colors:['#278da9','#239db2','#30afbf']},
  'tile.void':{style:'cosmos',colors:['#202339','#242741','#282944']},
  'tile.stardust':{style:'cosmos',colors:['#35335c','#423866','#4b4073']},
  'tile.tile':{style:'metal',colors:['#dbd6bd','#d3d2c0','#ced0be']},
  'tile.wood':{style:'metal',colors:['#c68c5a','#d29c68','#cc945f']},
  'tile.paving':{style:'metal',colors:['#89979e','#8e9caa','#9daab0']},
  'tile.asphalt':{style:'metal',colors:['#3d434c','#424950','#414956']},
  'tile.floor':{style:'metal',colors:['#657989','#718694','#728392']},
  'tile.grating':{style:'metal',colors:['#435668','#52687e']},
  'tile.carpet':{style:'metal',colors:['#755964','#865965']},
  'tile.deck':{style:'metal',colors:['#414961','#525970']},
  'tile.wall':{style:'wall',colors:['#a8b9bf','#95a9b1']},
  'tile.hull':{style:'wall',colors:['#858ca5','#888fa7']},
}

function paint(ctx:CanvasRenderingContext2D, cell:Cell, world:World) {
  const {x,y,asset,kind}=cell
  const material=materials[asset]
  const {box,line,poly}=pen(ctx)
  const rand=random(world.seed + x*95121 + y*314159)
  const {style,colors}=material ?? {style:'ground',colors:['#e065bf']}
  const metal=style==='wall'||style==='metal'
  const water=style==='sea', space=style==='cosmos'
  const rear= x===0 || y===0
  const height=style==='wall' ? (kind==='partition'?12:rear?28:5) : water?-4:0
  const base=space?6:metal?14:22
  const side=water?['#147992','#185577']:metal?['#405166','#263547']:space?['#252443','#171a32']:['#986440','#684332']
  // Paint both visible faces, including a stratified lip and a shaded base.
  for (let i=-32;i<32;i++) {
    const edge=15-Math.floor((Math.abs(i+.5))/2)
    const shadow=i>=0 ? 1 : 0
    box(side[shadow],i,edge-height,1,base+height)
    box('#10122166',i,edge+base-4,1,4)
    if (metal || space) {
      box('#151a2d',i,edge-height+2,1,2)
      if (i===0 || i===-32) box('#101a2d',i,edge-height,1,base+height)
      if (height>5 && Math.abs(i)>5 && Math.abs(i)<26) {
        box('#182b3c',i,edge-height+6,1,13)
        box('#5e8a9b',i,edge-height+7,1,7)
        box('#99dfe6',i,edge-height+7,1,2)
        if (i%9===0) box('#293949',i,edge-height+6,1,13)
      }
    } else {
      const fringe=Math.floor(rand()*4)
      box(water?'#40cbd3':kind==='grass'?'#476f3e':kind==='sand'?'#cf995c':'#b48250',i,edge-height,1,3+fringe)
      if(rand()<.45) box('#19132830',i,edge+7+rand()*8,1,3)
    }
  }
  ctx.translate(0,-height)
  const color=colors[Math.floor(rand()*colors.length)]
  for(let i=-16;i<16;i++) {
    const half=32-2*Math.floor(Math.abs(i+.5))
    box(color,-half,i,half*2)
  }
  if(metal || space) {
    const outline=space?'#7973b331':world.plan.site?'#25304155':'#243141'
    for(const s of [-1,1]) {
      line(outline,-31,0,0,s*16)
      line(outline,0,s*16,31,0)
    }
    if(metal) {
      line('#e7ffff73',-28,0,0,-14)
      line('#27314399',0,14,28,0)
      if(kind==='wood') {
        for(const i of [-8,0,8]) line('#77462788',i-15,i/2+7,i+15,i/2-7)
      } else if(kind==='asphalt') {
        if(world.plan.layout==='aisle' && (world.plan.width>=world.plan.height
          ? y===Math.floor(world.plan.height/2) : x===Math.floor(world.plan.width/2))) {
          const direction=world.plan.width>=world.plan.height ? 1 : -1
          line('#edd89e',-10,-5*direction,10,5*direction,2)
        }
      } else if(kind==='grating') {
        for(let i=-12;i<=12;i+=4) line('#273648',i-11,i/2+5,i+10,i/2-5,2)
      } else if(kind==='partition') {
        line('#f9f7dc',-25,0,0,-12,2)
        line('#e8e9cb',0,-12,25,0,2)
      } else if(style==='wall') {
        poly('#506079',-22,0,0,-11,22,0,0,11)
        poly('#c8d3d5',-18,0,0,-9,18,0,0,9)
        line('#efffff',-14,-1,-1,-7,2)
      } else {
        for(const a of [-1,1]) for(const b of [-1,1]) box('#25344999',a*12,b*6,2)
        if(rear || x===1 || y===1) poly('#19243850',-32,0,0,-16,32,0,0,16)
      }
    }
  }
  if(world.version===3 && world.plan.condition==='abandoned' && style==='metal' && rand()<.34) {
    // Oxidation and broken seams on neglected metal flooring.
    for(let i=0;i<28;i++) box(i%2?'#8a482b8a':'#40383299',rand()*21-12,rand()*8-4,1+rand()*6,2)
    line('#202635',-18,-5,-6,2,2)
    line('#242f36',-6,2,4,-1,2)
    line('#2f2a29',4,-1,16,6)
    line('#9eaa9e',-7,3,2,0)
  }
  if(!metal) {
    const count=space?(kind==='void'?5:42):water?12:45
    for(let i=0;i<count;i++) {
      const a=rand()*26-13,b=rand()*26-13,u=a-b,v=(a+b)/2
      const bright=rand()<.48
      if(space) {
        box(bright?'#dcc5ff8c':'#a4bafa69',u,v)
        if(i===0 && kind==='stardust') {box('#f5dbff',u-1,v,3);box('#ffdedd',u,v-1,1,3)}
      } else if(water) box(bright?'#88ebe7aa':'#13679073',u,v,2+rand()*6)
      else {
        box(bright?'#fff2944f':'#533b2324',u,v,1+rand()*3,1+rand())
        if (kind==='grass' && i%7===0) {
          box('#407e47aa',u,v-2,1,3)
          box('#bdda6e',u+1,v-1,1,2)
        }
      }
    }
    if(kind==='sand') {
      for(const s of [-1,1]) {
        if (world.terrain[y]?.[x+s]==='water') line('#fff5bc',0,15*s,30*s,0,2)
        if (world.terrain[y+s]?.[x]==='water') line('#fff5bc',0,15*s,-30*s,0,2)
      }
    }
  }
  if(!material) box('#441044',-4,-4,8,8)
}

// Bake all terrain into one canvas to avoid seams and per-tile draw calls during zoom.
export function ground(world:World, layout:Layout) {
  const {bounds,cells}=layout
  const ctx=surface(bounds.width,bounds.height)
  for(const cell of cells) {
    ctx.save()
    ctx.translate(cell.at.x-bounds.left,cell.at.y-bounds.top)
    paint(ctx,cell,world)
    ctx.restore()
  }
  return ctx.canvas
}
