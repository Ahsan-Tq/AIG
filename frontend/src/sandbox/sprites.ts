import type Phaser from 'phaser'

// One logical pixel is two world units. Each sprite has a bottom-center anchor.
export function makeTextures(scene: Phaser.Scene) {
  function sprite(key: string, draw: (g: CanvasRenderingContext2D) => void) {
    const texture = scene.textures.createCanvas(key, 48, 72)!
    const g = texture.context
    g.translate(24, 51)
    draw(g)
    texture.refresh()
  }
  function brush(g: CanvasRenderingContext2D) {
    const box = (x:number,y:number,w:number,h:number,color:string) => {
      g.fillStyle=color
      g.fillRect(x,y,w,h)
    }
    const oval = (x:number,y:number,w:number,h:number,color:string) => {
      for (let i=-h;i<=h;i++) {
        const r=Math.round(w*Math.sqrt(1-(i/(h+.35))**2))
        box(x-r,y+i,2*r+1,1,color)
      }
    }
    const shadow = (r:number) => oval(1,0,r,Math.max(1,Math.floor(r*.34)),'#1d342e66')
    return {box,oval,shadow}
  }
  const grass=['#98b665','#95b262','#90ae60','#a0bb69','#89a85d']
  for (let n=0;n<15;n++) sprite('tile'+n,g=>{
    const {box}=brush(g)
    const water=n>=10, sand=n>=5 && !water
    const face=water?'#4da5a2':sand?'#c5b37b':grass[n%5]
    for (let i=0;i<16;i++) {
      const w=2*(i<8 ? i+1 : 16-i)
      box(-w,i-8,w*2,1,face)
      if (i<8) continue
      const x=w-2
      for (const side of [-1,1]) {
        const left=side<0?-x-2:x
        box(left,i-7,2,10,side<0?'#795941':'#503f36')
        box(left,i-7,2,5+(i+n)%3,side<0?'#9c7452':'#75503d')
        box(left,i-7,2,2+(i+n)%2,water?'#307678':side<0?'#658848':'#496239')
      }
    }
    for (let i=1;i<19;i++) {
      const x=((i*17+n*7)%13)-6, y=((i*7+n*19)%13)-6
      box(x-y,Math.floor((x+y)/2),i%4===0?2:1,1,water?'#a3d6bd77':i%2?'#fff3a62e':'#3d612e2c')
    }
    if (water) {
      box(-8,-1,6,1,'#afe2cc')
      box(3,2,5,1,'#77cfc1')
    } else if (!sand && n%2===0) {
      box(4,-2,1,3,'#6b913f')
      box(3,-1,3,1,'#799f44')
      if (!n) box(4,-3,2,2,'#fff1b8')
    }
  })
  sprite('tree',g=>{
    const {box,shadow}=brush(g)
    shadow(10)
    box(-3,-18,6,19,'#4a392e')
    box(-2,-16,2,15,'#965f3c')
    box(-4,-2,2,3,'#684633')
    for (let layer=0;layer<4;layer++) {
      const base=-8-layer*7, width=13-layer*2
      for (let y=0;y<=15;y++) {
        const r=Math.floor(width*(y/15)**1.4)
        for(let x=-r;x<=r;x++) {
          const jag=Math.abs(x*7+layer*2)%5
          const tone=x+r*.2+Math.sin(x*2+layer)*1.8
          const color=tone<-r*.52?'#80ad58':tone<0?'#508949':tone<r*.65?'#326b48':'#265445'
          box(x,base-15+y,1,2+jag%3,y>13?'#22483c':color)
        }
      }
    }
  })
  sprite('rock',g=>{
    const {oval,shadow,box}=brush(g)
    shadow(10)
    oval(0,-4,9,5,'#4b5653')
    oval(-1,-6,8,5,'#7e8981')
    oval(-4,-8,5,3,'#afb4a2')
    box(-6,-10,5,1,'#dad5b6')
    box(3,-7,2,5,'#626d6d')
    oval(8,-1,3,2,'#696f68')
    box(6,-3,3,1,'#b8bba8')
  })
  sprite('crystal',g=>{
    const {box,shadow}=brush(g)
    shadow(6)
    for (const [x,h] of [[-4,8],[4,10],[0,15]]) {
      for(let i=0;i<h;i++) {
        const r=Math.min(2,Math.floor(i/2),h-i)
        box(x-r,i-h,2*r+1,1,'#ac652d')
        box(x-r,i-h,r+1,1,'#ffd062')
        box(x-r,i-h,1,1,'#fff2a2')
      }
    }
    box(6,-17,1,5,'#fff9d6')
    box(4,-15,5,1,'#fff9d6')
  })
  sprite('spring',g=>{
    const {oval,box,shadow}=brush(g)
    shadow(11)
    oval(0,-3,10,5,'#526260')
    oval(0,-5,10,4,'#a6a893')
    oval(0,-5,8,3,'#286d76')
    oval(0,-4,7,2,'#64d7c7')
    box(-5,-5,5,1,'#defbdc')
    box(-2,-11,2,6,'#89eee1')
    box(1,-14,1,4,'#cff4e8')
    box(-4,-15,2,2,'#b7fff4')
  })
  sprite('fungus',g=>{
    const {oval,box,shadow}=brush(g)
    shadow(7)
    for (const [x,y,r] of [[-3,-7,5],[4,-4,3]]) {
      box(x-1,y,3,-y,'#f3d5a0')
      oval(x,y-1,r,r-2,'#a34236')
      oval(x-1,y-2,r-1,r-2,'#e56744')
      box(x-2,y-3,2,2,'#ffeab6')
      box(x+1,y-2,1,1,'#ffeab6')
    }
  })
  sprite('bloom',g=>{
    const {oval,box,shadow}=brush(g)
    shadow(7)
    for (const [x,y] of [[0,-12],[-5,-7],[4,-6]]) {
      box(x,y,1,-y,'#346442')
      oval(x+1,y+4,3,1,'#4e833d')
      oval(x,y,3,1,'#d57096')
      oval(x,y-1,1,3,'#ffacc3')
      box(x-1,y-1,2,2,'#ffe297')
    }
  })
  sprite('forge',g=>{
    const {box,shadow}=brush(g)
    shadow(15)
    box(-11,-16,22,17,'#553c32')
    box(-10,-15,13,14,'#bb8150')
    box(-8,-12,8,12,'#473331')
    box(-7,-7,6,6,'#ec7938')
    box(-6,-5,4,3,'#ffcf63')
    box(5,-31,5,16,'#665453')
    box(4,-32,7,3,'#a29278')
    for(let i=0;i<10;i++) {
      box(-4-i,-25+i,9+i*2,3,'#623731')
      box(-4-i,-25+i,7+i,2,i%3?'#c5673c':'#e28c4e')
      box(3,-25+i,2+i,2,'#954735')
    }
    box(-13,-15,26,2,'#4d3b35')
    box(-10,0,12,2,'#ad9a7a')
    box(5,-11,4,5,'#ffbd5a')
    box(7,-11,1,5,'#754a37')
  })
  for(let i=0;i<3;i++) sprite('agent'+i,g=>{
    const {box,oval,shadow}=brush(g)
    shadow(6)
    const dark='#253644'
    box(-4,-6,3,7-(i===1?3:0),dark)
    box(2,-6,3,7-(i===2?3:0),dark)
    box(-5,-13,11,9,dark)
    box(-4,-11,9,6,'#e8e6d1')
    box(-7,-12,3,7,'#79513a')
    box(-9,-13,10,3,'#cf4e36')
    box(-11,-12,4,2,'#f67a43')
    oval(0,-17,7,6,dark)
    oval(0,-18,6,5,'#fcf9dd')
    box(-3,-19,10,6,dark)
    box(-2,-19,7,1,'#588695')
    box(0,-17,1,2,'#c2ffed')
    box(4,-17,1,2,'#c2ffed')
    box(-5,-24,1,4,dark)
    box(-6,-25,3,2,'#ea7143')
  })
}
