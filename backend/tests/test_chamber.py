import asyncio
import json
import threading

import pytest
from fastapi.testclient import TestClient

from backend.catalog import CATALOG
from backend.chamber import Decision
from backend.main import create_app
from backend.quota import Limited
from backend.store import Store
from backend.world import Chamber


@pytest.mark.parametrize("name", CATALOG)
def test_template_can_be_seen_inspected_removed(name):
    room=Chamber()
    item=room.spawn(name)
    item.update(x=.62,y=.57)
    seen=room.sense()
    assert seen[0]["identified"] is None
    outcome=room.act(Decision(action="inspect",target=item["id"]),seen)
    assert name in outcome and room.sense()[0]["identified"]==name
    del room.objects[item["id"]]
    assert not room.sense()


def test_anomaly_grace_then_absorption():
    r=Chamber()
    anomaly=r.spawn("Black hole anomaly")
    ball=r.spawn("Ball")
    anomaly.update(x=.25,y=.5)
    ball.update(x=.36,y=.5)
    for _ in range(180):r.step()
    assert ball["x"]==.36
    r.reacted.add(anomaly["id"])
    for _ in range(180):r.step()
    assert ball["id"] not in r.objects


class Model:
    def __init__(self):
        self.seen=[]
    async def chamber(self, context):
        self.seen.append(context)
        item=context["visible"][0] if context["visible"] else None
        return json.dumps(dict(action="inspect" if item else "move",
            target=item["id"] if item else None,position=[.6,.5],speech="I can examine the room."))


def test_persistent_cycle(tmp_path,monkeypatch):
    path=tmp_path/"memory.db"
    model=Model()
    monkeypatch.setattr("backend.world.random.uniform",lambda a,b:.6 if a>.1 else .62)
    def start():return TestClient(create_app(path,(None,model,[]),encoder=lambda texts:[[1,0] for _ in texts]))
    c=start()
    k="/api/chamber/"+c.post("/api/chamber").json()["id"]
    def cmd(op,value=""):assert c.post(k+"/command",json=dict(op=op,value=value)).is_success
    cmd("initiate")
    c.post(k+"/decision").raise_for_status()
    cmd("spawn","Magnet")
    cmd("teach","Magnet is the observer's label.")
    cmd("message","Inspect the magnet.")
    assert c.post(k+"/decision").json()["accepted"]
    frame=c.get(k).json()
    assert any(e["category"]=="NEW MEMORY" and "Inspected" in e["text"] for e in frame["events"])
    assert model.seen[-1]["messages"] and model.seen[-1]["memories"]
    cmd("terminate")
    restarted=start()
    assert restarted.get("/api/chamber/memory/2").json()["source"]=="EXPERIMENTAL"
    node=next(n for n in restarted.get("/api/graph").json()["nodes"] if n["name"].lower()=="magnet")
    assert len(restarted.get("/api/graph/concepts/"+str(node["id"])).json()["experiences"])==2
    assert Store(path).chamber_recall("magnet")
    assert restarted.get("/api/knowledge").json()["count"]==0


def test_quota(tmp_path):
    class Rate:
        async def chamber(self,ctx):raise Limited(12,False,True)
    c=TestClient(create_app(tmp_path/"db",(None,Rate(),[])))
    k="/api/chamber/"+c.post("/api/chamber").json()["id"]
    c.post(k+"/command",json={"op":"initiate"})
    c.post(k+"/decision")
    f=c.get(k).json()
    assert f["status"]=="suspended" and "429" in f["events"][-1]["text"]
    assert not c.post(k+"/decision").json()["accepted"]


def test_suspend_discards_inflight(tmp_path):
    entered=threading.Event()
    release=threading.Event()
    class Slow:
        async def chamber(self,ctx):
            entered.set()
            await asyncio.to_thread(release.wait,5)
            return '{"action":"move","position":[0.9,0.9],"speech":"stale"}'
    with TestClient(create_app(tmp_path/"db",(None,Slow(),[]))) as c:
        k="/api/chamber/"+c.post("/api/chamber").json()["id"]
        c.post(k+"/command",json={"op":"initiate"})
        t=threading.Thread(target=lambda:c.post(k+"/decision"));t.start()
        try:
            assert entered.wait(3)
            assert not c.post(k+"/decision").json()["accepted"]
            c.post(k+"/command",json={"op":"suspend"})
        finally:release.set();t.join(4)
        f=c.get(k).json()
        assert f["status"]=="suspended" and f["clock"]==c.get(k).json()["clock"]
        assert not any(e["category"]=="ACTION" for e in f["events"])
