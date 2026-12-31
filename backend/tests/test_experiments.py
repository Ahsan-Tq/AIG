import json
import threading
import asyncio
from fastapi.testclient import TestClient
from backend.main import create_app
from backend.store import Store, Source
from backend.quota import Limited


class Model:
    def __init__(self):self.calls=[]
    async def conversation(self,ctx):
        self.calls.append(ctx)
        data=dict(speech="I see the escape objective.",expression="curiosity",observation="A spacecraft is described.")
        if ctx["scenario"]:
            data.update(scenario=dict(environment="Spacecraft",objective="Escape",actions=["Adjust heading"],
                conditions=["Approaching a black hole"],resources=["Thruster"],constraints=["Limited thrust"]),
                action="Adjust heading",justification="Test a course change.",narrative="The craft turns away.")
        return json.dumps(data)


def test_cognitive_cycle(tmp_path):
    path=tmp_path/"db"
    store=Store(path)
    store.save("What is a black hole?","Gravity affects trajectories [1].",{1:Source("Gravity","https://example.org","Gravity affects trajectories.")})
    model=Model()
    app=create_app(path,(None,model,[]),encoder=lambda texts:[[1,0] for _ in texts])
    c=TestClient(app)
    base="/api/experiments/"+c.post("/api/experiments").json()["id"]
    def turn(kind,text=""):
        res=c.post(base+"/turn",json=dict(kind=kind,text=text));res.raise_for_status();return res.json()
    assert turn("awaken")["speech"]
    assert turn("message","hi")["speech"] and model.calls[-1]["history"]
    assert any(e["link"]=="/api/knowledge/1" for e in turn("scenario","Scientist aboard a spacecraft approaching a black hole. Escape.")["events"])
    assert turn("step")["world"]["remaining"]==3
    assert not any(e["label"]=="New memory" for e in turn("step")["events"])
    c.post(base+"/control/suspend")
    assert c.post(base+"/turn",json={"kind":"step"}).status_code==409
    c.post(base+"/control/resume")
    turn("teach","Observer reports a second antenna.")
    c.post(base+"/control/terminate")
    assert c.post(base+"/turn",json={"kind":"step"}).status_code==404
    reopened=TestClient(create_app(path,(None,model,[]),encoder=lambda texts:[[1,0] for _ in texts]))
    assert reopened.get("/api/chamber/memory/1").json()["source"]=="EXPERIMENTAL"
    assert reopened.get("/api/chamber/memory/2").json()["source"]=="USER_TAUGHT"
    assert reopened.get("/api/graph").json()["edges"]


def test_quota_and_late_reply(tmp_path):
    entered,release=threading.Event(),threading.Event()
    class Slow:
        async def conversation(self,ctx):
            if ctx["message"]=="quota":raise Limited(2,False,True)
            entered.set();await asyncio.to_thread(release.wait,4)
            return '{"speech":"late"}'
    with TestClient(create_app(tmp_path/"db",(None,Slow(),[]))) as c:
        base="/api/experiments/"+c.post("/api/experiments").json()["id"]
        def turn(text):return c.post(base+"/turn",json=dict(kind="message",text=text))
        result=[]
        task=threading.Thread(target=lambda:result.append(turn("hello")));task.start()
        assert entered.wait(3)
        assert turn("duplicate").status_code==409
        c.post(base+"/control/suspend");release.set();task.join(4)
        assert result[0].status_code==409
        c.post(base+"/control/resume")
        assert turn("quota").status_code==429
        assert turn("another").status_code==409

def test_consumable_research_and_missing_memory(tmp_path):
    class Search:
        calls=0
        async def search(self,q):
            self.calls+=1
            return [Source("Test source","https://example.org","Evidence excerpt.")]
    class Agent(Model):
        async def explain(self,q,sources,**kwargs):return "Supported statement [1]."
        async def extract(self,*args):return []
        async def conversation(self,ctx):
            data=json.loads(await super().conversation(ctx))
            if "scenario" in data:data["scenario"]["costs"]={"Adjust heading":"Thruster"}
            if ctx["message"]=="invalid":data["action"]="Invented action"
            return json.dumps(data)
    search=Search()
    c=TestClient(create_app(tmp_path/"db",(search,Agent(),[]),encoder=lambda texts:[[1,0] for _ in texts]))
    key="/api/experiments/"+c.post("/api/experiments").json()["id"]
    def turn(kind,text=""):return c.post(key+"/turn",json=dict(kind=kind,text=text))
    assert "No relevant" in turn("awaken").json()["events"][0]["text"]
    assert turn("scenario","Escape using one expendable thruster").json()["world"]["consumed"]==["Thruster"]
    blocked=turn("step").json()
    assert blocked["world"]["remaining"]==4 and any("blocked" in e["text"] for e in blocked["events"])
    assert turn("message","invalid").json()["speech"]
    results=turn("research","What causes tides?").json()
    assert any("Saved to knowledge" in e["text"] for e in results["events"])
    assert turn("research","Again?").status_code==409 and search.calls==1
