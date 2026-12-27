import {fit,zoomAt} from './world'
import type {Layout,Point,View} from './world'
import type Phaser from 'phaser'

export function cameraControls(scene:Phaser.Scene, container:HTMLElement, layout:Layout,
                               pick:(point:Point)=>void, report:(percent:number)=>void) {
  const canvas=scene.game.canvas
  const camera=scene.cameras.main
  let width=container.clientWidth,height=container.clientHeight
  let base=fit(layout.bounds,width,height)
  let target={...base}, view={...base}
  let drag: {x:number;y:number;id:number;start:View;moving:boolean}|undefined
  const events=new AbortController()
  const {signal}=events
  const reset=()=>{target={...base}}
  function zoom(factor:number, offset={x:0,y:0}) {
    target=zoomAt(target,factor,offset,base.zoom)
  }
  function center(point:Point) {
    target={...point,zoom:Math.max(base.zoom,1.8)}
  }
  const observer=new ResizeObserver(()=>{
    const w=container.clientWidth, h=container.clientHeight
    if (!w || !h || (w===width && h===height)) return
    const fitted=target.x===base.x && target.y===base.y && target.zoom===base.zoom
    width=w
    height=h
    scene.scale.resize(w,h)
    base=fit(layout.bounds,w,h)
    if (fitted) reset()
    else zoom(1)
  })
  observer.observe(container)
  canvas.addEventListener('pointerdown',e=>{
    if (e.button!==0 || drag) return
    canvas.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:{...view},moving:false}
    target={...view}
  },{signal})
  canvas.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId) return
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y
    if(!drag.moving && Math.hypot(dx,dy)<4) return
    drag.moving=true
    const start=drag.start
    target={x:start.x-dx/start.zoom,y:start.y-dy/start.zoom,zoom:start.zoom}
  },{signal})
  canvas.addEventListener('pointerup',e=>{
    if(drag?.id!==e.pointerId) return
    if(!drag.moving) pick({x:view.x+(e.offsetX-width/2)/view.zoom,y:view.y+(e.offsetY-height/2)/view.zoom})
    drag=undefined
  },{signal})
  canvas.addEventListener('lostpointercapture',()=>{drag=undefined},{signal})
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    if(!drag) zoom(Math.exp(-Math.sign(e.deltaY)*.16),{x:e.offsetX-width/2,y:e.offsetY-height/2})
  },{signal,passive:false})
  container.addEventListener('keydown',e=>{
    if(e.ctrlKey || e.metaKey || e.altKey) return
    const step=56/target.zoom
    switch(e.key) {
      case 'ArrowLeft':target.x-=step;break
      case 'ArrowRight':target.x+=step;break
      case 'ArrowUp':target.y-=step;break
      case 'ArrowDown':target.y+=step;break
      case '+': case '=':zoom(1.25);break
      case '-':zoom(.8);break
      case 'Home':reset();break
      default:return
    }
    e.preventDefault()
  },{signal})

  let previous=-1
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  function update(delta:number) {
    const t=reduced ? 1 : 1-Math.exp(-delta/(drag?30:82))
    for(const k of ['x','y','zoom'] as const){
      const d=target[k]-view[k]
      view[k]=Math.abs(d)<.0001 ? target[k] : view[k]+d*t
    }
    camera.setZoom(view.zoom).centerOn(view.x,view.y)
    const pct=Math.round(view.zoom/base.zoom*100)
    if(previous!==pct){ report(pct); previous=pct }
  }
  update(0)
  return {update,reset,zoom,center,dispose(){events.abort(); observer.disconnect()}}
}
