import {atlas, floors, px as projectX, py} from './art.ts'
import {N,at,xOf,yOf,type Walker,type Item} from './model.ts'
import {Session,stepTime,travel} from './simulation.ts'

type Point={x:number;y:number}
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(n,b))
const mix=(a:number,b:number,t:number)=>a+(b-a)*t

export function mount(canvas:HTMLCanvasElement,s:Session,preview:number|undefined,refresh:()=>void){
  const {map}=s,c=canvas.getContext('2d',{alpha:false})!,sprites=atlas(map.theme)
  const N=map.size??64,origin={x:N*32+32,y:144},px=(i:number)=>projectX(i,N)
  const at=(x:number,y:number)=>y*N+x,xOf=(i:number)=>i%N,yOf=(i:number)=>Math.floor(i/N)
  const levels=[...new Set(map.tiles.map(t=>t.level))].sort((a,b)=>b-a)
  const point=(i:number)=>({x:px(i),y:py(map,i)})
  const walls=map.tiles.flatMap((t,i)=>t.wall?[i]:[])
  const live=preview===undefined
  const center=live?undefined:point(preview)
  const floor=floors(map,center)
  if(center){origin.x=640-center.x;origin.y=448-center.y}
  let following=live, goal={...point(preview??s.aig.cell),z:live?1:.68},cam={...goal}
  let w=0,h=0,frame=0,dirty=true,hover=-1,drag:Point|undefined,down:Point|undefined
  let last=performance.now(),update=0,acc=0
  let hits:Item[]=[]
  const resize=new ResizeObserver(()=>{
    w=canvas.width=canvas.clientWidth
    h=canvas.height=canvas.clientHeight
    c.imageSmoothingEnabled=false
    dirty=true
  })
  if(live)resize.observe(canvas)
  else {
    w=canvas.width;h=canvas.height
    c.imageSmoothingEnabled=false
    cam.z=goal.z=.58
    cam.y=goal.y=cam.y-22
  }
  function zoom(factor:number,x=w/2,y=h/2){
    const z=clamp(goal.z*factor,.1,2.5)
    if(!following){
      goal.x+=(x-w/2)*(1/goal.z-1/z)
      goal.y+=(y-h/2)*(1/goal.z-1/z)
    }
    goal.z=z
  }
  let framed=false
  function follow(reset=false){following=true;if(reset)framed=false;if(reset||goal.z<.52)goal.z=1}
  function fit(){
    following=false
    goal={x:0,y:N*16-16,z:Math.min(w/(N*64+128),h/(N*32+180))}
  }
  function pan(dx:number,dy:number){
    following=false
    goal.x=clamp(goal.x+dx/goal.z,-N*32,N*32)
    goal.y=clamp(goal.y+dy/goal.z,-120,N*32)
  }
  function pick(e:PointerEvent){
    const x=(e.offsetX-w/2)/cam.z+cam.x,y=(e.offsetY-h/2)/cam.z+cam.y
    for(let j=hits.length-1;j>=0;j--){
      const o=hits[j],dx=Math.abs(x-px(o.cell)),dy=py(map,o.cell)-y
      const tall=['locker','door','cabinet','shelf','tree','board'].includes(o.type)
      if(dx<(tall?19:14)&&dy>=-6&&dy<(tall?42:18))return o.cell
    }
    for(const level of levels){
      const a=Math.round(x/64+(y+level*8)/32),b=Math.round(-x/64+(y+level*8)/32)
      if(a>=0&&a<N&&b>=0&&b<N&&map.tiles[at(a,b)].level===level)return at(a,b)
    }
    return -1
  }
  const abort=new AbortController(),opt={signal:abort.signal}
  if(live){
    canvas.addEventListener('wheel',e=>{
      e.preventDefault()
      zoom(Math.exp(-clamp(e.deltaY,-150,150)*.002),e.offsetX,e.offsetY)
    },{...opt,passive:false})
    canvas.addEventListener('pointerdown',e=>{
      canvas.focus({preventScroll:true})
      canvas.setPointerCapture(e.pointerId)
      down=drag={x:e.clientX,y:e.clientY}
    },opt)
    canvas.addEventListener('pointermove',e=>{
      if(drag&&down){
        if(Math.hypot(down.x-e.clientX,down.y-e.clientY)>4||drag!==down){
          pan(drag.x-e.clientX,drag.y-e.clientY)
          drag={x:e.clientX,y:e.clientY}
        }
        hover=-1
      }else hover=pick(e)
      dirty=true
    },opt)
    canvas.addEventListener('pointerleave',()=>{hover=-1;dirty=true},opt)
    canvas.addEventListener('pointercancel',()=>{drag=down=undefined},opt)
    canvas.addEventListener('pointerup',e=>{
      if(drag&&drag===down){
        const i=pick(e),o=map.objects.get(i)
        if(o)s.inspect(o)
        else if(i>=0&&!map.tiles[i].wall&&s.walk(i,map.tiles[i].zone))follow()
        dirty=true;refresh()
      }
      drag=down=undefined
    },opt)
    canvas.addEventListener('keydown',e=>{
      if(e.key==='Home')follow(true)
      else if(e.key==='+'||e.key==='=')zoom(1.25)
      else if(e.key==='-')zoom(.8)
      else if(e.key==='ArrowLeft')pan(-76,0)
      else if(e.key==='ArrowRight')pan(76,0)
      else if(e.key==='ArrowDown')pan(0,76)
      else if(e.key==='ArrowUp')pan(0,-76)
      else return
      e.preventDefault()
    },opt)
  }
  function location(a:Walker){
    const p=point(a.previous),q=point(a.cell),t=clamp(travel(a)+acc*a.pace,0,1)
    return {x:mix(p.x,q.x,t),y:mix(p.y,q.y,t)}
  }
  function oval(x:number,y:number,r:number,color:string){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,r,r/2,0,0,Math.PI*2);c.fill()
  }
  function label(text:string,x:number,y:number){
    c.font='bold 11px monospace'
    const half=Math.ceil(c.measureText(text).width/2)+7
    c.fillStyle='#141820e6';c.fillRect(x-half,y-15,half*2,20)
    c.textAlign='center';c.fillStyle='#fffcf0';c.fillText(text,x,y-1)
  }
  function cosmos(){
    c.fillStyle='#060719';c.fillRect(0,0,w,h)
    for(let j=0;j<950;j++){
      const x=((j*47.13-cam.x*.12)%w+w)%w,y=((j*j*13.67-cam.y*.1)%h+h)%h
      c.fillStyle=j%19?'#adbde985':'#ffe4bc'
      c.fillRect(x,y,j%19?1:2,j%19?1:2)
    }
  }
  function blackHole(i:number){
    if(Math.abs(px(i)-cam.x)>w/2/cam.z+300||Math.abs(py(map,i)-cam.y)>h/2/cam.z+220)return
    c.save()
    c.translate(px(i),py(map,i)-32)
    c.rotate(-.23)
    for(let j=12;j>0;j--){
      oval(0,0,108+j*14,'#9a3e9b0a')
      oval(0,0,158+j*9,'#fc55120b')
    }
    function ring(r:number,b:number,width:number,color:string){
      c.strokeStyle=color;c.lineWidth=width;c.beginPath()
      c.ellipse(0,0,r,b,0,0,Math.PI*2);c.stroke()
    }
    for(let j=0;j<28;j++)ring(121+j*5,18+j*.88,4,j%2?'#fe7e2690':'#ffbc5a90')
    for(let j=0;j<22;j++)ring(92+j*2,90+j*2,3,j%2?'#ff772a75':'#ec441566')
    ring(97,94,8,'#fff5be')
    c.fillStyle='#020109';c.beginPath();c.arc(0,0,94,0,Math.PI*2);c.fill()
    ring(90,90,2,'#ffc283')
    for(let j=0;j<12;j++){
      c.strokeStyle=j<4?'#fffadd':j<8?'#ffbc52':'#db491c99'
      c.lineWidth=4;c.beginPath()
      c.ellipse(0,-7,180+j*5,9+j*2,0,0,Math.PI);c.stroke()
    }
    for(let j=0;j<420;j++){
      const a=j*13.49+s.tick*.018*(1+j%4),r=155+j%105
      if(Math.sin(a)<0&&Math.abs(Math.cos(a)*r)<128)continue
      c.fillStyle=j%4?'#fff6a779':'#ff7626'
      c.fillRect(Math.cos(a)*r,Math.sin(a)*(r*.18)-5,3+j%9,2)
    }
    c.restore()
  }
  let cloud=0,mist=0,wet=0
  function draw(bot:Point){
    c.resetTransform()
    c.fillStyle='#1c2023';c.fillRect(0,0,w,h)
    if(map.gravity)cosmos()
    const z=cam.z,ox=Math.round(w/2-cam.x*z),oy=Math.round(h/2-cam.y*z)
    c.setTransform(z,0,0,z,ox,oy)
    if(map.gravity)blackHole(map.gravity)
    c.drawImage(floor,-origin.x,-origin.y)
    const vessel=map.vehicle
    if(vessel){
      for(const port of vessel.ports){
        const x=px(port),y=py(map,port)
        c.fillStyle='#f0d095';c.fillRect(x-26,y-5,52,9)
        for(const d of [-22,19]){c.fillStyle='#674636';c.fillRect(x+d,y-16,6,24)}
      }
      const p=vessel.aboard?bot:point(vessel.cell)
      c.save();c.translate(p.x,p.y+Math.sin(s.tick/6)*2)
      c.fillStyle=vessel.kind==='Boat'?'#b56131':'#9aaac9'
      c.beginPath();c.moveTo(-38,-10);c.lineTo(34,-6);c.lineTo(18,15);c.lineTo(-19,15);c.fill()
      c.fillStyle='#f4e6c3';c.fillRect(-33,-9,66,5)
      if(vessel.kind==='Boat'){
        c.fillStyle='#6a3d28';c.fillRect(-25,-46,3,38)
        c.fillStyle='#f4e6c3';c.beginPath();c.moveTo(-27,-44);c.lineTo(-43,-13);c.lineTo(-27,-13);c.fill()
      }
      if(vessel.kind==='Shuttle'){
        for(const d of [-1,1]){
          c.fillStyle='#98acc6';c.beginPath();c.moveTo(27,0);c.lineTo(-34,30*d);c.lineTo(-19,0);c.fill()
          c.fillStyle='#455874';c.fillRect(-37,d*17-4,28,9)
          c.fillStyle='#66e6ff';c.fillRect(-43,d*17-3,8,6)
        }
        c.fillStyle='#d4e6f2';c.fillRect(-26,-12,57,20)
        c.fillStyle='#375176';c.fillRect(12,-10,17,13)
        c.fillStyle='#92dcec';c.fillRect(14,-8,12,4)
      }
      c.restore()
      if(vessel.kind==='Boat'){
        c.fillStyle='#c8f3ff88'
        for(let j=0;j<1200;j++){
          const i=(j*137)%map.tiles.length
          if(map.tiles[i].floor==='ocean')c.fillRect(px(i)+9*Math.sin(j+s.tick/12),py(map,i)+3*Math.cos(j+s.tick/9),9+7*Math.sin(j+s.tick/8),2)
        }
      }
    }
    const queue:(Point&{image:HTMLCanvasElement;prop?:Item;person?:Walker;fade?:boolean})[]=[]
    const visible=({x,y}:Point)=>Math.abs(x-cam.x)<w/2/z+58&&Math.abs(y-cam.y)<h/2/z+110
    for(const i of walls){
      const p=point(i)
      if(!visible(p))continue
      const outer=map.theme==='Desert'?map.tiles[i].zone.charCodeAt(6)%2===1:!!map.tiles[i].exterior
      queue.push({...p,image:sprites.wall((xOf(i)+yOf(i))%6,outer,map.theme==='Desert',!!map.gravity,map.tiles[i].zone),fade:true})
    }
    for(const o of map.objects.values()){
      const p=point(o.cell)
      if(!visible(p))continue
      if(o.type==='singularity')continue
      if(o.name==='Crystal'&&o.state!=='Collected'){
        for(let j=1;j<=5;j++)oval(p.x,p.y,14*j,'#5cdaf11a')
      }
      const shadow=o.type==='tree'?27:15
      if(o.type==='tree'||o.type==='lamp'){
        const angle=(s.minute-150)/150
        oval(p.x+angle*15,p.y+6,shadow*1.25,'#18344538')
      }
      oval(p.x-3,p.y+3,shadow,'#22344740')
      queue.push({...p,image:sprites.prop(o,!s.outage,(o.type==='car'?Number(o.id.split('-')[1]):o.cell)%4),prop:o,fade:true})
    }
    for(const i of s.aig.route)oval(px(i),py(map,i),4,'#fffce2')
    for(const i of [hover,s.selected?.cell]){
      if(i===undefined||i<0)continue
      const {x,y}=point(i)
      c.beginPath();c.moveTo(x-31,y);c.lineTo(x,y-16);c.lineTo(x+31,y);c.lineTo(x,y+16);c.closePath()
      c.strokeStyle='#fffbd7';c.lineWidth=2/z;c.stroke()
    }
    function actor(a:Walker,index:number){
      const p=location(a)
      if(!visible(p))return
      const motion=a.delay>0&&a.previous!==a.cell
      const foot=motion?(Math.floor(s.tick/3)%2?1:-1):0
      queue.push({...p,person:a,image:sprites.avatar(a,index%4,foot)})
    }
    map.residents.forEach(actor)
    hits=[]
    queue.sort((a,b)=>a.y-b.y)
    for(const {x,y,image,prop,person,fade} of queue){
      if(prop)hits.push(prop)
      if(person)oval(x,y,12,'#21313e55')
      if(fade&&live&&Math.abs(x-bot.x)<43&&y>bot.y-3&&y-bot.y<74)c.globalAlpha=.21
      c.drawImage(image,Math.round(x)-52,Math.round(y)-100)
      c.globalAlpha=1
      if(prop?.type==='apparatus'&&!s.outage){
        c.fillStyle=prop.state==='Broken'?'#ff4531':prop.state==='Testing'?'#ffce53':'#6affef'
        c.fillRect(x-5,y-14,10,3)
        if(prop.state==='Testing')oval(x,y-35,9+s.tick%18,'#7fffff46')
      }
      if(prop?.name==='Conveyor'&&prop.state==='Running'&&!s.outage){
        c.fillStyle='#ffe063';c.fillRect(x-36+s.tick*2%63,y-22,10,7)
      }
      if(prop?.type==='cascade'){
        for(let j=0;j<8;j++)oval(x-15+4*j,y-51+(s.tick*4+j*13)%56,3,'#e1fdff')
      }
      if(prop?.type==='fountain'&&live&&!s.outage){
        for(let d=-1;d<=1;d++){
          const phase=((s.tick+d*7)%15)/15
          oval(x+d*12*phase,y-46+16*phase*phase,2,'#ddfcff')
        }
      }
      if(person?.activity==='Studying'){
        c.fillStyle='#faf4c9';c.fillRect(x-7,y-20,14,6)
        c.fillStyle='#ad6345';c.fillRect(x-1,y-20,2,7)
      }
      if(person?.activity==='Teaching'){
        c.fillStyle='#fff9d6';c.fillRect(x+10,y-26+Math.floor(s.tick/12)%2*4,6,2)
      }
    }
    if(s.disabledLights.size){
      c.fillStyle='#14234080'
      map.tiles.forEach((t,i)=>{
        if(!s.disabledLights.has(t.zone))return
        const {x,y}=point(i)
        c.beginPath();c.moveTo(x-33,y);c.lineTo(x,y-17);c.lineTo(x+33,y);c.lineTo(x,y+17);c.fill()
      })
    }
    c.resetTransform()
    const sun=Math.cos(Math.PI*s.minute/300)
    const indoor=map.theme==='Space'||map.climates?.includes('Still')===true
    cloud=mix(cloud,indoor||s.weather==='Clear'?0:1,.025)
    mist=mix(mist,['Fog','Sandstorm','Storm'].includes(s.weather)?1:0,.025)
    wet=mix(wet,!indoor&&['Rain','Storm','Snow'].includes(s.weather)?1:0,.025)
    c.fillStyle=s.outage?'#0f153598':indoor?'#3754990a':'rgba(255,176,77,'+(.045+sun*.035)+')'
    c.fillRect(0,0,w,h)
    if(map.gravity&&s.weather==='Eclipse'){c.fillStyle='#10133550';c.fillRect(0,0,w,h)}
    if(s.alarm){c.fillStyle='#e65b3426';c.fillRect(0,0,w,h);label('ORBITAL ALERT',w/2,42)}
    if(!indoor){
      c.globalAlpha=cloud*.24
      c.fillStyle='#21365c';c.fillRect(0,0,w,h)
      for(let j=0;j<9;j++)oval((j*347+s.tick*.6)%(w+600)-300,j*151%h,245,'#37486644')
      c.globalAlpha=mist*.46
      c.fillStyle=map.theme==='Desert'?'#d39551':'#bbc8d1';c.fillRect(0,0,w,h)
      if(map.theme==='Desert'){
        c.fillStyle='#fff1b4'
        for(let j=0;j<140;j++){
          c.globalAlpha=mist*.45+.07
          c.fillRect((j*197+s.tick*6)%w,j*137%h+4*Math.sin(j+s.tick/7),20,2)
        }
      }
      c.globalAlpha=wet
      if(wet>.01){
        const snow=s.weather==='Snow'
        c.strokeStyle='#e0eeff99';c.beginPath()
        for(let j=0;j<w/4;j++){
          const x=((j*231.17-s.tick*(snow?1:3))%w+w)%w,y=(j*93.7+s.tick*(snow?2:13))%h
          const a=(x-ox)/z/64,b=(y-oy)/z/32
          const i=at(Math.round(b+a),Math.round(b-a))
          if(!['grass','ocean','water','trail','deck','snow','rubber','brick','sand','stone','road'].includes(map.tiles[i]?.floor))continue
          if(levels.some(l=>{
            const t=map.tiles[at(Math.round(b+a+l/4),Math.round(b-a+l/4))]
            return t?.level===l&&(t.wall||['wood','tile','hall','rug','linoleum','court'].includes(t.floor)||t.zone==='Garage'||t.zone==='Distribution hall'||t.zone==='Mezzanine'||t.zone==='Concourse')
          }))continue
          c.moveTo(x,y);c.lineTo(x-2,y+(snow?2:10))
        }
        c.stroke()
      }
      c.globalAlpha=1
    }
    if(live){
      const x=Math.round(bot.x*z+ox),y=Math.round(bot.y*z+oy),scale=Math.max(z,.55)
      c.setTransform(scale,0,0,scale,x,y)
      oval(0,1,19,'#16344290');c.strokeStyle='#ffffee';c.lineWidth=2/scale;c.stroke()
      c.drawImage(sprites.avatar(s.aig,Math.sign(bot.x-px(s.aig.previous))*3,s.tick%91>87?1:0),-52,-100+Math.round(Math.sin(s.tick/6)*2))
      c.resetTransform()
      if(hover===s.aig.cell)label('AIG',x,Math.round(y-43*scale))
      const o=map.objects.get(hover)??s.selected
      if(!o&&hover>=0&&map.tiles[hover])label(map.tiles[hover].zone,clamp(px(hover)*z+ox,70,w-70),Math.max(21,py(map,hover)*z+oy-18))
      if(o&&(Math.abs(px(o.cell)-bot.x)>44||Math.abs(py(map,o.cell)-bot.y)>72))label(o.name,clamp(px(o.cell)*z+ox,70,w-70),Math.max(19,py(map,o.cell)*z+oy-50*z))
    }
  }
  function loop(now:number){
    const dt=Math.min(.15,(now-last)/1000)
    last=now
    if(live&&s.playing&&!document.hidden){
      acc+=dt
      while(acc>=stepTime){s.step();acc-=stepTime}
      dirty=true
      if(now-update>200){refresh();update=now}
    }
    if(map!==s.map){refresh();return}
    const bot=location(s.aig)
    if(following){
      const observing=s.zone==='Observatory'
      if(observing&&!framed&&w&&h)goal.z=Math.min(goal.z,w/620,h/640)
      framed=observing
      const hole=map.gravity?point(map.gravity):bot
      const look=observing?clamp(1.6-goal.z,.1,1):0
      goal.x=bot.x+clamp((hole.x-bot.x)*look,-w*.29/goal.z,w*.29/goal.z)
      goal.y=bot.y-28+(observing?Math.min(225,h*.34/goal.z):map.vehicle?.kind==='Shuttle'&&map.vehicle.aboard?90:0)
    }
    const ease=1-Math.exp(-dt*12)
    for(const k of ['x','y','z'] as const){
      if(cam[k]!==goal[k]){
        cam[k]=Math.abs(cam[k]-goal[k])<.0001?goal[k]:mix(cam[k],goal[k],ease)
        dirty=true
      }
    }
    if(dirty&&w&&h){draw(bot);dirty=false}
    if(live)frame=requestAnimationFrame(loop)
  }
  if(live)frame=requestAnimationFrame(loop)
  else draw(location(s.aig))
  return {zoom,fit,follow,invalidate(){dirty=true},dispose(){
    abort.abort();resize.disconnect();cancelAnimationFrame(frame);floor.width=0
  }}
}
