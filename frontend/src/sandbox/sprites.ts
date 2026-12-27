import { pen, random, surface, type Pen } from './pixel.ts'

type Paint = (p:Pen, variant:number)=>void
const ink='#162336', snow='#fff8db', aqua='#56ffed', gold='#ffce65'
function crate(p:Pen, x:number,y:number,r:number,h:number,colors:string[]) {
  const [top,left,right]=colors
  p.poly(left,x-r,y-r/2-h,x,y-h,x,y,x-r,y-r/2)
  p.poly(right,x,y-h,x+r,y-r/2-h,x+r,y-r/2,x,y)
  p.poly(top,x-r,y-r/2-h,x,y-r-h,x+r,y-r/2-h,x,y-h)
  p.line('#ffffff73',x-r,y-r/2-h,x,y-h)
}
const alloy=['#cad6d5','#6d8591','#34485c']
const wood=['#f2bf71','#b87145','#7f4231']

function pilot(p:Pen, coat:string, helmet=false) {
  const {box,oval}=p
  box(ink,-8,-6,7,7);box(ink,2,-6,7,7)
  box('#506375',-7,-6,5,4);box('#506375',3,-6,5,4)
  box(ink,-11,-19,21,13);box(ink,-9,-22,17,18)
  box(coat,-8,-19,15,11);box('#1a233790',-8,-18,4,10)
  box(ink,-5,-12,12,2);box(gold,1,-12,3,2)
  box(coat,-10,-17,3,7);box(coat,7,-17,3,7)
  box('#fcba77',-10,-10,3,3);box('#fcba77',7,-10,3,3)
  oval(ink,0,-26,11,10);oval(helmet?snow:'#693e2f',0,-27,10,8)
  if(helmet) {
    oval('#22405a',2,-26,8,6);box('#4884a1',-3,-30,10,3)
    box(aqua,3,-30,4,2);box('#fffefa',-6,-33,7,2);box('#d28437',-11,-27,3,5)
  } else {
    box('#df8956',-5,-28,14,9);box('#ffd398',-3,-27,12,7)
    box(ink,0,-25,2,3);box(ink,6,-25,2,3)
    box('#b75033',-11,-32,22,4);box(gold,-12,-30,25,3)
    box('#f1a43d',-7,-36,14,6);box('#ffdb78',-6,-36,10,2)
    box('#64e0df',-6,-18,14,3);box('#389ea9',-7,-16,3,5)
  }
}

const characters:Record<string,Paint>={
  'agent.resident':p=>{
    pilot(p,'#527ed0')
    p.oval('#533c34',0,-31,10,5)
    p.box('#282538',-10,-29,20,3)
    p.box('#f6ca95',-4,-27,12,2)
    p.box('#e7efff',-3,-18,7,3)
  },
  'agent.explorer':p=>pilot(p,'#e65f32'),
  'agent.scientist':p=>pilot(p,'#e5f3e9'),
  'agent.astronaut':p=>pilot(p,snow,true),
  'agent.spacecraft':p=>{
    const {poly,box,line}=p
    for(const s of [-1,1]) {
      poly('#7395bc',0,-18,24*s,-22,25*s,-9,0,-2)
      box('#d35037',s*20-3,-21,6,12);box(aqua,s*20-2,-9,4,3)
    }
    pilot(p,snow,true)
    poly('#d3e6ff',-14,-17,0,-12,14,-17,10,-6,0,1,-10,-6)
    poly('#7894b6',0,-12,14,-17,10,-6,0,1)
    line('#fd6439',0,-12,0,-3,3)
  },
}

