"""Local sessions. Only the validated action channel can change world state."""
import asyncio
import json
import sqlite3
import time
from typing import Literal
from fastapi import HTTPException
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field, ValidationError
from .research import respond
from .catalog import CATALOG
from .world import Chamber, distance
from .quota import Limited, ResearchError
from .semantic import EmbeddingUnavailable

class Command(BaseModel):
    op: Literal["initiate","suspend","resume","terminate","clear","spawn","remove","message","teach","interval","research_permission"]
    value: str=Field("",max_length=500)

class Decision(BaseModel):
    action: Literal["move","approach","retreat","inspect","push","activate","open","close","read","observe","compare","speak","ask","retrieve","request_research","wait"]
    target: str|None=Field(None,max_length=32)
    position: tuple[float,float]|None=None
    speech: str=Field("",max_length=700)
    reason: str=Field("",max_length=250)
    query: str=Field("",max_length=180)
    memories: list[str]=Field(default_factory=list,max_length=8)

def parse_reply(raw):
    data=json.loads(raw)
    if not isinstance(data,dict):
        raise ValueError("Expected a decision object.")
    data={k:v for k,v in data.items() if v is not None}
    speech=data.get("speech")
    if not isinstance(speech,str) or len(speech)>700:
        speech=""
    if not data.get("action") and speech:data["action"]="speak"
    if data.get("action") in {"speak","ask","observe","wait"}:
        for key in ("position","target","query"):data.pop(key,None)
    try:return Decision.model_validate(data),None
    except ValidationError as exc:
        field=", ".join(str(e["loc"][0]) for e in exc.errors()[:3])
        if speech:return Decision(action="speak",speech=speech),"Skipped invalid action fields: "+field
        raise ValueError("Invalid decision fields: "+field) from None


