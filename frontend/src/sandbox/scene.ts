import Phaser from 'phaser'
import {AGENT,arrange,type Point,type World} from './world'
import {bands} from './landscape'
import {ground,materials} from './terrain'
import {sprite,sprites,props} from './sprites'
import {cameraControls} from './camera'
import {ambience} from './effects'
import {pen,surface} from './pixel'

type Controls=ReturnType<typeof cameraControls>
export type Handle = {
  zoom:(factor:number)=>void
  reset:()=>void
  select:(id:string|null,focus?:boolean)=>void
}
type Callbacks = {
  ready:(handle:Handle,missing:string[])=>void
  selected:(id:string|null)=>void
  percent:(value:number)=>void
  failed:()=>void
}

// Phaser tears a game down on the next frame. Wait for that event before reusing its canvas pool.
let retired=Promise.resolve()
export async function mount(host:HTMLElement,world:World,signal:AbortSignal,ui:Callbacks) {
  await retired
  if(signal.aborted) return
  const layout=arrange(world)
  let controls:Controls|undefined
  let frame:((time:number)=>void)|undefined
  const game=new Phaser.Game({
    type:Phaser.CANVAS, parent:host, width:host.clientWidth,height:host.clientHeight,
    pixelArt:true, transparent:true, banner:false, audio:{noAudio:true},
    input:{keyboard:false,mouse:false,touch:false,gamepad:false}, autoFocus:false,
    scale:{mode:Phaser.Scale.NONE}, fps:{target:60},
    scene:{
      create(this:Phaser.Scene) {
        if(signal.aborted) return
        try {
          const stage=build(this,host,world,layout,ui)
          controls=stage.controls
          frame=stage.frame
        } catch(error) { console.error(error);ui.failed() }
      },
      update(_time:number,delta:number) {
        if(signal.aborted) return
        controls?.update(delta)
        frame?.(_time)
      },
    }
  })
  signal.addEventListener('abort',()=>{
    controls?.dispose()
    retired=new Promise<void>(resolve=>game.events.once(Phaser.Core.Events.DESTROY,()=>resolve()))
    game.destroy(true)
  },{once:true})
}