const vegetation:Record<string,Paint>={
  'object.pine':({box,poly},variant)=>{
    box('#643a28',-4,-24,8,26);box('#bb8556',-3,-16,3,16)
    for(let i=0;i<3;i++){
      const y=-10-i*13,r=21-i*4+variant
      poly('#133c36',-r,y,0,y-30,r,y,0,y+5)
      poly('#28654b',-r,y-2,0,y-32,r-3,y-3,0,y+1)
      poly('#58904f',-r,y-2,0,y-32,-4,y-9)
      poly('#9cb966',-10,y-19,0,y-32,-5,y-18)
    }
  },
  'object.flowers':({box})=>{
    for(let i=0;i<9;i++){
      const x=i*4-16,y=-5-(i*7)%12
      box('#377038',x,y,2,-y)
      box(i%2?'#fff6cd':'#ffa149',x-2,y-2,6,5)
      box('#c15228',x,y,2,2)
    }
  },
  'object.tree':({box,line,oval},variant)=>{
    const rand=random(variant+409)
    box('#583a2b',-5,-35,10,37);box('#975432',-4,-30,5,30)
    line('#72412b',0,-17,-13,-30,4);line('#653c32',0,-4,9,0,2)
    line('#bb7941',-3,-13,-4,-3,2);line('#75422a',-3,-4,-10,0,2)
    const c=variant%2 ? ['#1d4339','#246340','#43854a','#77a94c','#abd45b'] :
      ['#193e39','#1e5b44','#267b4e','#489c50','#8cc956']
    for(const [x,y,r] of [[0,-32,20],[-13,-33,12],[13,-36,13],[0,-44,17],[-8,-42,14],[3,-51,12]]) {
      oval(c[0],x,y,r,Math.ceil(r*.79))
      oval(c[1],x-1,y-2,r-1,Math.ceil(r*.73))
      oval(c[2],x-2,y-4,r-3,Math.ceil(r*.63))
      oval(c[3],x-4,y-6,r-5,Math.ceil(r*.44))
      for(let i=0;i<36;i++) {
        const dx=(rand()-.5)*r*1.55,dy=(rand()-.5)*r
        const shade=Math.max(1,Math.min(4,Math.round(2.7-(dx+dy)/r*2)))
        box(c[shade],x+dx-1,y+dy-3,2+rand()*3,1+rand()*2)
      }
    }
  },
  'object.berries':({oval,box})=>{
    for(const x of [-8,7,0]) {
      const y=x?-6:-11
      oval('#1d4c39',x,y,9,6);oval('#408848',x-1,y-2,7,5);oval('#9bbc52',x-3,y-4,4,3)
      for(const dx of [-4,0,3]) {box('#ae283c',x+dx,y+dx%3,4,4);box('#ff6963',x+dx,y+dx%3,3,2)}
    }
  },
  'object.thorns':({poly,line})=>{
    for(let i=-4;i<=4;i++) {
      const h=-12-(i*i%7)*2
      poly('#632d40',3*i-4,0,5*i,h,3*i+4,0);line('#ff8662',5*i,h,4*i,h+6,2)
    }
  },
}

