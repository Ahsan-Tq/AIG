import Phaser from 'phaser'
import { makeTextures } from './sprites'
import type { Snapshot } from './types'

export function createHabitat(host: HTMLElement, initial: Snapshot, edit: (cell:number)=>void) {
  let state = initial
  let editing = false
  let render: ((speed:number)=>void) | undefined
  let cameraControl: ((factor:number)=>void) | undefined
  const size = initial.size
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const point = (cell:number) => {
    const x=cell%size, y=Math.floor(cell/size)
    return {x:(x-y)*32, y:(x+y-size+1)*16}
  }
  class Island extends Phaser.Scene {
    create() {
      makeTextures(this)
      const camera=this.cameras.main
      const frame=()=>Math.min(this.scale.width/(size*64+44),this.scale.height/(size*32+104))
      const fit=()=>{
        camera.stopFollow()
        camera.resetFX()
        camera.setZoom(frame()).centerOn(0,-14)
      }
      fit()
      let width=host.clientWidth, height=host.clientHeight
      const resize=new ResizeObserver(()=>{
        if(width===host.clientWidth && height===host.clientHeight) return
        width=host.clientWidth
        height=host.clientHeight
        this.scale.resize(width,height)
        fit()
      })
      resize.observe(host)
      const zoom=(factor:number)=>{
        if (!factor) return fit()
        const value=Phaser.Math.Clamp(camera.zoom*factor,frame()*.7,frame()*4)
        camera.zoomTo(value,reduced?0:180,'Sine.easeInOut',true)
      }
      cameraControl=zoom
      const art=(x:number,y:number,key:string)=>this.add.image(x,y,key)
        .setOrigin(.5,51/72).setScale(2)
      const tiles=Array.from({length:size*size},(_,cell)=>{
        const {x,y}=point(cell)
        return art(x,y,'tile0').setDepth(y-1000)
      })
      const items=new Map<number,Phaser.GameObjects.Image>()
      const hero=art(0,0,'agent0')
      const beacon=this.add.graphics().setDepth(505)
      beacon.fillStyle(0xfffbe7).fillTriangle(-6,-6,6,-6,0,1)
      const cursor=this.add.graphics().setDepth(500)
      const selection=this.add.graphics().setDepth(-400)
      const outline=(g:Phaser.GameObjects.Graphics,cell:number,alpha:number)=>{
        const {x,y}=point(cell)
        g.lineStyle(2,0xfffce0,alpha)
        g.strokePoints([{x:x-31,y},{x,y:y-15},{x:x+31,y},{x,y:y+15}],true)
      }
      let lastCell=state.world.cell
      let lastTick=-1
      let walking=false
      render=(speed)=>{
        const w=state.world
        const next=point(w.cell)
        if (lastTick < 0 || w.tick === 0) {
          tiles.forEach((tile,i)=>{
            const x=i%size, y=Math.floor(i/size)
            const trail=(x===6 && y>1 && y<11) || (y===6 && x>2 && x<11)
            const base=w.objects[i]==='water'?10:trail?5:0
            tile.setTexture('tile'+(base+Math.floor(Math.abs(Math.sin(i*327+w.seed))*25)%5))
          })
        }
        for (const [id,image] of items) {
          if (image.texture.key!==w.objects[id]) { image.destroy(); items.delete(id) }
        }
        for (const [key,kind] of Object.entries(w.objects)) {
          const id=Number(key)
          if (kind==='water' || items.has(id)) continue
          const {x,y}=point(id)
          const image=art(x,y,kind).setDepth(y)
          if (kind==='tree') image.setScale(1.6+(id%5)*.14)
          items.set(id,image)
        }
        selection.clear()
        outline(selection,w.cell,.95)
        const animate=lastTick>=0 && lastTick+1===w.tick && lastCell!==w.cell && !reduced
        this.tweens.killTweensOf(hero)
        walking=animate
        if (animate) {
          hero.setFlipX(next.x<hero.x)
          this.tweens.add({targets:hero,...next,duration:Math.min(500,600/speed),ease:'Sine.easeInOut',
            onComplete:()=>{walking=false}})
        } else hero.setPosition(next.x,next.y)
        lastCell=w.cell
        lastTick=w.tick
        for (const image of items.values()) {
          const occludes=image.y>next.y && image.y-next.y<85 && Math.abs(image.x-next.x)<30
          image.setAlpha(occludes ? .42 : 1)
        }
      }
      render(1)
      this.events.on('update',(time:number)=>{
        hero.setDepth(hero.y+1).setTexture('agent'+(walking?1+Math.floor(time/100)%2:0))
        hero.setOrigin(.5,51/72)
        beacon.setPosition(hero.x,hero.y-57+(reduced?0:Math.sin(time/290)*3))
      })
      const locate=(p:Phaser.Input.Pointer)=>{
        const v=camera.getWorldPoint(p.x,p.y)
        const x=Math.round(v.y/32+v.x/64+(size-1)/2)
        const y=Math.round(v.y/32-v.x/64+(size-1)/2)
        return x>=0 && y>=0 && x<size && y<size ? y*size+x : undefined
      }
      let drag=false
      this.input.on('pointerdown',()=>{drag=false})
      this.input.on('pointermove',(p:Phaser.Input.Pointer)=>{
        cursor.clear()
        if(p.isDown && (drag || p.getDistance()>4)) {
          drag=true
          camera.scrollX-=(p.x-p.prevPosition.x)/camera.zoom
          camera.scrollY-=(p.y-p.prevPosition.y)/camera.zoom
          return
        }
        const tile=locate(p)
        if(editing && tile!==undefined) outline(cursor,tile,1)
      })
      this.input.on('gameout',()=>cursor.clear())
      this.input.on('pointerup',(p:Phaser.Input.Pointer)=>{
        const tile=locate(p)
        if(editing && !drag && tile!==undefined) edit(tile)
      })
      this.input.on('wheel',(_:unknown,__:unknown,___:number,dy:number)=>zoom(dy>0 ? .85 : 1.18))
      const key=(e:KeyboardEvent)=>{
        const shift=45/camera.zoom
        switch(e.key) {
          case 'ArrowLeft': camera.scrollX-=shift; break
          case 'ArrowRight': camera.scrollX+=shift; break
          case 'ArrowDown': camera.scrollY+=shift; break
          case 'ArrowUp': camera.scrollY-=shift; break
          case 'Home': fit(); break
          case '+': case '=': zoom(1.2); break
          case '-': zoom(.8); break
          default: return
        }
        e.preventDefault()
      }
      host.addEventListener('keydown',key)
      this.events.once('destroy',()=>{
        resize.disconnect()
        host.removeEventListener('keydown',key)
      })
    }
  }
  const game=new Phaser.Game({
    parent:host, type:Phaser.CANVAS, transparent:true, pixelArt:true, banner:false,
    scale:{mode:Phaser.Scale.NONE,width:host.clientWidth,height:host.clientHeight},
    fps:{target:45,forceSetTimeOut:true},audio:{noAudio:true},scene:Island,
  })
  return {
    update(next:Snapshot,speed:number){state=next;render?.(speed)},
    editMode(enabled:boolean){editing=enabled},
    zoom(factor:number){cameraControl?.(factor)},
    destroy(){game.destroy(true)},
  }
}
