"""Single-process cognitive experiments. Only committed findings survive termination."""
import asyncio
import json
import sqlite3
import time
from uuid import uuid4
from typing import Literal

from fastapi import HTTPException
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field

from .chamber import retrieve
from .quota import Limited, ResearchError
from .research import respond


class Turn(BaseModel):
    kind: Literal["awaken","message","scenario","step","teach","research"]
    text: str = Field("", max_length=2000)


def strings(value):
    return [s.strip()[:180] for s in value[:8] if isinstance(s,str) and s.strip()] if isinstance(value,list) else []


def short(data, key, limit=400):
    value=data.get(key)
    return value.strip()[:limit] if isinstance(value,str) else ""


def install(app, store, memory, model, search, missing):
    sessions={}

    def terminate_all():
        for s in sessions.values():
            s["epoch"] += 1
            if s.get("task"):
                s["task"].cancel()
        sessions.clear()

    app.state.terminate_experiments = terminate_all

    def session(key):
        if key not in sessions:raise HTTPException(404,"Experiment expired. Start another experiment.")
        s=sessions[key]
        s["last"]=time.monotonic()
        return s

    @app.post("/api/experiments")
    async def create():
        for key,s in list(sessions.items()):
            if not s["busy"] and time.monotonic()-s["last"]>1800:del sessions[key]
        if len(sessions)>=64:raise HTTPException(429,"Local experiment capacity reached.")
        key=uuid4().hex
        sessions[key]=dict(last=time.monotonic(),busy=False,epoch=0,paused=False,history=[],prompt="",world=None,research=False)
        return {"id":key}

    @app.post("/api/experiments/{key}/control/{operation}")
    async def control(key:str, operation:Literal["suspend","resume","terminate"]):
        s=session(key)
        s["epoch"]+=1
        if s.get("task"):
            s["task"].cancel()
        s["paused"]=operation!="resume"
        if operation=="terminate":del sessions[key]
        return {"ok":True}

    @app.get("/api/experiments/{key}/phase")
    async def phase(key:str):
        return {"phase":session(key).get("phase","Active")}

    @app.post("/api/experiments/{key}/turn")
    async def turn(key:str, body:Turn):
        s=session(key)
        if s["busy"] or s["paused"]:raise HTTPException(409,"Experiment suspended or processing a turn.")
        kind,text=body.kind,body.text.strip()
        if kind in {"teach","research","message"} and not text:raise HTTPException(422,"Enter a message first.")
        if kind=="step" and (not s["world"] or s["world"]["remaining"]<=0):raise HTTPException(409,"No active scenario steps available.")
        s["busy"]=True
        s["phase"]="Retrieving"
        s["task"]=asyncio.current_task()
        epoch=s["epoch"]
        events=[]
        def check():
            if epoch!=s["epoch"]:raise HTTPException(409,"Turn cancelled.")
        def log(label,text,link=None):events.append(dict(label=label,text=text,link=link))
        try:
            if kind=="scenario":
                s["prompt"]=text;s["world"]=None
            query=(text+" "+s["prompt"]).strip()[:800]
            refs=await run_in_threadpool(retrieve,store,memory,query)
            check()
            for ref,content in refs.items():
                prefix={"E":"chamber/memory/","R":"knowledge/","C":"graph/concepts/"}[ref[0]]
                log("Memory",content,"/api/"+prefix+ref[1:])
            if not refs:log("Memory","No relevant evidence found in project memory.")
            if kind=="research":
                if s["research"]:raise HTTPException(409,"Research allowance used for this experiment.")
                if missing:raise HTTPException(503,"Research providers are unavailable.")
                async for line in respond(text[:400],store,search,model,store.recall(text[:400]),False,memory,store.has_entries()):
                    check()
                    event=json.loads(line)
                    log("Research",event["message"])
                    if event["stage"]=="complete":
                        # A failed search leaves the allowance available for a retry.
                        s["research"]=True
                        refs["Research"]=event["entry"]["answer"][:800]
            if "LLM_API_KEY" in missing:raise HTTPException(503,"Configure the backend language model.")
            context=dict(turn=kind,message=text,scenario=s["prompt"],state=s["world"],history=s["history"][-8:],evidence=refs)
            s["phase"]="Generating"
            raw=await model.conversation(context)
            check()
            data=json.loads(raw)
            if not isinstance(data,dict) or not short(data,"speech"):raise ValueError
            speech=short(data,"speech",1600)
            expression=short(data,"expression",50)
            observation=short(data,"observation")
            log("AIG",speech)
            if expression:log("Simulated expression",expression)
            if observation:log("Model observation",observation)
            world=s["world"]
            if s["prompt"] and world is None:
                plan=data.get("scenario")
                if isinstance(plan,dict) and short(plan,"environment") and strings(plan.get("actions")):
                    world=dict(environment=short(plan,"environment"),objective=short(plan,"objective"),
                               resources=strings(plan.get("resources")),conditions=strings(plan.get("conditions")),
                               constraints=strings(plan.get("constraints")),actions=strings(plan.get("actions")),
                               remaining=5,status="in progress",last_action=None)
                    # Freeze allowable actions and consumable costs when interpreting the premise.
                    costs=plan.get("costs")
                    world["costs"]={a:r for a,r in costs.items() if a in world["actions"] and isinstance(r,str) and r in world["resources"]} if isinstance(costs,dict) else {}
                    world["consumed"]=[]
                    s["world"]=world
                    log("Scenario",world["environment"])
                else:log("Scenario","No valid scenario plan supplied. Introduce the scenario again.")
            action=short(data,"action",180)
            finding=None
            if world and action and kind not in {"teach","research"}:
                cost=world["costs"].get(action)
                if cost and cost in world["consumed"]:
                    log("Rule outcome","Action blocked: "+cost+" was already consumed.")
                elif action in world["actions"] and world["remaining"]>0:
                    if cost:world["consumed"].append(cost)
                    world["remaining"]-=1
                    world["last_action"]=action
                    world["status"]="step budget exhausted" if not world["remaining"] else "in progress"
                    log("Action",action+" · "+short(data,"justification"))
                    result=(("Consumed "+cost+". ") if cost else "")+f"Applied {action}; {world['remaining']} of 5 steps remain."
                    log("Rule outcome",result)
                    narrative=short(data,"narrative")
                    if narrative:
                        world["conditions"]=(world["conditions"]+[narrative])[-8:]
                        log("Model narrative",narrative)
                    finding=("EXPERIMENTAL",world["environment"][:80],action,"Simulated action: "+action+(". Narrative: "+narrative if narrative else "."))
                else:log("Outcome","Skipped unavailable action: "+action)
            if kind=="teach":finding=("USER_TAUGHT",short(data,"topic",70) or "Observer testimony","testimony",text)
            if finding:
                source,topic,act,claim=finding
                mid=store.chamber_save(key,None,topic,act,claim,source,world or {},origin="Cognitive Sandbox")
                if mid:log("New memory",source+" · "+claim,"/api/chamber/memory/"+str(mid))
            s["history"]=(s["history"]+[dict(user=text or kind,aig=speech)])[-8:]
            return dict(events=events,speech=speech,expression=expression,world=world)
        except asyncio.CancelledError:
            raise HTTPException(409,"Turn cancelled.") from None
        except Limited as exc:
            s["paused"]=True
            raise HTTPException(429,str(exc)) from None
        except ResearchError as exc:raise HTTPException(502,str(exc)) from None
        except sqlite3.Error:raise HTTPException(503,"Could not access local memory. Try again.") from None
        except ValueError:raise HTTPException(502,"Model returned no usable spoken response.") from None
        finally:
            s["task"]=None
            s["busy"]=False
            s["phase"]="Active"