function stone({poly,oval,line}:Pen,space:boolean) {
  const colors=space?['#484461','#797291','#cbb4b3']:['#414b56','#768489','#bdc6ae']
  poly(colors[0],-18,-4,-13,-16,1,-24,13,-18,18,-5,6,2,-10,1)
  poly(colors[1],-18,-5,-13,-16,0,-24,13,-18,4,-10,-1,0,-12,0)
  poly(colors[2],-13,-16,0,-24,13,-18,4,-13,-8,-12)
  line('#ffffff80',-12,-16,0,-23)
  if(space) {
    for(const [x,y,r] of [[-5,-7,4],[4,-17,3],[8,-8,2],[-6,-16,2]]) {
      oval('#dbc4c3',x,y+1,r,2);oval('#403c5c',x,y,r,2)
    }
  }
}
const natural:Record<string,Paint>={
  'object.rock':p=>stone(p,false),
  'object.spring':({oval,line})=>{
    oval('#5f6958',0,-2,20,9);oval('#a1ab92',0,-4,20,9);oval('#157990',0,-4,16,7)
    oval('#35c5ce',0,-3,13,5);line('#baffff',-9,-4,-3,-6,2);line('#daffff',4,-1,8,-3)
  },
}
const structures:Record<string,Paint>={
  'object.shelter':({poly,line})=>{
    poly('#6e3c30',-24,-4,-6,-36,8,3)
    poly('#d77937',-6,-36,12,-43,26,-8,8,3)
    poly('#ffbf53',-6,-36,12,-43,21,-20,1,-12)
    poly('#ffdf84',-24,-4,-6,-36,8,3)
    poly('#4a342f',-16,-2,-6,-26,1,1)
    line('#815035',-6,-39,9,3,2);line('#fff3b0',-24,-5,-6,-37,2)
  },
  'object.cabinet':p=>{
    crate(p,0,1,15,30,alloy)
    for(let i=0;i<3;i++) {
      p.line('#324759',-15,-11-i*9,-1,-4-i*9)
      p.box('#d0eeed',-7,-10-i*9,4,2)
    }
  },
  'object.crate':p=>{
    crate(p,0,1,16,18,wood)
    p.line('#743a26',-15,-24,-3,-4,2);p.line('#ffe4a4',-15,-8,-3,-18,2)
    p.line('#ae6742',-9,-29,7,-21,2)
  },
  'object.exit':p=>{
    crate(p,0,1,21,4,alloy)
    p.box('#133849',-15,-34,30,29)
    p.box('#229798',-11,-30,22,25);p.box('#115568',-9,-29,18,24)
    for(const x of [-16,12]) {p.box('#dce4df',x,-34,5,31);p.box(aqua,x+1,-30,3,24)}
    p.box('#657886',-17,-38,35,6);p.box(aqua,-11,-37,23,3)
    p.line(aqua,0,-23,0,-12,2);p.line(aqua,-4,-19,0,-23,2);p.line(aqua,4,-19,0,-23,2)
  },
}
const astronomy:Record<string,Paint>={
  'object.asteroid':p=>stone(p,true),
  'object.black_hole':({oval,box})=>{
    for(let r=27;r>=17;r--) oval('#ff81401a',0,-19,r,r)
    oval('#ff9245',0,-19,17,17);oval('#fff4b4',0,-19,15,15);oval('#0a0916',0,-19,14,14)
    for(let x=-36;x<=36;x++) {
      const a=Math.sqrt(1-(x/36)**2)
      const y=-19+7*a-x*.25
      box('#ec522fa6',x,y-2,1,6);box('#ff9a42',x,y-1,1,3);box('#fff8ca',x,y)
      if(Math.abs(x)>=16) box('#ff9057',x,y-14*a,1,2)
    }
  },
  'object.debris':({poly,box})=>{
    poly('#986361',-17,-9,12,-21,17,-8,-11,1)
    poly('#c1a795',-17,-9,10,-22,2,-12,-11,-4)
    box('#ff8043',6,-9,8,3);box('#ffba5c',-12,-7,3,3)
  },
}
const equipment:Record<string,Paint>={
  'object.beacon':p=>{
    crate(p,0,1,12,8,alloy)
    p.box(ink,-3,-32,6,18);p.box(snow,-2,-31,2,17)
    p.oval('#ff824443',0,-34,11,10);p.oval('#e95a34',0,-34,6,6);p.oval(gold,-1,-35,4,4);p.box(snow,-3,-38,4,3)
  },
  'object.console':p=>{
    crate(p,0,0,18,14,alloy)
    p.box(ink,-14,-36,27,17);p.box('#266372',-12,-34,23,12)
    for(let i=0;i<3;i++) p.box(aqua,-10,-32+i*3,14-i*4,1)
    p.box('#23c6ad',-12,-17,10,3);p.box(gold,3,-17,4,3)
  },
  'object.sample':p=>{
    crate(p,0,0,10,7,alloy)
    for(const [x,c] of [[-6,aqua],[1,'#f7a754']] as const) {
      p.box(snow,x,-24,6,13);p.box(c,x+1,-19,4,7);p.box('#42526b',x,-25,6,3)
    }
  },
  'object.spill':({oval,box})=>{
    oval('#304d47',0,-2,20,7);oval('#a6d447',0,-3,18,6);oval('#d5fd61',-10,-6,9,4)
    box('#f3ffba',-12,-8,6,2);box('#537735',3,-3,4,2)
  },
  'object.fuel_cell':p=>{
    crate(p,0,1,10,20,alloy)
    p.box('#15475d',-7,-21,6,15);p.box(aqua,-6,-20,4,12);p.box(gold,2,-14,6,3)
  },
}