function build(scene:Phaser.Scene,host:HTMLElement,world:World,layout:ReturnType<typeof arrange>,ui:Callbacks) {
  const {bounds,actors}=layout
  const missing=new Set<string>()
  for(const cell of layout.cells) if(!Object.hasOwn(materials,cell.asset)) missing.add(cell.asset)
  if(layout.layered) {
    for(const {row,canvas,left,top} of bands(world,layout)){
      const key='terrain-'+row
      scene.textures.addCanvas(key,canvas)
      scene.add.image(left,top,key).setOrigin(0).setDepth(row*4)
    }
  } else {
    scene.textures.addCanvas('ground',ground(world,layout))
    scene.add.image(bounds.left,bounds.top,'ground').setOrigin(0)
  }
  const shadow=surface(56,22)
  const brush=pen(shadow)
  for(let i=0;i<5;i++) brush.oval('#0b162d20',28,11,27-i*3,10-i)
  scene.textures.addCanvas('shade',shadow.canvas)

  const still=matchMedia('(prefers-reduced-motion: reduce)').matches
  const nodes=actors.map((actor,index)=>{
    const variant=actor.sprite==='object.tree'?(world.seed+index)%4:0
    const art=actor.sprite==='object.tree' && world.plan.features?.pine ? 'object.pine'
      :actor.sprite==='prop.plant' && actor.id.startsWith('flowers_') ? 'object.flowers' : actor.sprite
    const texture=art+'-'+variant+'-'+(actor.color??'neutral')
    if(!Object.hasOwn(sprites,actor.sprite) && !Object.hasOwn(props,actor.sprite)) missing.add(actor.sprite)
    if(!scene.textures.exists(texture)) scene.textures.addCanvas(texture,sprite(art,variant,actor.color,actor.id===AGENT ? world.plan.features?.equipment : undefined))
    const {x,y}=actor.at
    if(world.plan.site || world.plan.setting!=='space') scene.add.image(x+3,y,'shade').setDepth(layout.layered ? actor.row*4+1 : 1).setScale(actor.id===AGENT ? .65 : 1)
    const image=scene.add.image(x,y,texture).setOrigin(.5,70/80).setDepth(layout.layered ? actor.row*4+2+index/actors.length : 10+index)
    const float=['drift','orbit','rotate'].includes(actor.animation)
    const pulse=['pulse','blink','bubble','ripple'].includes(actor.animation)
    return {actor,image,float,pulse}
  })
  const front=[...nodes].reverse()
  const avatar=nodes.find(n=>n.actor.id===AGENT)!
  const goal=nodes.find(n=>n.actor.id===world.objective_target_id)
  const marker=scene.add.graphics().setDepth(5010)
  const label=scene.add.text(0,0,'AIG',{fontFamily:'monospace',fontStyle:'bold',fontSize:'11px',
    color:'#ffffff',backgroundColor:'#192329',padding:{x:4,y:1}}).setOrigin(.5,1).setDepth(5020)
  const highlight=scene.add.graphics().setDepth(5000)
  let selected:typeof avatar|undefined
  function select(id:string|null,focus=false){
    selected=nodes.find(n=>n.actor.id===id)
    ui.selected(selected?.actor.id??null)
    if(selected && focus) controls.center({x:selected.image.x,y:selected.image.y-20})
  }
  function pick(p:Point) {
    const hit=front.find(({image})=>{
      const {x:dx,y:dy}=image.getWorldTransformMatrix().applyInverse(p.x,p.y)
      const x=Math.floor(dx+40),y=Math.floor(dy+70)
      return x>=0 && y>=0 && x<80 && y<80 && scene.textures.getPixelAlpha(x,y,image.texture.key)>0
    }) ?? front.find(({image})=>Math.abs(p.x-image.x)+2*Math.abs(p.y-image.y)<27)
    select(hit?.actor.id??null)
  }
  const controls=cameraControls(scene,host,layout,pick,ui.percent)
  const effects=ambience(scene,world)
  function frame(time:number) {
    const z=scene.cameras.main.zoom
    const t=still?0:time*.002
    const visible=[avatar,selected]
    for(const {image,actor,float,pulse} of nodes){
      if(float) image.y=actor.at.y+(still?0:Math.round(Math.sin(t+actor.row)*2))
      if(actor.animation==='sway' && !still) image.rotation=.025*Math.sin(t*.64+actor.row)
      const covers=visible.some(n=>n && image.depth>n.image.depth &&
        Math.abs(image.x-n.image.x)<29 && image.y-n.image.y<(actor.sprite==='object.tree'?58:30))
      image.alpha=covers ? .38 : pulse && !still ? .9+.1*Math.sin(t) : 1
    }
    const a=avatar.actor.at
    label.setPosition(a.x,a.y-48-5/z).setScale(1/z)
    marker.clear().fillStyle(0x192329).fillTriangle(a.x-4/z,a.y-48-5/z,a.x+4/z,a.y-48-5/z,a.x,a.y-48)
    if(goal) {
      const {x,y}=goal.image
      const cy=y-47-7/z+(still?0:Math.sin(t)*2)
      marker.lineStyle(2/z,0xffde79).fillStyle(0x483921,.9)
      const diamond=[{x,y:cy-6/z},{x:x+5/z,y:cy},{x,y:cy+6/z},{x:x-5/z,y:cy}]
      marker.fillPoints(diamond,true).strokePoints(diamond,true)
    }
    highlight.clear()
    if(selected) {
      const {x,y}=selected.actor.at
      highlight.lineStyle(2/z,0xffffff).strokePoints([{x:x-31,y},{x,y:y-15},{x:x+31,y},{x,y:y+15}],true)
    }
    effects(time)
  }
  ui.ready({zoom:controls.zoom,reset:controls.reset,select},[...missing])
  return {controls,frame}
}
