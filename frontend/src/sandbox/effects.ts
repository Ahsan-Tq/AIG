import type Phaser from 'phaser'
import type { World } from './world'
import { random } from './pixel'

export function ambience(scene:Phaser.Scene, world:World) {
  const tint:Record<string,number>={
    'effect.night':0x202560,'effect.fog':0xc7d9dc,'effect.rain':0x295484,
    'effect.dim':0x141933,'effect.abandoned':0x103441,'effect.dark':0x081126,
    'effect.radiation':0x793957,'effect.nebula':0x572998,
  }
  const key=world.effect
  const layer=scene.add.graphics().setDepth(10000).setScrollFactor(0)
  const rand=random(world.seed)
  const rain=Array.from({length:72},()=>[rand(),rand()])
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches
  return (ms:number)=>{
    const {width:w,height:h,zoom}=scene.cameras.main
    layer.clear().setPosition(w/2,h/2).setScale(1/zoom)
    if(tint[key]) layer.fillStyle(tint[key],key==='effect.dark' || key==='effect.night' ? .32 : .13)
      .fillRect(-w/2,-h/2,w,h)
    if(key==='effect.rain'){
      layer.lineStyle(1,0xb6dcf8,.48)
      for(const [u,v] of rain){
        const y=((v+(still?0:ms/1700))%1-.5)*h, x=(u-.5)*w-y*.19
        layer.lineBetween(x,y,x-2,y+10)
      }
    }
  }
}