export const sprites:Record<string,Paint>={...characters,...vegetation,...natural,...structures,...astronomy,...equipment}
const finishes: Record<string,string[]>={
  neutral:alloy, brown:wood, red:['#ef9380','#d55648','#8f3c3a'],
  blue:['#a7d2eb','#508ab9','#32638d'], green:['#accf98','#579477','#365e58'],
  yellow:['#ffe69d','#e6b24f','#a97631'], white:['#ffffed','#e1e5da','#93a3a8'],
  black:['#798390','#485260','#222937'],
}

type PropPaint=(p:Pen,finish:string[])=>void
export const props:Record<string,PropPaint>={
  'prop.palm':({box,line,poly})=>{
    line(ink,0,0,-4,-42,7);line('#b27742',0,-1,-4,-42,5)
    for(let i=0;i<7;i++) box('#75452b',-3-i/2,-4-i*5,6,2)
    for(const d of [-1,1]) for(const h of [0,12]){
      poly('#236348',-4,-40,-4+d*14,-52+h,-4+d*24,-47+h,-4+d*28,-37+h,-4+d*14,-45+h)
      line('#9abe51',-4,-42,-4+d*14,-52+h,2)
      line('#78a84b',-4+d*14,-52+h,-4+d*23,-47+h,3)
    }
    box('#a56130',-7,-40,7,5)
  },
  'prop.window':({box,line})=>{
    box(ink,-15,-38,31,34);box('#8bd7ed',-13,-36,27,29)
    line('#d6f9ff',-12,-17,5,-34,3);line('#e3fcff',1,-10,11,-20,2)
    box('#395878',-1,-36,3,30);box('#395878',-13,-23,27,3)
    box('#e4dbbc',-18,-7,36,4)
  },
  'prop.well':(p)=>{
    p.oval('#633c31',0,-4,19,10)
    for(let y=-5;y>=-17;y--) p.oval(y%5?'#c09768':'#88614e',0,y,18,9)
    p.oval('#ffda96',0,-18,19,10);p.oval('#255275',0,-18,14,7)
    p.line(aqua,-8,-18,4,-18,2)
    for(const x of [-16,13]) p.box('#864325',x,-42,4,26)
    p.box('#703b26',-17,-43,35,5);p.box('#f8ca7d',0,-40,2,20)
    p.box('#aa5731',-4,-28,10,7)
  },
  'prop.storage':(p,c)=>{
    crate(p,0,1,14,32,c)
    for(const y of [-32,-29,-10,-7]) p.line('#122438aa',-11,y,-4,y+3)
    p.box(ink,-5,-21,3,6);p.box(snow,-4,-20,2,3)
    p.box(snow,-11,-25,5,2)
  },
  'prop.doorway':(p,c)=>{
    for(const i of [-15,12]) {
      p.box(ink,i,-35+i/2,5,36)
      p.box(c[1],i,-35+i/2,3,35)
    }
    p.line(ink,-15,-42,16,-27,6)
    p.line(c[1],-15,-42,16,-27,4)
    p.line('#f6d8a6',-15,-43,16,-28)
    p.box(snow,-5,-39,11,5)
    p.box(ink,-3,-37,6,2)
  },
  'prop.table':(p,c)=>{
    for(const x of [-14,-2,11]) p.box(ink,x,-16,3,15-Math.abs(x)/2)
    crate(p,0,-10,17,4,c)
  },
  'prop.seat':(p,c)=>{
    p.box(ink,-12,-12,3,9);p.box(ink,0,-10,3,11);p.box(ink,11,-12,3,9)
    crate(p,0,-7,14,4,c)
    p.poly(c[1],-14,-30,0,-23,0,-11,-14,-18)
    p.line(c[0],-14,-30,0,-23,2)
  },
  'prop.sign':(p,c)=>{
    p.box(ink,-2,-29,4,29);p.box(c[1],-13,-32,27,15);p.box(c[0],-12,-31,25,12)
    p.box(ink,-9,-28,17,2);p.box(ink,-9,-24,10,2)
  },
  'prop.plant':(p,c)=>{
    crate(p,0,0,9,8,c)
    for(const x of [-8,8,0]) {
      p.oval('#267253',x,x?-18:-25,6,8);p.oval('#7eaf58',x-2,x?-20:-27,4,5)
    }
  },
  'prop.structure':(p,c)=>{
    crate(p,0,0,23,24,c)
    crate(p,0,-24,25,4,['#dbc6a1','#a46f53','#724431'])
    for(const x of [-17,-8,5,14]) p.box('#294967',x,-23,6,9)
    p.box('#574234',1,-15,8,13);p.box(snow,2,-11,2,2)
  },
  'prop.vehicle':(p,c)=>{
    crate(p,0,-3,21,10,c)
    crate(p,0,-19,13,8,c)
    p.line('#24475b',-12,-31,-2,-26,5);p.line('#274052',2,-26,10,-30,5)
    for(const x of [-15,-4,13]) p.oval(ink,x,-4-Math.floor(Math.abs(x)/2),4,5)
    p.box(gold,3,-13,6,3);p.box(gold,14,-18,5,3)
  },
  'prop.prop':(p,c)=>{
    crate(p,0,0,11,11,c)
    p.line(snow,-9,-17,0,-12,2);p.box(ink,-7,-10,4,3)
  },
}

