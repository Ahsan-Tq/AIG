// Original pixel primitives. Texture callbacks can be replaced with another painter.
export function surface(width:number,height:number) {
  const canvas=document.createElement('canvas')
  canvas.width=width
  canvas.height=height
  const ctx=canvas.getContext('2d')!
  ctx.imageSmoothingEnabled=false
  return ctx
}

export function random(seed:number) {
  return ()=> ((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
}

export function pen(ctx:CanvasRenderingContext2D) {
  function box(color:string,x:number,y:number,w=1,h=1) {
    ctx.fillStyle=color
    ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))
  }
  function oval(color:string,x:number,y:number,rx:number,ry:number) {
    for(let i=-ry;i<=ry;i++) {
      const r=Math.round(rx*Math.sqrt(1-(i/(ry+.35))**2))
      box(color,x-r,y+i,r*2+1)
    }
  }
  function line(color:string,x:number,y:number,u:number,v:number,size=1) {
    const n=Math.max(1,Math.abs(x-u),Math.abs(y-v))
    for(let i=0;i<=n;i++) box(color,x+(u-x)*i/n,y+(v-y)*i/n,size,size)
  }
  function poly(color:string,...points:number[]) {
    const ys=points.filter((_,i)=>i%2)
    for(let y=Math.min(...ys);y<Math.max(...ys);y++) {
      const xs=[]
      for(let i=0;i<points.length;i+=2) {
        const j=(i+2)%points.length
        const a=points[i+1], b=points[j+1]
        if ((y>=a)!==(y>=b)) xs.push(points[i]+(y-a)*(points[j]-points[i])/(b-a))
      }
      xs.sort((a,b)=>a-b)
      for(let i=0;i<xs.length;i+=2) box(color,Math.round(xs[i]),y,Math.round(xs[i+1])-Math.round(xs[i]))
    }
  }
  return {box,oval,line,poly}
}
export type Pen=ReturnType<typeof pen>