def install(app,store,memory,model,missing,search):
    store.chamber_schema()
    sessions={}

    def current(key):
        s=sessions.get(key)
        if not s:raise HTTPException(404,"Experiment expired.")
        s.advance()
        return s

    def apply_contact(s,d,observed):
        result=s.act(d,observed)
        s.log("OUTCOME",result,d.target)
        obj=s.objects[d.target]
        mid=store.chamber_save(s.id,d.target,obj["name"],d.action,result,"EXPERIMENTAL",next(b for b in observed if b["id"]==d.target))
        if mid:s.log("NEW MEMORY",result,"E"+str(mid))

    @app.get("/api/chamber/catalog")
    def catalog():return list(CATALOG.values())

    @app.get("/api/chamber/memory/{memory_id}")
    def experience(memory_id:int):
        rows=store.chamber_evidence(memory_id=memory_id)
        if not rows:raise HTTPException(404,"Unknown chamber memory.")
        return rows[0]

    @app.post("/api/chamber")
    async def create():
        for key,s in list(sessions.items()):
            if time.monotonic()-s.touched>900 and not s.busy:del sessions[key]
        if len(sessions)>=64:raise HTTPException(429,"Local session capacity reached.")
        s=Chamber();sessions[s.id]=s
        return {"id":s.id}

    @app.delete("/api/chamber/{key}")
    async def end(key:str):
        s=sessions.pop(key,None)
        if s:s.epoch+=1;s.status="ended"
        return {"ended":True}

    @app.get("/api/chamber/{key}")
    async def snapshot(key:str,after:int=0):
        s=current(key)
        if s.status=="active":
            visible=s.sense()
            if s.pending:
                d=s.pending
                if d.target not in s.objects or d.target not in s.visible:
                    s.pending=None
                    s.log("OUTCOME","Target no longer visible; interaction cancelled.")
                elif distance(s.agent,s.objects[d.target])<=.25:
                    s.pending=None
                    s.target=None
                    try:apply_contact(s,d,visible)
                    except (ValueError,sqlite3.Error):s.log("ERROR","Arrival interaction could not be confirmed.")
                    s.due=0
                elif s.clock>s.deadline:
                    s.pending=None;s.target=None;s.log("OUTCOME","Route obstructed; reassessing.")

        return dict(activity=("rate-limited" if s.status=="suspended" and any("429" in e["text"] for e in s.events[-1:]) else s.status if s.status!="active" else "responding" if s.busy else "moving" if s.target else "observing" if s.due<=time.monotonic() else "waiting"),status=s.status,clock=s.clock,agent=s.agent,look=s.look,objects=list(s.objects.values()),
                    events=[e for e in s.events if e["seq"]>after],ready=s.status=="active" and not s.busy and (not s.pending or s.messages) and time.monotonic()>=s.due)

    @app.post("/api/chamber/{key}/command")
    async def command(key:str,c:Command):
        s=current(key)
        op,v=c.op,c.value
        try:
            if op=="spawn":s.spawn(v);s.log("SYSTEM","Introduced "+v+".")
            elif op=="remove":
                if not s.objects.pop(v,None):raise ValueError("Object no longer present.")
                s.log("SYSTEM","Removed object.",v)
            elif op=="clear":s.objects.clear();s.epoch+=1;s.target=None;s.log("SYSTEM","Chamber cleared.")
            elif op in {"message","teach"}:
                if not v.strip() or s.status!="active":raise ValueError("An active experiment and message are required.")
                if len(s.messages)>=20:raise ValueError("Message queue full.")
                if op=="teach":
                    topic=next((n for n in CATALOG if n.casefold() in v.casefold()),"Observer testimony")
                    mid=store.chamber_save(key,None,topic,"testimony",v,"USER_TAUGHT",{})
                    if mid:s.log("NEW MEMORY","Saved observer testimony.","E"+str(mid))
                s.messages.append(v);s.log("USER",v);s.due=0
            elif op=="research_permission":s.research_allowed=v=="yes"
            elif op=="interval":s.interval=max(5,min(120,int(v)))
            else:
                allowed={"initiate":("ready","active"),"suspend":("active","suspended"),"resume":("suspended","active")}
                if op=="terminate":s.status="ended"
                elif s.status==allowed[op][0]:s.status=allowed[op][1]
                else:raise ValueError("Invalid experiment transition.")
                s.epoch+=1
                s.due=0
                s.log("SYSTEM","Experiment "+s.status+".")
                if op=="initiate":s.log("OBSERVATION","Enclosed room; visible walls and floor.")
        except ValueError as e:raise HTTPException(422,str(e)) from None
        return {"status":s.status}

    @app.post("/api/chamber/{key}/decision")
    async def decide(key:str):
        s=current(key)
        if s.status!="active" or s.busy or time.monotonic()<s.due:return {"accepted":False}
        s.busy=True
        s.last_decision=time.monotonic()
        epoch=s.epoch
        seen=s.sense()
        serial=s.serial
        messages=s.messages[:]
        query=(s.query or " ".join(messages[-2:]) or " ".join((b["identified"] or b["appearance"]) for b in seen[-4:]))[:480]
        recent=[e["text"] for e in s.events if e["category"] in {"OUTCOME","USER","AIG","OBSERVATION"}][-7:]
        try:
            refs={}
            for row in store.chamber_recall(query):
                refs["E"+str(row["id"])]=row["source"]+" "+row["finding"]
            for concept in store.chamber_concepts(query):
                support=(store.topic_sources(concept["id"]) or store.concept_evidence(concept["id"]))
                if support:
                    refs["C"+str(concept["id"])]=concept["name"]+" — "+support[0]["excerpt"][:240]
            if query and memory:
                try:matches=await run_in_threadpool(memory.rank,query)
                except EmbeddingUnavailable:matches=[]
                for m in matches[:3]:
                    entry=store.get(m.entry_id)
                    refs["R"+str(m.entry_id)]=entry["question"]+" — "+entry["answer"][:280]+" Evidence: "+"; ".join(src["excerpt"][:140] for src in entry["sources"][:2])
            if epoch!=s.epoch:return {"accepted":False}
            if not refs and query and query!=getattr(s,"last_query",None):s.log("MEMORY","No matching stored evidence.")
            s.last_query=query
            for ref in refs:
                s.log("MEMORY",refs[ref][:160],ref)
            if "LLM_API_KEY" in missing:raise ResearchError("Groq credential unavailable. Resume after configuring the backend.")
            context=dict(location=[s.agent["x"],s.agent["y"]],room="enclosed observation room",visible=seen,memories=refs,messages=messages,recent=recent)
            if epoch!=s.epoch:return {"accepted":False}
            for attempt in range(2):
                raw=await model.chamber(context)
                if epoch!=s.epoch:return {"accepted":False}
                try:
                    d,warning=parse_reply(raw)
                    break
                except ValueError as exc:
                    if attempt:raise ValueError("Model response could not be validated after one correction.") from None
                    context={**context,"correction":type(exc).__name__+"; return a decision object with an allowed action or speech alone."}
            if warning:s.log("SYSTEM",warning)
            if d.speech:
                s.log("AIG",d.speech)
                del s.messages[:len(messages)]
                messages=[]

            if d.position and not all(.05<=n<=.95 for n in d.position):raise ValueError("Destination outside the chamber.")
            if set(d.memories)-refs.keys():raise ValueError("Unknown memory reference.")
            if d.action in {"ask","speak"} and not d.speech:raise ValueError("No speech supplied.")
            # Speech is delivered independently of physical action validation.
            s.query=""
            s.log("ACTION",d.action+" · "+d.reason,d.target)
            s.advance()
            observed=s.sense()
            s.reacted.update(b["id"] for b in seen)
            if d.action=="request_research" and s.research_allowed:
                question=d.query.strip()
                if not question or question.casefold() in s.researched or len(s.researched)>=1:
                    raise ValueError("Research requires a new question and an unused session allowance.")
                if "TAVILY_API_KEY" in missing:raise ValueError("Search credential unavailable.")
                s.researched.add(question.casefold())
                saved=store.recall(question)
                async for line in respond(question,store,search,model,saved,False,memory,store.has_entries()):
                    if s.epoch!=epoch:return {"accepted":False}
                    event=json.loads(line)
                    s.log("ERROR" if event["stage"]=="error" else "SYSTEM",event["message"])
                    if event["stage"]=="complete":s.query=question
                result="Bounded research request ended. See the recorded stages."
            elif d.action in {"inspect","read","activate","open","close","push"}:
                item=next((b for b in observed if b["id"]==d.target),None)
                if not item or d.action not in item["actions"]:raise ValueError("Target or interaction unavailable.")
                if distance(s.agent,s.objects[d.target])>.26:
                    s.act(Decision(action="approach",target=d.target),observed)
                    s.pending=d;s.deadline=s.clock+10
                    result="Approaching before "+d.action+"."
                else:
                    apply_contact(s,d,observed)
                    result=None
            else:
                result=s.act(d,observed)
            if result:s.log("OUTCOME",result,d.target)
            del s.messages[:len(messages)]
            s.failures=0
        except (ResearchError,ValueError,ValidationError) as exc:
            if s.epoch==epoch:
                s.log("ERROR","Invalid model decision." if isinstance(exc,ValidationError) else str(exc))
                s.failures+=1
                if isinstance(exc,ResearchError) or "after one correction" in str(exc):s.status="suspended"
        except sqlite3.Error:
            if s.epoch==epoch:
                s.status="suspended"
                s.log("ERROR","Memory storage unavailable. No new memory confirmed.")
        finally:
            s.busy=False
            if s.epoch==epoch:s.due=time.monotonic()+(1 if (s.messages or s.serial!=serial) and not s.failures else s.interval*max(1,s.failures))
        return {"accepted":True}