// Compose a shared body, clothing and equipment. Unknown roles keep their base sprite.
function outfit(p:Pen, items:string[]) {
  const has=(name:string)=>items.includes(name)
  const {box,oval,line}=p
  if(has('backpack')) {
    box(ink,-15,-23,9,19);box('#a55133',-14,-22,7,16);box('#ea9b54',-14,-16,6,6)
  }
  const coat=has('lab_coat')||has('suit')?snow:has('uniform')?'#364577':has('apron')?'#c7dd87':'#e56b36'
  pilot(p,coat,has('helmet'))
  if(!has('helmet')&&!has('field_hat')&&!has('straw_hat')){
    oval('#50362d',0,-31,11,6);box('#2f2632',-10,-30,5,8)
    box('#ffdaaa',-4,-27,12,2);box(ink,0,-25,2,3);box(ink,6,-25,2,3)
  }
  if(has('straw_hat')){
    oval('#804429',0,-31,17,4);oval('#eac46e',0,-32,17,4)
    box('#be8137',-9,-39,19,8);box('#f8d889',-8,-40,15,6)
    box('#7c5832',-9,-34,19,3);box('#7eb145',5,-37,6,3)
  }
  if(has('apron')) {
    box('#34845a',-5,-19,12,12);box('#245935',-3,-13,8,4)
    box('#f4ca69',-4,-17,2,2);box('#f4ca69',5,-17,2,2)
  }
  if(has('spade')) {
    line(ink,15,-26,12,-5,3);line('#e6ae68',15,-26,12,-5,2)
    box('#8b5131',12,-27,8,3);p.poly('#dfe9e5',9,-9,17,-9,16,-4,12,0,9,-4)
    box('#83a6ab',10,-8,2,5)
  }
  if(has('uniform')){
    box('#fff7d7',-4,-18,11,4);box('#b74035',0,-18,3,8);box(gold,5,-12,2,2)
  }
  if(has('lab_coat')){
    box(snow,-6,-18,13,14);box('#33718b',0,-18,3,13);box('#518ca5',4,-15,3,4)
  }
  if(has('goggles')){
    box(ink,-8,-27,18,6);box(aqua,-5,-26,6,3);box('#7bd4ea',3,-26,6,3)
  }
}

export function sprite(asset:string,variant:number,color='neutral',kit?:string[]) {
  const ctx=surface(80,80)
  ctx.translate(40,70)
  const p=pen(ctx)
  if(kit?.length && asset!=='agent.spacecraft') outfit(p,kit)
  else if(Object.hasOwn(props,asset)) props[asset](p,finishes[color]??alloy)
  else if(Object.hasOwn(sprites,asset)) sprites[asset](p,variant)
  else {
    crate(p,0,0,14,18,['#ffaaee','#cc4499','#782756'])
    p.box(snow,-8,-20,3,8);p.box(snow,-8,-10,3,3)
  }
  return ctx.canvas
}
