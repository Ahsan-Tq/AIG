import {crop,objectFrame} from './sheet.ts'
import {detail,finishes} from './materials.ts'
import {pen,surface,random,type Pen} from '../sandbox/pixel.ts'
import {sprite} from '../sandbox/sprites.ts'
import {N,xOf,yOf,type Floor,type MapData,type Item,type Walker} from './model.ts'

type Ctx=CanvasRenderingContext2D
const ink='#253342',ivory='#fff2ca',white='#f3faff',dark='#493535',steel='#577081'
const timber=['#e7ae64','#b86f3d','#83462e'],navy=['#6b98ac','#417892','#2a4b65']
export const px=(i:number,n=N)=>32*(xOf(i,n)-yOf(i,n))
export const py=(map:MapData,i:number)=>16*(xOf(i,map.size)+yOf(i,map.size))-map.tiles[i].level*8
const colors:Record<Floor,string[]>={
  rug:['#a8433a','#b05240'],cavern:['#444354','#45455c','#49485d'],
  sand:['#e7b874','#efc880','#ecc47c'],stone:['#938f8b','#8a8889'],snow:['#dfedf1','#c8dce5'],
  ocean:['#25698a','#246788'],water:['#4a9eaf','#52a9ba'],road:['#555761','#545660'],
  deck:['#b49366','#caa36a'],void:['#101126','#111228'],trail:['#bb885b','#c99362'],
  grass:['#88ab55','#84aa55','#91b15d','#86a551','#91af54'],
  hall:['#dbd4bc','#ded9c3','#ded5bf','#d9d3bd'],
  wood:['#ce925a','#d29963','#d9a064','#d29b60'],
  tile:['#9ebcc0','#abcaca','#a9c2c0','#bcd0c6'],
  linoleum:['#aab586','#adbe93','#a4b88b','#abbb8e'],
  court:['#cebda6','#cabb9e','#cbb89c','#dac8aa'],
  brick:['#bc7b57','#c7845f','#ba805a','#c2835b'],
  rubber:['#579b92','#559b94','#55958b','#53988f'],steps:['#acaba0']
}
function prism(p:Pen,x:number,y:number,w:number,h:number,c:string[]){
  p.poly(c[1],x-w,y-w/2-h,x,y-h,x,y,x-w,y-w/2)
  p.poly(c[2],x,y-h,x+w,y-w/2-h,x+w,y-w/2,x,y)
  p.poly(c[0],x-w,y-w/2-h,x,y-w-h,x+w,y-w/2-h,x,y-h)
  p.line('#fffbd968',x-w,y-w/2-h,x,y-h)
}
const grass='#375c3a'
function tile(f:Floor,v:number){
  const ctx=surface(66,56)
  ctx.translate(33,17)
  const p=pen(ctx),{poly,box,line}=p,r=random(v+427)
  const fill=colors[f][v%colors[f].length]
  poly(fill,-33,0,0,-16,33,0,0,17)
  if(f==='rug'){
    poly('#dc995c',-13,0,0,-7,13,0,0,7)
    poly('#743c39',-8,0,0,-4,8,0,0,4)
    for(const d of [-1,1])line('#ffdd9866',0,14,d*28,0)
  }
  if(f==='cavern'){
    for(let j=0;j<4;j++){
      const dx=r()*30-15,dy=r()*12-6
      line('#292d4466',dx,dy,dx+4,dy-2,2)
    }
  }
  if(f==='deck'||f==='wood'||f==='brick'||f==='steps'){
    for(let i=-12;i<=12;i+=8) {
      line('#67362150',i-16,i/2+8,i+16,i/2-8)
      line('#ffe4ae60',i-16,i/2+9,i+16,i/2-7)
      const off=Math.round(r()*20)-10
      line('#643d254d',i-4+off,(i-off)/2-2,i+4+off,(i-off)/2+2)
    }
  }
  if(f==='hall'||f==='tile'||f==='linoleum'||f==='court'){
    for(const d of [-1,1]){
      line('#73778170',0,-16,32*d,0)
      line('#ffffff80',0,15,31*d,0)
    }
    if(f==='hall'){
      poly(v%4===0?'#68928a':'#aeaa99',-5,0,0,-3,5,0,0,3)
      line('#fff7dd60',-24,0,-1,-12)
    }
  }
  if(f==='water'||f==='ocean')line('#ace9ed77',-11+v,-2,4+v,-2)
  if(f==='void'){if(v===3)box(white,-4,0,2,2);return ctx.canvas}
  for(let i=0;i<(f==='grass'?80:18);i++){
    const a=r()*29-15,b=r()*29-15,x=a-b,y=(a+b)/2
    box(i%2?'#53372622':'#fff4b549',x,y,1+r()*3,1)
    if(i%13===0&&f==='grass'){
      box(grass,x,y-2,1,3);box('#c3d66b',x+1,y-4,1,4)
      if(v===3)box('#ffe795',x-1,y-3,3,2)
    }
  }
  return ctx.canvas
}

