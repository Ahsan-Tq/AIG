"""Authoritative chamber physics and bounded structured sensing."""
import math
import random
import time
from uuid import uuid4
from .catalog import CATALOG

DT = .04
MOBILE = {"Ball","Key","Battery","Rock","Asteroid","Cup","Twig","Cushion","Seed","Cat","Bird","Butterfly","Miniature robot"}
ANIMALS = {"Cat","Bird","Butterfly"}
GLOBAL = {"wait","observe","speak","ask","retrieve","request_research","move","compare"}

def distance(a,b):
    return math.hypot(a["x"]-b["x"], a["y"]-b["y"])

class Chamber:
    def __init__(self):
        self.id=uuid4().hex
        self.agent=dict(x=.5,y=.57,vx=0.,vy=0.,radius=.034,name="AIG")
        self.objects={}
        self.status="ready"
        self.events=[]
        self.seq=self.epoch=self.serial=0
        self.clock=self.carry=0.
        self.last=self.touched=time.monotonic()
        self.pending=None
        self.target=None
        self.known=set()
        self.visible=set()
        self.messages=[]
        self.busy=False
        self.due=0.
        self.last_decision=-10.
        self.interval=16
        self.failures=0
        self.research_allowed=False
        self.researched=set()
        self.query=""
        self.look=.5
        self.reacted=set()

    def log(self,category,text,ref=None):
        self.seq+=1
        self.events.append(dict(seq=self.seq,time=time.time(),category=category,text=text,ref=ref))
        self.events=self.events[-180:]

    def spawn(self,name):
        if name not in CATALOG: raise ValueError("Unknown object template.")
        if len(self.objects)>=32: raise ValueError("The chamber is at capacity.")
        r=max(.018,CATALOG[name]["size"]/1600)
        for _ in range(160):
            item=dict(id="o"+str(self.serial+1),name=name,x=random.uniform(.09,.91),
                      y=random.uniform(.13,.9),vx=0.,vy=0.,radius=r,z=.12,vz=0.,state="resting",born=self.clock)
            if all(distance(item,b)>r+b["radius"]+.025 for b in [self.agent,*self.objects.values()]): break
        else: raise ValueError("No free footprint found.")
        self.serial+=1
        self.objects[item["id"]]=item
        self.due=0.
        return item

    def advance(self):
        now=time.monotonic()
        if self.status=="active":
            self.carry+=min(now-self.last,.5)
            while self.carry>=DT:
                self.step()
                self.carry-=DT
        self.touched=self.last=now

    def step(self):
        self.clock+=DT
        a=self.agent
        if self.target:
            dx,dy=self.target[0]-a["x"],self.target[1]-a["y"]
            # Steer around footprints between the agent and its destination.
            length=max(.001,math.hypot(dx,dy))
            for obstacle in self.objects.values():
                ox,oy=obstacle["x"]-a["x"],obstacle["y"]-a["y"]
                ahead=(dx*ox+dy*oy)/length
                side=(dx*oy-dy*ox)/length
                if .01<ahead<min(.16,length-.06) and abs(side)<obstacle["radius"]+.035:
                    turn=.32 if side>=0 else -.32
                    dx,dy=dx+turn*dy/length,dy-turn*dx/length
                    break
            a["vx"]+=dx*.08
            a["vy"]+=dy*.08
            if math.hypot(dx,dy)<.018:self.target=None
        bodies=[a,*self.objects.values()]
        for obj in list(self.objects.values()):
            obj["vz"]-=1.4*DT
            obj["z"]=max(0,obj["z"]+obj["vz"]*DT)
            if obj["z"]==0:obj["vz"]=-obj["vz"]*.32 if obj["name"]=="Ball" and obj["vz"]<-.18 else 0.
            n=obj["name"]
            if n in ANIMALS:
                obj["vx"]+=.003*math.cos(self.clock+obj["born"])
                obj["vy"]+=.003*math.sin(self.clock*.6+obj["born"])
            for b in bodies:
                if b is obj:continue
                d=max(distance(obj,b),.012)
                if n=="Ice cube" and b["name"] in {"Flame","Sun model"} and b.get("state")!="off" and d<.28 and self.clock-obj["born"]>4:obj["state"]="melted"
                if n=="Magnet" and b["name"]=="Compass" and d<.5:b["state"]="needle deflected";b["angle"]=math.degrees(math.atan2(obj["x"]-b["x"],obj["y"]-b["y"]))
                force=0
                if n=="Magnet" and b["name"] in {"Key","Battery","Miniature robot"}:force=-.00014 if obj["state"]=="reversed" else .00014
                if n=="Black hole anomaly" and obj["id"] in self.reacted and self.clock-obj["born"]>5 and (b is a or b["name"] in MOBILE):
                    force=.00024
                    if d<.085 and b is not a and b["id"] in self.objects:
                        del self.objects[b["id"]]
                        self.log("OUTCOME","Object absorbed by the simulated anomaly.",b["id"])
                if force:
                    for axis in ("x","y"):b["v"+axis]+=max(-.014,min(.014,force*(obj[axis]-b[axis])/d**3))
            if n=="Pendulum" and obj["state"]=="oscillating" and self.clock-obj.get("pushed",0)>12:obj["state"]="resting"
        for b in bodies:
            for axis in ("x","y"):
                v="v"+axis
                b[axis]=max(.05,min(.95,b[axis]+DT*b[v]))
                if abs(b[v])<.0005:b[v]=0.
                b[v]*=.91 if b["name"]!="Ball" else .974
        for i,b in enumerate(bodies):
            for c in bodies[i+1:]:
                d=max(.0001,distance(b,c))
                overlap=b["radius"]+c["radius"]-d
                if overlap<=0:continue
                for axis in ("x","y"):
                    normal=(b[axis]-c[axis])/d
                    for body,sign in ((b,1),(c,-1)):
                        body[axis]=max(.05,min(.95,body[axis]+sign*normal*overlap/2))
                        body["v"+axis]*=.6

    def effect(self,obj):
        name=obj["name"]
        if name=="Mirror":return "A dark two-eyed form shifts with the observer position."
        if name=="Glass prism":return "A narrow light fan extends from the wedge."
        if name=="Black hole anomaly":return "An illuminated disk surrounds the dark core."
        if name in {"Flame","Sun model","Desk lamp","Light bulb"} and obj["state"]!="off":return "An illuminated patch is visible on the floor."
        if math.hypot(obj["vx"],obj["vy"])>.03:return "Moving across the floor."
        return None

    def sense(self):
        seen=[]
        for obj in sorted(self.objects.values(),key=lambda b:distance(b,self.agent)):
            if distance(obj,self.agent)>.77:continue
            dx,dy=obj["x"]-self.agent["x"],obj["y"]-self.agent["y"]
            if any(abs(dx*(b["y"]-self.agent["y"])-dy*(b["x"]-self.agent["x"]))<.012*max(.01,math.hypot(dx,dy)) and CATALOG[self.objects[b["id"]]["name"]]["size"]>55 for b in seen):continue
            spec=CATALOG[obj["name"]]
            seen.append(dict(id=obj["id"],x=round(obj["x"],3),y=round(obj["y"],3),appearance=spec["appearance"],
                             effect=self.effect(obj),identified=obj["name"] if obj["id"] in self.known else None,state=obj["state"],
                             actions=sorted({"inspect","approach","retreat",spec["action"],*({"open","close"} if obj["name"]=="Book" else set()),*({"close"} if spec["action"]=="open" else set())})))
        ids={b["id"] for b in seen}
        for b in seen:
            if b["id"] not in self.visible:
                self.log("OBSERVATION",b["appearance"],b["id"])
                self.look=b["x"]
                self.due=min(self.due,max(0.,self.last_decision+3.))
        self.visible=ids
        return seen

    def act(self,decision,seen):
        action,target=decision.action,decision.target
        visible={o["id"]:o for o in seen}
        if action in GLOBAL:
            if action=="move":
                if decision.position is None:raise ValueError("Missing movement destination.")
                self.target=decision.position
                return "Movement toward the selected floor position started."
            if action=="compare":
                if len(seen)<2:raise ValueError("Two visible objects are required.")
                return "Visible characteristics: "+" / ".join(b["appearance"] for b in seen[:2])
            if action=="retrieve":self.query=decision.query or "";return "Memory query queued."
            if action=="request_research":return "External research requires an observer to submit the question in Research."
            return {"observe":"Sensed "+str(len(seen))+" visible objects.","ask":"Question delivered.","speak":"Speech delivered.","wait":"Remained in place."}[action]
        if target not in visible or action not in visible[target]["actions"]:raise ValueError("Action unavailable for this visible target.")
        obj=self.objects[target]
        self.look=obj["x"]
        if action in {"approach","retreat"}:
            factor=.93 if action=="approach" else -.6
            self.target=[max(.05,min(.95,self.agent[k]+factor*(obj[k]-self.agent[k]))) for k in ("x","y")]
            return "Started moving "+("closer." if factor>0 else "away.")
        if distance(obj,self.agent)>.26:raise ValueError("Target out of reach. Approach it first.")
        n=obj["name"]
        if action=="inspect":
            self.known.add(target)
            return f"Inspected {n}: {CATALOG[n]['appearance']}; {obj['state']}." + (" "+self.effect(obj) if self.effect(obj) else "")
        if action=="read" and n=="Book" and obj["state"]!="open":raise ValueError("Open the book before reading.")
        if action=="read":return {"Book":"Printed heading: Field observations.","Newspaper":"Printed heading: Local edition.","Folded world map":"Printed labels identify continents and oceans."}[n]
        if action=="push":
            if n=="Pendulum":obj["state"]="oscillating";obj["pushed"]=self.clock
            else:
                d=max(.01,distance(obj,self.agent))
                for k in ("x","y"):obj["v"+k]=(obj[k]-self.agent[k])*.3/d
            return "Bob displaced." if n=="Pendulum" else "Applied an impulse to "+n+"."
        state={"open":"open","close":"closed","activate":("reversed" if obj["state"]!="reversed" else "normal") if n=="Magnet" else ("off" if obj["state"] in {"on","resting"} else "on")}[action]
        obj["state"]=state
        return f"{n} is now {state}."