def test_magnetic_field_and_melt():
    r=Chamber()
    magnet=r.spawn("Magnet");key=r.spawn("Key");needle=r.spawn("Compass")
    magnet.update(x=.3,y=.4);key.update(x=.45,y=.4);needle.update(x=.3,y=.57)
    r.step()
    assert key["vx"]<0 and needle["state"]=="needle deflected"
    magnet["state"]="reversed";key["vx"]=0;r.step()
    assert key["vx"]>0
    ice=r.spawn("Ice cube");heat=r.spawn("Flame")
    ice.update(x=.8,y=.7);heat.update(x=.89,y=.7)
    for _ in range(120):r.step()
    assert ice["state"]=="melted"

def test_mirror_and_ball():
    r=Chamber()
    mirror=r.spawn("Mirror")
    mirror.update(x=.61,y=.57)
    assert "two-eyed" in r.sense()[0]["effect"]
    ball=r.spawn("Ball");ball.update(x=.5,y=.7)
    before=ball["y"]
    r.act(Decision(action="push",target=ball["id"]),r.sense())
    for _ in range(140):r.step()
    assert ball["y"]>before and abs(ball["vy"])<.02

def test_bounded_research_and_quota_resume(tmp_path):
    class Requester:
        calls=0
        async def chamber(self,ctx):
            self.calls+=1
            if self.calls==1:raise Limited(1,False,True)
            return '{"action":"request_research","query":"Explain simulated magnet poles."}'
    model=Requester()
    c=TestClient(create_app(tmp_path/"db",(None,model,["TAVILY_API_KEY"])))
    k="/api/chamber/"+c.post("/api/chamber").json()["id"]
    def cmd(op,value=""):return c.post(k+"/command",json=dict(op=op,value=value)).raise_for_status()
    cmd("initiate");c.post(k+"/decision")
    cmd("resume");c.post(k+"/decision")
    frame=c.get(k).json()
    assert frame["status"]=="active" and any("observer" in e["text"] for e in frame["events"])
    cmd("research_permission","yes");cmd("message","Research it");c.post(k+"/decision")
    assert any("Search credential unavailable" in e["text"] for e in c.get(k).json()["events"])

def test_duplicate_experience_keeps_original(tmp_path):
    store=Store(tmp_path/"db");store.chamber_schema()
    args=("one","o1","Mirror","inspect","Two-eyed reflection.","EXPERIMENTAL",{})
    mid=store.chamber_save(*args)
    assert store.chamber_save("two",*args[1:]) is None
    assert store.chamber_evidence(memory_id=mid)[0]["experiment"]=="one"

@pytest.mark.parametrize("reply",[
    {"action":"speak","speech":"Hello","query":None,"target":None,"memories":[]},
    {"speech":"Hello"},
    {"speech":"Hello","action":"unavailable","position":"nowhere"},
])
def test_conversation_is_independent(reply):
    from backend.chamber import parse_reply
    decision,_=parse_reply(json.dumps(reply))
    assert decision.action=="speak" and decision.speech=="Hello"

def test_open_read_and_close_book():
    room=Chamber()
    obj=room.spawn("Book")
    obj.update(x=.63,y=.57)
    def act(action):return room.act(Decision(action=action,target=obj["id"]),room.sense())
    with pytest.raises(ValueError,match="Open"):act("read")
    act("open")
    assert "Field observations" in act("read")
    act("close")
    assert obj["state"]=="closed"

def test_distant_inspection_finishes_after_approach(tmp_path,monkeypatch):
    from backend import world
    ticks=[100.]
    monkeypatch.setattr(world.time,"monotonic",lambda:ticks[0])
    monkeypatch.setattr(world.random,"uniform",lambda a,b:.87)
    client=TestClient(create_app(tmp_path/"test.db",(None,Model(),[])))
    key="/api/chamber/"+client.post("/api/chamber").json()["id"]
    for op,value in [("spawn","Chair"),("initiate","")]:
        client.post(key+"/command",json=dict(op=op,value=value)).raise_for_status()
    client.post(key+"/decision").raise_for_status()
    assert client.get("/api/graph").json()["edges"]==[]
    for _ in range(80):
        ticks[0]+=.15
        frame=client.get(key).json()
        if any(e["category"]=="NEW MEMORY" for e in frame["events"]):break
    assert client.get("/api/chamber/memory/1").json()["topic"]=="Chair"