// Bake immutable floors only. Each wall, object and resident is drawn separately.

export function floors(map:MapData,center?:{x:number;y:number}){
  const N=map.size??64,origin={x:N*32+32,y:144}
  if(center){origin.x=640-center.x;origin.y=448-center.y}
  const ctx=surface(center?1280:origin.x*2,center?896:N*32+192),p=pen(ctx),cache=new Map<string,HTMLCanvasElement>(),r=random(80)
  ctx.translate(origin.x,origin.y)
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=y*N+x,{floor,level}=map.tiles[i]
    const v=Math.floor(r()*10),key=floor+v
    if(floor==='void')continue
    if(center&&(Math.abs(px(i,N)-center.x)>673||Math.abs(py(map,i)-center.y)>490))continue
    const ground=crop(map.theme??'School',floor==='deck'&&map.theme==='Warehouse'&&[46,52,60].includes(y)?'dock':floor,v%4)
    if(!ground&&!cache.has(key))cache.set(key,tile(floor,v))
    ctx.save();ctx.translate(px(i,N),py(map,i))
    for(const d of [-1,1]){
      const next=d===1?(x===N-1?undefined:map.tiles[i+1]):map.tiles[i+N]
      const h=(level-(next?.level??-2))*8
      if(h>0){
        const natural=['grass','sand','stone','trail','snow','cavern'].includes(floor)
        p.poly(natural?(d>0?'#695444':'#896e55'):(d>0?'#435262':'#707884'),0,15,d*32,-1,d*32,h,0,16+h)
        p.line(natural?'#473a3440':'#273749',0,11+h,32*d,h-5,3)
        p.line(natural?'#ffdaa444':'#e1d7b9',0,16,32*d,0,natural?1:3)
      }
    }
    if(ground)ctx.drawImage(ground,39,143,66,34,-33,-17,66,34)
    else ctx.drawImage(cache.get(key)!,-33,-17)
    if(floor==='ocean'){
      if([-N,N,-1,1].some(d=>map.tiles[i+d]&&map.tiles[i+d].floor!=='ocean')){
        p.poly('#52cabe',-32,0,0,-16,32,0,0,16)
        p.line('#edfff7',-14,2,12,-2,3)
      }
    }
    if(map.theme==='Forest'&&floor==='trail'){
      for(const d of [-1,1])p.oval('#72523655',d*8,v-5,3,2)
    }
    if(map.theme==='Space'){
      p.poly('#18305c99',-32,0,0,-16,32,0,0,16)
      for(const d of [-1,1]){
        p.line('#263a55',0,15,d*31,0,2)
        if(map.tiles[i+d*N]?.floor==='void')p.line('#6eeaff',-d*32,0,0,d*16,4)
      }
    }
    if(map.theme==='Warehouse'&&(floor==='deck'||floor==='stone')){
      if(floor==='stone'&&(x%6===0||x%6===2))p.line('#ffcc44',16,8,-16,-8,3)
      if(y===52)p.line(x%2?ink:'#edaf28',-16,-8,16,8,10)
    }
    if(map.theme==='Mountain'&&floor==='stone'){
      p.poly('#40547b55',-32,0,0,-16,32,0,0,16)
      p.line('#d9dbdc66',v-19,0,v-6,-6,2)
      p.line('#282c4166',v-6,-6,v+7,-2,2)
    }
    if(map.theme==='Forest'&&floor==='grass'){
      const shade=Math.sin(x*.37)+Math.cos(y*.43)
      p.poly(shade<0?'#1b715954':'#17443936',-32,0,0,-16,32,0,0,16)
      for(let j=0;j<4;j++)p.line('#e1e77788',v,6,v+j*3-6,1-j,2)
    }
    if(map.theme==='Laboratory'&&['hall','tile','linoleum'].includes(floor)){
      p.poly('#6499c591',-32,0,0,-16,32,0,0,16)
      if(y===28||y===34)p.line('#faf8b0',-16,-8,16,8,4)
    }
    if(floor==='deck'){
      for(const d of [-1,1])if(map.tiles[i+d*N]?.floor==='water'){
        for(const a of [0,1])p.box('#593928',-32*d*a-2,16*d*(1-a)-17,5,19)
        p.line('#87512e',-32*d,-14,0,16*d-14,4)
        p.line('#efb875',-32*d,-16,0,16*d-16)
      }
    }
    if(map.tiles[i].zone==='Avenue'&&x===46&&y%5<3)p.line(ivory,-15,8,15,-8,2)
    if(map.tiles[i].zone==='Boulevard'){
      if(x===53||x===39)p.line(white,-13,7,14,-7,6)
      else if(y===48&&x%5<3)p.line(ivory,-15,-8,15,8,2)
    }
    if(map.tiles[i].zone==='Parking'&&x<=37&&x%5===2&&y%12<6)p.line(ivory,-16,8,16,-8,2)
    if(floor==='rubber'&&(y===51||y===55||x===41||x===54)){
      const d=y===51||y===55?1:-1
      p.line('#fff3d1',-16,-8*d,16,8*d,2)
    }
    if(floor==='hall'&&(x===32||y===24)){
      p.poly('#6b8f8a',0,-5,9,0,0,5,-9,0)
      p.poly('#eae2c4',0,-3,5,0,0,3,-5,0)
    }
    if(floor==='wood'||floor==='tile'||floor==='linoleum'){
      // Narrow brass edging and bands of sunlight beside the windows.
      for(const [delta,d] of [[-N,1],[-1,-1],[N,-1],[1,1]]){
        if(!map.tiles[i+delta]?.wall)continue
        const end=delta<0?-13:13
        p.line('#7f563d73',0,end,d*26,0,2)
        p.line('#ffe6ab9c',0,end+2,d*26,2)
      }
      if(map.tiles[i-N]?.wall||map.tiles[i-2*N]?.wall){
        const stripe=(x+y)%6
        if(stripe<3)p.poly('#fff4a649',-32,0,0,-16,32,0,0,16)
      }
    }
    if(map.tiles[i-1]?.wall||map.tiles[i-N]?.wall)
      p.poly('#26334729',-32,0,0,-16,32,0,16,8,-5,5)
    ctx.restore()
  }
  return ctx.canvas
}
function wall(p:Pen,v:number,outer:boolean,sandstone:boolean,hull:boolean,theme:string){
  const {line,poly,box}=p
  if(hull){
    prism(p,0,16,32,35,['#c4d1dc','#5d738a','#3c516a'])
    for(const d of [-1,1]){
      line(ink,0,3,31*d,-13,7)
      line(v===3?'#ff9859':'#80efff',5*d,3,27*d,-8,2)
      line(steel,0,-24,31*d,-40,3)
    }
    return
  }
  const style=finishes[theme]
  if(style){
    const h=style[4]+(sandstone?(outer?14:0):0)
    prism(p,0,16,32,h,style.slice(0,3).map(String))
    for(const d of [-1,1]){
      const X=d*32
      if(sandstone&&v%2===0)box('#efbe7b',-6,9-h,12,10)
      if(theme==='School'||sandstone)for(let y=10;y>16-h;y-=7){
        line('#522e3255',0,y,X,y-16)
        for(let a=y%2?6:14;a<32;a+=16)line('#63363066',a*d,y-a/2,a*d,y-a/2+6)
      }
      line(style[3],0,10,X,-6,9)
      line('#fff4cd',0,4,X,-12,2)
      line('#ffffff77',0,17-h,X,1-h,2)
      if(theme==='Laboratory'||v===1||v===2){
        poly(ink,2*d,21-h,30*d,7-h,30*d,-12,2*d,2)
        poly('#75acbf',4*d,22-h,28*d,10-h,28*d,-13,4*d,-1)
        poly('#bfe7e8',4*d,22-h,27*d,11-h,4*d,-9)
        line(white,16*d,15-h,16*d,-7,2)
        line(style[0],2*d,2,30*d,-12,3)
      }
    }
    return
  }
  const c=sandstone?['#ffe1a0','#d69253','#b67445']:outer?['#fcdeb0','#b06648','#934938']:['#fff1ce','#e3c99e','#baa88e']
  prism(p,0,16,32,39,c)
  for(const d of [-1,1]){
    const edge=d*32
    if(outer){
      for(let j=-18;j<=14;j+=6){
        line('#653b394d',0,j,edge,j-16)
        for(let i=(j%4?6:13);i<32;i+=14)line('#6e453455',i*d,j-i/2,i*d,j-i/2+5)
      }
    }else{
      poly(d<0?'#6e9b93':'#547880',0,-1,edge,-17,edge,0,0,16)
      line('#385567',0,10,edge,-6,4)
      line('#edd8a5',0,-3,edge,-19,2)
      line('#ffeecf',0,-21,edge,-37,2)
      for(let j=4;j<32;j+=8)line('#344c5540',j*d,-1-j/2,j*d,10-j/2)
    }
    if(v===1||v===2){
      poly(ink,2*d,-20,30*d,-34,30*d,-13,2*d,1)
      poly('#8cb9c1',4*d,-19,28*d,-31,28*d,-15,4*d,-3)
      poly('#c2e1de',4*d,-18,26*d,-29,4*d,-7)
      line(white,16*d,-25,16*d,-8,2)
      line(ivory,3*d,-3,30*d,-17,3)
    }else if(v===4){
      box('#87633f',d*15-6,-25,14,16);box(ivory,d*15-5,-24,12,13)
      box('#cc6252',d*15-4,-22,9,3);box(steel,d*15-4,-17,6,1)
    }
  }
  prism(p,0,-23,32,5,['#f2e4c6','#978771','#686269'])
  poly('#d3c3a9',0,-55,24,-43,0,-31,-24,-43)
}
function actor(p:Pen,role:Walker['role'],v:number,frame:number){
  const {box,oval,line}=p
  if(role==='Wildlife'){
    for(const x of [-9,6])box(dark,x,-12,3,13)
    oval('#ad5c30',0,-15,13,7);oval('#d18849',9,-23,7,7)
    box(dark,11,-25,2,2);box('#b57138',5,-33,4,8);oval(ivory,-13,-14,4,3);return
  }
  if(role==='AIG'){
    oval('#e3e6df',0,-21,17,17)
    oval('#080910',0,-21,16,16)
    oval('#171922',-1,-23,14,13)
    oval('#292b33',-4,-30,8,4)
    for(const x of [-6,6])oval(white,x+v,-21,2,frame?1:5)
    return
  }
  const taller=role!=='Student'?5:0
  const skin=['#f2b77c','#a86b4d','#eaad85','#874f38'][v%4],hair=['#59312a','#342834','#a45429','#30252c','#6d452b'][v%5]
  const coat=role==='Technician'?'#208891':role==='Scientist'?'#eef9fe':role==='Worker'?'#ffab37':role==='Caretaker'?'#cf8739':role==='Teacher'?'#5d455e':v%3?'#36587a':'#4f716c'
  for(const d of [-1,1]){
    const shift=frame*d*3
    box(ink,d*4-3,-10+shift,6,10);box('#313044',d*4-3,shift-3,7,4)
    box('#f5e3bd',d*4-3,shift-1,7,1)
  }
  box(ink,-9,-24-taller,18,17+taller);box(coat,-8,-23-taller,16,14+taller)
  box('#21324d',-11,-22-taller,5,14);box(v%2?'#c65843':'#d89548',-11,-20-taller,5,10)
  box(ivory,0,-22-taller,6,6);box('#b14539',2,-20-taller,2,7)
  box(skin,7,-14-taller,4,5)
  const y=-29-taller
  oval(ink,0,y,11,10);oval(skin,1,y,10,9);oval(hair,-1,y-5,11,7)
  box(hair,-10,y-5,5,10);box(hair,-2,y-5,6,3)
  if(v%3===0)oval(hair,-10,y-1,4,8)
  if(taller)box(ink,-2,y,13,2)
  box(ink,1,y,2,3);box(ink,7,y,2,3)
  if(role==='Caretaker'){box('#365672',-11,y-10,21,6);box('#5889a4',-10,y-6,24,3)}
}
function furniture(ctx:Ctx,o:Item,powered:boolean,v:number){
  const p=pen(ctx),{box,line,oval,poly}=p,k=o.type,open=o.state==='Open'
  const stamp=(asset:string,finish='brown',scale=1)=>{
    ctx.drawImage(sprite(asset,v,finish),-40*scale,-70*scale,80*scale,80*scale)
  }
  if(k==='stairs'){for(let j=0;j<6;j++)prism(p,-17+j*6,10-j*3,13,5+j*5,timber);return}
  if(k==='car'){
    ctx.scale(1.52,1.45)
    const paint=[navy,timber,['#f49a7a','#cd5541','#933024'],['#f1f4ea','#bccbce','#7d9aa1']][v]
    prism(p,0,12,29,15,paint);prism(p,0,-6,19,10,navy)
    line('#99d6da',-17,-23,0,-14,4);line('#f6e2b4',-24,-11,-20,-9,3)
    for(const x of [-19,-6,7,20]){oval(ink,x,10-Math.abs(x)/2,5,6);oval(steel,x,10-Math.abs(x)/2,2,3)}
    return
  }
  if(k==='pump'){
    prism(p,0,9,15,32,['#f7ae87','#db533b','#973932'])
    box(ink,-12,-27,23,10);box(o.state==='Running'?'#91ffbe':white,-10,-25,18,5)
    line(ink,13,-27,19,-18,3);line(ink,19,-18,19,-4,3);line(ink,19,-4,12,-9,3)
    return
  }
  if(k==='sofa'){
    prism(p,0,13,28,14,navy)
    poly('#234561',-27,-16,-27,-37,3,-22,3,-1)
    line('#7dabc0',-27,-38,3,-23,3)
    poly('#8fb6be',-22,-14,0,-25,21,-14,0,-3)
    if(v===1||v===3)prism(p,-9,-14,10,6,['#fff1bd','#cf8c53','#b46746'])
    return
  }
  if(k==='appliance'&&o.name==='TV'){
    box(ink,-7,-22,14,21);box(dark,-22,-5,44,5)
    box(ink,-31,-52,62,39)
    box(o.state==='Running'&&powered?'#80bed6':'#354454',-28,-49,56,32)
    poly('#c4f6ff36',-27,-48,12,-48,-27,-20)
    box('#ff946c',24,-16,3,2)
    return
  }
  if(k==='bed'){
    prism(p,0,11,27,12,timber)
    prism(p,0,-2,19,10,['#fff9dd','#c45b45','#923540'])
    box(ivory,-15,-28,15,7)
    return
  }
  if(k==='apparatus'||k==='appliance'){
    prism(p,0,10,21,26,navy)
    box(ink,-14,-21,12,9);box(o.state==='Broken'?'#ea5348':powered&&['Testing','Running'].includes(o.state)?'#57fcce':ivory,-12,-19,8,4)
    if(k==='apparatus')for(const x of [-9,0,9]){
      box(white,x-2,-51,6,18);box('#66c0c3',x-1,-43,4,9);box(steel,x-3,-52,8,2)
    }else {oval(ink,10,-10,7,8);oval(steel,10,-10,5,6)}
    return
  }
  if(k==='crate'){stamp('object.crate');if(open)box(ink,-12,-30,24,8);return}
  if(k==='resource'&&o.name!=='Wild berries'){
    if(o.state==='Collected'){oval(steel,0,-2,9,4);return}
    for(const x of [-8,8,0]){
      const y=x?-24:-40
      poly('#48b9ca',x-6,-1,x-6,y+9,x,y,x+6,y+8,x+6,-3)
      poly('#b6fcff',x,-3,x,y,x+6,y+8,x+6,-3)
    }
    return
  }
  if(k==='resource'){
    oval('#43643a',0,-7,15,9);oval('#6c9145',0,-12,12,7)
    if(o.state!=='Collected')for(const x of [-8,2,6])oval('#fe8340',x,x-15,4,4)
    return
  }
  if(k==='rock'){
    const h=28+v*6
    poly('#393844',-24,-5,-12,-h,8,-h-3,24,-9,15,6,-6,10)
    poly('#7d7982',-24,-5,-12,-h,0,-h+9,-6,10)
    poly('#aca6a0',-12,-h,8,-h-3,18,-h+5,0,-h+9)
    poly('#595765',0,-h+9,18,-h+5,15,6,-6,10)
    line('#cac3ad',-12,-h,0,-h+9,2);return
  }
  if(k==='cascade'){
    prism(p,0,9,23,19,['#b4aca2','#756e6e','#534957'])
    for(let j=0;j<10;j++){
      box(j%2?'#9ad4df':'#5caace',j*4-19,-54,4,58);oval(white,j*4-19,4,6,3)
    }
    return
  }
  if(k==='palm'){
    box('#965430',-4,-55,9,55)
    for(const d of [-1,1])for(const y of [-77,-57,-39])poly(y===-77?'#84ba43':'#407b43',0,-53,d*19,y-9,d*34,y+4,d*14,y,0,-49)
    oval('#834723',2,-49,6,6);return
  }
  if(k==='well'){prism(p,0,10,23,18,[steel,'#826656','#654437']);oval('#44bcd2',0,-18,13,6)
    for(const x of [-15,13])box(dark,x,-45,4,35);prism(p,0,-31,22,5,timber);return}
  if(k==='wreck'){prism(p,0,8,28,12,timber);box(dark,0,-36,5,29);line(dark,1,-36,21,-27,4);return}
  if(k==='singularity')return // Drawn at world scale by the orbital renderer.
  if(k==='tree'){stamp(v===3?'object.pine':'object.tree','green',1.35+v*.085);return}
  if(k==='plant'||k==='flowers'){stamp(k==='plant'?'prop.plant':'object.flowers');return}
  if(k==='bush'){for(const x of [-10,9,1]){oval('#386043',x,-8,13,10);oval('#7ea643',x,-12,11,8);oval('#baca61',x-3,-15,6,4)}return}
  if(k==='door'){
    for(const d of [-1,1]){box(ink,d*17-3,-43+d*8,6,45);box(timber[1],d*17-2,-43+d*8,3,44)}
    line(dark,-19,-52,18,-34,6);line(ivory,-19,-53,18,-35,2)
    if(!open){
      poly('#ac5e37',-13,-45,15,-31,15,7,-13,-7)
      poly('#7f412e',-10,-42,11,-31,11,-13,-10,-23)
      poly('#a3d1d3',-8,-39,9,-30,9,-17,-8,-25)
      box('#ffd86b',9,-10,4,3)
    }
    const code=o.properties.zone.replace('Classroom ','')
    if(code.length===2){
      box('#23465b',-11,-62,24,14);box('#ecc48b',-10,-61,22,12)
      ctx.fillStyle=ink;ctx.font='bold 11px monospace';ctx.fillText(code,-6,-51)
    }
    box(o.state==='Locked'?'#f25035':'#86ddbd',-5,-46,10,4);return
  }
  if(k==='cabinet'||k==='locker'){
    stamp(k==='locker'?'prop.storage':'object.cabinet',v%4?'blue':'green',1.18)
    if(open){box(ink,-14,-36,12,26);box(ivory,-13,-22,10,3);box('#598e9c',-22,-34,8,27)}
    if(o.state==='Locked')box('#fd6543',-10,-21,5,5)
    return
  }
  if(k==='chair'||k==='bench'){
    if(o.state==='Pulled out')ctx.translate(-7,5)
    if(k==='bench'){
      for(const x of [-25,16]){
        box(ink,x,-10+x/2,4,12)
        box(ink,x+7,-14+x/2,4,12)
      }
      for(let j=0;j<3;j++){
        const x=-28+j*5,y=-22-j*2.5
        line(dark,x,y,x+48,y+24,6);line(timber[0],x,y,x+48,y+24,3)
      }
      for(const x of [-14,25])box(ink,x,-34+x/2,3,21)
      for(let j=0;j<2;j++)line(timber[1],-18,-43+j*6,30,-19+j*6,5)
    }else stamp('prop.seat','blue',.82)
    return
  }
  if(k==='desk'||k==='table'||k==='computer'){
    stamp('prop.table','brown',1.23)
    if(k==='computer'){
      box(ink,-3,-30,7,9);box('#283448',-11,-44,25,17)
      box(o.state==='Powered'&&powered?'#68dce1':'#152531',-9,-42,21,13)
      if(o.state==='Broken'){line('#fa675a',-4,-39,5,-32,2);line('#fa675a',5,-39,-4,-32,2)}
      box('#ecede1',-8,-23,18,4)
    }else if(k==='desk'&&(v%3||o.state==='Searched')){
      poly(ivory,-11,-26,-2,-31,9,-26,0,-21);line(steel,-5,-26,-1,-28);line('#cc593b',4,-21,11,-25,2)
      if(o.state==='Searched')box(dark,-10,-18,12,6)
    }else if(k==='table'){oval(ivory,0,-26,8,4);oval('#d36834',0,-27,5,2)}
    return
  }
  if(k==='shelf'||k==='counter'){
    prism(p,0,8,22,k==='shelf'?37:20,timber)
    if(k==='shelf'){
      for(const y of [-28,-12])for(let i=0;i<6;i++){
        box(['#3e6c71',ivory,'#bd5743','#644550'][(i+v)%4],-20+i*3,y+i*1.5,3,11)
        box(ivory,-20+i*3,y+i*1.5+2,2,1)
      }
      for(let j=0;j<4;j++)line('#602d2455',4+j*5,-31-j*2.5,4+j*5,5-j*2.5)
      line('#f4b579',2,3,20,-6,2)
    }else {oval(ivory,-4,-23,10,5);box('#b34326',5,-34,6,8)}
    return
  }
  if(k==='book'){stamp('prop.table');box('#b34e38',-9,-28,19,11);box(ivory,-7,-27,open?16:7,9);box(dark,0,-27,1,10);return}
  if(k==='board'||k==='sign'){
    for(const x of [-18,15])box(dark,x,-39,4,40)
    box('#895832',-28,-48,56,30);box('#255857',-26,-46,52,26)
    if(k==='board'){
      for(const y of [-41,-35,-29])line('#d1dcca',-20,y,y+36,y)
      line(ivory,8,-27,19,-41);line(ivory,19,-41,21,-27);line(ivory,8,-27,21,-27)
    }else {ctx.font='bold 12px monospace';ctx.fillStyle=ivory;ctx.fillText('SCHOOL',-21,-29)}
    return
  }
  if(k==='switch'){box(steel,-6,-26,12,23);box(white,-5,-25,10,15);box(powered&&o.state==='On'?'#47bd8a':'#d45635',-3,-23,6,8);return}
  if(k==='lamp'||k==='hoop'){
    box(ink,-2,-51,5,52)
    if(k==='hoop'){box(white,-16,-58,32,21);box('#d74e34',-9,-48,18,11);oval(ink,0,-36,12,5);oval('#ff9856',0,-35,9,3)}
    else {box(steel,-8,-60,16,19);box('#ffe79c',-6,-57,12,12);poly(ink,-11,-59,0,-68,12,-59)}
    return
  }
  if(k==='slide'){
    for(const x of [6,20])box('#346582',x,-34,4,32)
    for(let y=-30;y<0;y+=7)box(steel,7,y,14,3)
    poly('#e06933',6,-36,21,-34,-10,5,-30,1);line('#ffc549',6,-36,-30,0,4);return
  }
  if(k==='swing'){
    for(const x of [-20,20]){line('#c96335',x-8,0,x,-48,4);line('#cc8042',x+7,0,x,-48,4)}
    box('#f7ad44',-21,-49,44,4);for(const x of [-8,8])box(ink,x,-45,2,35)
    box(navy[1],-12,-12,26,5);return
  }
  if(k==='fountain'){
    oval(steel,0,-3,31,16);oval(ivory,0,-9,32,16);oval('#52b6ba',0,-9,27,13)
    box('#e6d9bc',-5,-26,10,20);oval(ivory,0,-25,16,8);oval('#7fd7d1',0,-27,13,6)
    for(let i=-1;i<=1;i++)line(white,0,-46,i*12,-31,2)
    return
  }
  if(k==='barrier'){stamp('object.crate');for(let x=-16;x<13;x+=8)line('#ffcc44',x,-20,x+6,-13,4);return}
  box(ink,-11,-16,22,17);box('#c44932',-9,-14,18,13);box(ivory,-7,-9,14,2)
}
export function atlas(theme='School'){
  const cache=new Map<string,HTMLCanvasElement>()
  function get(key:string,draw:(c:Ctx)=>void){
    if(!cache.has(key)){
      const ctx=surface(104,124)
      ctx.translate(52,100);draw(ctx)
      cache.set(key,ctx.canvas)
    }
    return cache.get(key)!
  }
  return {
    wall:(v:number,outside:boolean,sandstone:boolean,hull:boolean,zone:string)=>{
      const skin=theme!=='City'?theme:zone==='Market'?'Market':zone==='Gas station'?'Depot':theme
      return crop(skin,'wall',v%3)??get('wall'+v+outside+sandstone+hull+skin,c=>wall(pen(c),v,outside,sandstone,hull,skin))
    },
    prop:(o:Item,power:boolean,v:number)=>objectFrame(theme,o,v)??get(o.type+o.state+power+v+o.name,c=>{if(!detail(pen(c),o,theme,v,power))furniture(c,o,power,v)}),
    avatar:(a:Walker,v:number,f:number)=>get(a.role+v+':'+f,c=>actor(pen(c),a.role,v,f))
  }
}
