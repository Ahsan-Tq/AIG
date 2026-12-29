import {at, distance, events, item, path, traversable, xOf, yOf, walker,
  type Incident,type Item,type MapData,type Personality,type Walker} from './model.ts'
import {random} from '../sandbox/pixel.ts'

export type Options={seed:number; interval:number; enabled:readonly Incident[]}
export const defaults:Options={seed:41,interval:18,enabled:events}
export function available(o:Item){
  const state=o.state
  switch(o.type){
    case 'apparatus':return [state==='Broken'?'Repair':state==='Ready'?'Run':'Reset']
    case 'pump':case 'appliance':return [state==='Broken'?'Repair':state==='Running'?'Stop':'Start']
    case 'resource':return state==='Collected'?[]:['Collect']
    case 'crate':return [state==='Open'?'Close':'Open']
    case 'door': case 'locker': case 'cabinet':
      return state==='Locked'?['Unlock']:state==='Open'?['Close']:['Open','Lock']
    case 'book':return [state==='Open'?'Close':'Read']
    case 'computer':return [state==='Broken'?'Repair':state==='Powered'?'Power off':'Power on']
    case 'chair':return [state==='Tucked'?'Pull out':'Push in']
    case 'desk':return [state==='Tidy'?'Search':'Tidy']
    case 'switch':return [state==='On'?'Turn off':'Turn on']
    default:return [...o.interactions]
  }
}
const transitions:Record<string,string>={
  Start:'Running',Stop:'Off',Run:'Testing',Reset:'Ready',Collect:'Collected',Draw:'Drawn',Survey:'Surveyed',Make:'Made',
  Open:'Open',Close:'Closed',Lock:'Locked',Unlock:'Closed',Read:'Open',
  'Power on':'Powered','Power off':'Unpowered',Repair:'Unpowered',Search:'Searched',Tidy:'Tidy',
  'Pull out':'Pulled out','Push in':'Tucked','Turn on':'On','Turn off':'Off'
}
export const stepTime=.05
export const travel=(a:Walker)=>Math.max(0,1-a.delay*a.pace)
export class Session {
  map:MapData
  options:Options
  random:()=>number
  aig:Walker
  profile:Personality={initial:{},temporary:{},development:{}}
  tick=0
  playing=true
  selected?:Item
  pending?:{object:Item;action:string}
  log:string[]=[]
  outage=0
  weather='Clear'
  bell=0
  lastEvent=0
  rotation=0
  releasedAt=new Map<Item,number>()
  disabledLights=new Set<string>()
  constructor(map:MapData,options:Options=defaults){
    this.map=map
    this.options={...options,enabled:options===defaults&&map.incidents?map.incidents:options.enabled}
    this.weather=map.climates?.[0]??'Clear'
    this.random=random(options.seed)
    this.aig=walker('AIG','AIG',map.spawn,5)
    this.note('AIG entered the '+this.zone.toLowerCase())
    this.assign()
  }
  get n(){return this.map.size??64}
  destinations(){
    const v=this.map.vehicle
    return Object.keys(this.map.places).filter(name=>!v||!!path(this.map,this.aig.cell,this.map.places[name]))
  }
  returnToDock(){
    const v=this.map.vehicle
    if(!v)return false
    const port=v.aboard?v.ports.reduce((a,b)=>distance(a,this.aig.cell,this.n)<distance(b,this.aig.cell,this.n)?a:b):v.cell
    return this.walk(v.aboard?port:port+(port%this.n<this.n/2?-1:1),'Dock')
  }
  transfer(){
    const v=this.map.vehicle
    if(!v)return false
    const here=this.aig.cell
    const port=v.aboard?here:v.cell
    const land=port+(port%this.n<this.n/2?-1:1)
    if(!this.playing){this.note('Press Play before boarding or disembarking');return false}
    if(!v.ports.includes(port)||(!v.aboard&&here!==land)){
      this.note('Travel to the dock first');return false
    }
    this.stop()
    v.cell=port;v.aboard=!v.aboard
    this.aig=walker('AIG','AIG',v.aboard?port:land,5)
    this.note(v.aboard?'Boarded '+v.kind:'Disembarked')
    return true
  }
  get minute(){return Math.floor(this.tick/10)%300}
  get time(){return String(8+Math.floor(this.minute/60)).padStart(2,'0')+':'+String(this.minute%60).padStart(2,'0')}
  get period(){return this.map.schedule.filter(s=>s.minute<=this.minute).at(-1)!}
  get zone(){return this.map.tiles[this.aig.cell].zone}
  note(text:string){this.log=[this.time+'  '+text,...this.log].slice(0,30)}
  pick<T>(arr:readonly T[]){return arr[Math.floor(this.random()*arr.length)]}
  occupied(cell:number){
    return [this.aig,...this.map.residents].some(a=>a.cell===cell||(a.delay>0&&a.previous===cell))
  }
  state(o:Item){
    if(o.type==='computer'&&this.outage&&o.state!=='Broken')return 'Unpowered · outage'
    if(['door','locker','cabinet'].includes(o.type)&&o.state==='Closed')return 'Closed · unlocked'
    return o.state
  }
  inspect(o:Item){
    this.selected=o
    this.note(o.name+' · '+this.state(o))
  }
  stop(){
    this.aig.route=[]
    this.aig.activity='Idle'
    this.pending=undefined
  }
  walk(cell:number,name='selected tile',target?:{object:Item;action:string}){
    const crowd=new Set(this.map.residents.map(a=>a.cell))
    const route=path(this.map,this.aig.cell,cell,!!target,crowd)??path(this.map,this.aig.cell,cell,!!target)
    if(!route){this.note('No route. Check locked doors and obstacles.');return false}
    this.stop()
    this.aig.route=route
    this.aig.destination=name
    this.aig.activity='Walking'
    this.pending=target
    if(!target)this.selected=undefined
    this.note((this.playing?(this.map.vehicle?.aboard?'Piloting to ':'Walking to '):'Queued until play · ')+name)
    return true
  }
  request(o:Item,action:string){
    if(!available(o).includes(action)){this.note(o.name+' · '+this.state(o));return false}
    this.selected=o
    return this.walk(o.cell,o.name,{object:o,action})
  }
  apply(o:Item,action:string){
    if(distance(this.aig.cell,o.cell,this.n)!==1||this.map.objects.get(o.cell)!==o||!available(o).includes(action)){
      this.note('Interaction unavailable. Inspect again.');return
    }
    if(action==='Close'&&o.type==='door'&&this.occupied(o.cell)){this.note('Doorway occupied');return}
    if(o.type==='computer'&&this.outage&&action==='Power on'){this.note('Waiting for mains power');return}
    if(o.type==='barrier'||o.type==='bag'){
      this.map.objects.delete(o.cell)
      this.selected=undefined
      this.note(o.name+' removed')
      return
    }
    if(o.type==='stairs'&&this.map.stairs){
      const {to,landing}=this.map.stairs
      this.map=to
      this.weather=to.climates?.[0]??'Clear'
      this.aig=walker('AIG','AIG',landing,5)
      this.selected=undefined
      this.note('Arrived · '+this.zone)
      return
    }
    if(this.outage&&['Start','Run'].includes(action)){this.note('No power');return}
    o.state=action==='Repair'&&o.type!=='computer'?(o.type==='apparatus'?'Ready':'Off'):transitions[action]
    if(action==='Run')this.tests.set(o,this.tick+100)
    if(o.type==='door'){
      this.releasedAt.delete(o)
      o.collision=o.state!=='Open'
    }
    if(o.type==='switch'){
      if(o.state==='Off')this.disabledLights.add(o.properties.zone)
      else this.disabledLights.delete(o.properties.zone)
    }
    const info=['Open','Read','Search'].includes(action)&&o.properties.contents
    this.note(o.name+' · '+(info||this.state(o)))
  }
  // Deliberately small command vocabulary. No language service or policy inference.
  command(input:string){
    const text=input.trim().toLowerCase().replace(/^please +/,'').replace(/[.!?]+$/,'')
      .replace(/computer laboratory/g,'computer lab').replace(/\bclassroom +/g,'')
    if(text==='stop'){this.stop();this.note('Route cancelled');return true}
    const dest=text.replace(/^(?:go|move|walk|head|take me|navigate)(?: to| into)? +/,'').replace(/^the +/,'')
    const place=Object.keys(this.map.places).find(n=>n.toLowerCase().replace('classroom ','').replace('computer laboratory','computer lab')===dest)
    if(place)return this.walk(this.map.places[place],place)
    const m=/^(use|run|start|collect|draw|make|survey|reset|inspect|open|close|lock|unlock|turn on|turn off|power on|power off|repair|read|search|tidy|pull out|push in|pick up|clear) (?:the |a |an |nearest )?(.+)$/.exec(text)
    if(!m){this.note('Choose a destination or select an object to see actions.');return false}
    const [noun,zone]=m[2].split(' in ')
    const choices=[...this.map.objects.values()].filter(o=>
      (!zone||o.properties.zone.toLowerCase().endsWith(zone.replace(/^the /,'')))&&
      [o.id,o.name.toLowerCase().replace('classroom ',''),o.type].includes(noun))
    const selected=this.selected
    choices.sort((a,b)=>distance(a.cell,this.aig.cell,this.n)-distance(b.cell,this.aig.cell,this.n))
    const o=selected&&choices.includes(selected)?selected:choices[0]
    if(!o){this.note('Object not found. Select one on the map.');return false}
    if(m[1]==='inspect'){this.inspect(o);return true}
    const verb=o.type==='computer'?m[1].replace('turn','power'):m[1]
    return this.request(o,verb[0].toUpperCase()+verb.slice(1))
  }
  private target(a:Walker,place:string){
    const center=this.map.places[place]
    if(center===undefined)return
    for(let n=0;n<12;n++){
      const cell=center+Math.floor(this.random()*9)-4+(Math.floor(this.random()*7)-3)*this.n
      if(!traversable(this.map,cell)||this.map.objects.has(cell)||this.occupied(cell)||this.map.tiles[cell].zone!==this.map.tiles[center].zone)continue
      const route=path(this.map,a.cell,cell)
      if(route){a.destination=place;a.route=route;a.activity='Walking';return}
    }
    a.activity='Waiting'
  }
  private assign(){
    const targets=this.period.targets
    this.map.residents.forEach((a,i)=>{
      const dest=a.role==='Caretaker'?this.pick(this.map.rounds):
        targets[(i+this.rotation)%targets.length]
      a.route=[]
      this.target(a,dest)
    })
  }
  tests=new Map<Item,number>()
  trigger(kind:Incident){
    const objects=Array.from(this.map.objects.values())
    if(kind==='Alarm'){this.alarm=240;this.note('Orbital debris alert · reduced thrust');return true}
    if(kind==='Delivery'){
      const i=this.map.eventSites.bag.find(i=>!this.occupied(i)&&!this.map.objects.has(i))
      if(i===undefined){
        const shipment=objects.find(o=>o.name==='Delivery'&&o.state==='Open')
        if(!shipment){this.note('Receiving full · open a delivery for dispatch');return false}
        this.map.objects.delete(shipment.cell)
        if(this.selected===shipment)this.selected=undefined
        this.note('Inspected shipment dispatched')
        return true
      }
      this.map.objects.set(i,item('crate',i,this.map.tiles[i].zone,'Delivery','Closed','New shipment'))
      this.note('Shipment received');return true
    }
    if(kind==='Traffic'){this.fast=!this.fast;this.note(this.fast?'Rush hour':'Light traffic');return true}
    if(kind==='Rockfall'&&!this.map.eventSites.barrier.some(i=>!this.map.objects.has(i))){
      const site=this.pick(this.map.eventSites.barrier)
      this.map.objects.delete(site)
      if(this.selected?.cell===site)this.selected=undefined
      this.note('Loose rocks cleared')
      return true
    }
    if(kind==='Sandstorm'){this.weather='Sandstorm';this.note('Sandstorm · reduced visibility');return true}
    if(kind==='Drift'){
      const o=objects.find(o=>o.name==='Flotsam')!
      const i=o.cell+this.pick([-1,1,this.n,-this.n])
      if(distance(i,o.cell,this.n)!==1||this.map.tiles[i]?.floor!=='ocean'||this.map.vehicle?.ports.includes(i)||this.occupied(i))return false
      this.map.objects.delete(o.cell);o.cell=i;this.map.objects.set(i,o)
      this.note('Flotsam drifting');return true
    }
    if(kind==='Harvest'){
      const bush=this.pick(objects.filter(o=>o.type==='resource'))
      bush.state=bush.state==='Ripe'?'Blooming':'Ripe'
      this.note(bush.name+' · '+bush.state);return true
    }
    if(kind==='Failure'||kind==='Experiment'||kind==='Appliance cycle'){
      const o=this.pick(objects.filter(o=>kind==='Experiment'?o.type==='apparatus'&&o.state==='Ready':
        kind==='Failure'?['apparatus','appliance'].includes(o.type)&&o.state!=='Broken':o.type==='appliance'))
      if(!o)return false
      o.state=kind==='Experiment'?'Testing':kind==='Failure'?'Broken':o.state==='Running'?'Off':'Running'
      if(o.state==='Testing')this.tests.set(o,this.tick+100)
      this.note(o.name+' · '+o.state)
      this.selected??=o
      return true
    }
    if(kind==='Power outage'){
      for(const o of this.tests.keys())if(o.state==='Testing')o.state='Interrupted'
      this.tests.clear()
      this.outage=200
      this.note('Power outage · backup in 10s')
    }else if(kind==='Computer fault'||kind==='Door lock'){
      const fault=kind==='Computer fault'
      const o=this.pick(objects.filter(o=>fault?o.type==='computer'&&o.state!=='Broken':
        o.type==='door'&&o.state!=='Locked'&&!this.occupied(o.cell)))
      if(!o)return false
      o.state=fault?'Broken':'Locked'
      o.collision=true
      if(!fault)this.releasedAt.set(o,this.tick+900)
      this.note(o.name+' · '+o.state+(fault?'':' for 45s'))
      this.selected??=o
    }else if(kind==='Class change'){
      this.rotation++
      this.map.residents.forEach((a,i)=>{
        if(a.role==='Student')this.target(a,this.map.classrooms[(i+this.rotation)%this.map.classrooms.length])
      })
      this.note('Students changing classrooms')
    }else if(kind==='Approach'){
      const candidates=this.map.residents.map(a=>({a,route:path(this.map,a.cell,this.aig.cell,true)}))
        .filter(o=>o.route?.length)
      const pair=this.pick(candidates)
      if(!pair)return false
      pair.a.route=pair.route!
      pair.a.activity='Approaching'
      this.note(pair.a.name+' approaching AIG')
    }else{
      const k=kind==='Dropped bag'?'bag':'barrier'
      const site=this.pick(this.map.eventSites[k].filter(i=>!this.occupied(i)&&!this.map.objects.has(i)))
      if(site===undefined)return false
      const o=item(k,site,this.map.tiles[site].zone,kind,k==='bag'?'Dropped':'Blocked')
      this.map.objects.set(site,o)
      this.selected??=o
      this.note(kind+' · '+xOf(site,this.n)+', '+yOf(site,this.n))
    }
    return true
  }
  private advance(a:Walker){
    if(a.delay>0){a.delay=Math.max(0,a.delay-stepTime);if(a.delay>.00001)return}
    if(!a.route.length){
      if(a!==this.aig&&a.cell===this.aig.cell){
        this.target(a,a.destination||this.map.rounds[0])
        return
      }
      if(a.activity==='Walking'||a.activity==='Approaching'){
        if(a===this.aig){
          const p=this.pending
          this.stop()
          if(p)this.apply(p.object,p.action)
          else this.note('Arrived · '+this.zone)
        }else if(a.activity==='Approaching')a.activity='Visiting AIG'
        else if(a.role==='Caretaker')a.activity='Checking rooms'
        else if(this.map.classrooms.includes(this.map.tiles[a.cell].zone)){
          a.activity=a.role==='Teacher'?'Teaching':'Studying'
        }else a.activity=this.period.label
      }
      return
    }
    const next=a.route[0]
    if(!traversable(this.map,next)){
      const reroute=path(this.map,a.cell,a.route.at(-1)!)
      if(reroute){a.route=reroute;return}
      a.route=[];a.activity='Waiting'
      if(a===this.aig){this.stop();this.note('Route blocked · check doors and obstacles')}
      return
    }
    if(a!==this.aig&&this.occupied(next)){
      const busy=new Set([this.aig,...this.map.residents].map(b=>b.cell))
      const alternative=path(this.map,a.cell,a.route.at(-1)!,false,busy)
      if(alternative)a.route=alternative
      // Wait for a moving obstruction or choose a nearby free tile for a busy goal.
      else if(next===a.route.at(-1)&&a.activity!=='Approaching'){
        a.route=[]
        this.target(a,a.destination)
      }else a.delay=.3
      a.previous=a.cell
      return
    }
    const o=this.map.objects.get(next)
    if(o?.type==='door'){o.state='Open';o.collision=false}
    a.previous=a.cell
    a.cell=a.route.shift()!
    if(a===this.aig&&this.map.vehicle?.aboard)this.map.vehicle.cell=a.cell
    if(a===this.aig&&this.map.gravity){
      const d=distance(a.cell,this.map.gravity,this.n)
      a.pace=this.map.vehicle?.aboard?Math.max(1,5-24/d-(this.alarm?1:0)):5
    }
    a.delay=1/a.pace
  }
  alarm=0
  fast=false
  step(){
    if(!this.playing)return
    const period=this.period
    this.tick++
    if(this.alarm)this.alarm--
    if(this.tick%(this.fast?3:6)===0)this.map.traffic?.forEach((i,j,cars)=>{
      const x=i%this.n,dir=j<cars.length/2?1:-1
      const next=i-x+(x+dir+this.n)%this.n
      if(this.map.objects.has(next)||this.occupied(next))return
      const car=this.map.objects.get(i)!
      this.map.objects.delete(i);car.cell=next;cars[j]=next;this.map.objects.set(next,car)
    })
    for(const [door,due] of this.releasedAt){
      if(this.tick>=due){
        door.state='Closed'
        this.releasedAt.delete(door)
        this.note(door.name+' unlocked')
      }
    }
    if(this.outage&&!--this.outage)this.note('Power restored')
    for(const [o,end] of this.tests)if(end<=this.tick){
      this.tests.delete(o)
      if(o.state==='Testing'){o.state=this.outage?'Interrupted':'Complete';this.note(o.name+' · '+o.state)}
    }
    if(this.period!==period){
      this.bell++
      this.note('Bell · '+this.period.label)
      this.assign()
    }
    if(this.tick%600===0){
      this.weather=this.pick((this.map.climates??['Clear','Overcast','Rain']).filter(w=>w!==this.weather))
      this.note('Weather · '+this.weather)
    }
    const {enabled,interval}=this.options
    if(enabled.length&&interval>0&&this.tick-this.lastEvent>=interval*20){
      this.lastEvent=this.tick
      this.trigger(this.pick(enabled))
    }
    this.advance(this.aig)
    this.map.residents.forEach((a,i)=>{
      if(!a.route.length&&(this.tick+i*31)%240===0)this.target(a,a.destination||this.period.targets[0])
      this.advance(a)
    })
  }
}
