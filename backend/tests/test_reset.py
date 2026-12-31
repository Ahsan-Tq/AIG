import asyncio
import threading
from fastapi.testclient import TestClient
from backend.main import create_app
from backend.store import Store, Source
from backend.tests.test_experiments import Model

CONFIRM={"confirmation":"RESET AIG MEMORY"}
URL="/api/memory/reset"
def encoder(texts):return [[1,0] for _ in texts]

class Search:
    async def search(self,q):return [Source("Gravity","https://example.org","Gravity affects trajectories.")]

class Agent(Model):
    async def explain(self,q,sources,**kw):return "Gravity affects trajectories [1]."
    async def extract(self,*args):return []

def test_reset_cycle(tmp_path):
    path=tmp_path/"memory.db"
    agent=Agent()
    def start():return TestClient(create_app(path,(Search(),agent,[]),encoder=encoder))
    client=start()
    client.post("/api/research",json={"question":"How does gravity affect trajectories?"}).raise_for_status()
    assert client.get("/api/knowledge").json()["count"]==1
    assert client.get("/api/graph").json()["nodes"]
    session="/api/experiments/"+client.post("/api/experiments").json()["id"]
    for kind,text in [("awaken",""),("message","What is gravity?"),("scenario","Escape a black hole")]:
        client.post(session+"/turn",json=dict(kind=kind,text=text)).raise_for_status()
    assert "R1" in agent.calls[-1]["evidence"]
    assert start().get("/api/chamber/memory/1").is_success
    assert client.post(URL,json={}).status_code==422
    assert client.get("/api/knowledge").json()["count"]==1
    result=client.post(URL,json=CONFIRM).json()
    assert client.get(session+"/phase").status_code==404
    for app in (client,start()):
        counts=app.get("/api/knowledge").json()
        assert counts["count"]==counts["unique_sources"]==0
        assert not app.get("/api/graph").json()["nodes"]
        assert app.get("/api/chamber/memory/1").status_code==404
        assert len(app.get("/api/graph/hierarchy").json()["roots"])==8
    backup=Store(tmp_path/"backups"/result["backup"])
    assert backup.get(1) and backup.chamber_evidence(memory_id=1)
    assert backup.connect().execute("SELECT count(*) FROM memory_vectors").fetchone()[0]==1
    assert Store(path).connect().execute("SELECT count(*) FROM memory_vectors").fetchone()[0]==0

def test_reset_cancels_late_research(tmp_path):
    entered,release=threading.Event(),threading.Event()
    class Slow(Agent):
        async def explain(self,*args,**kwargs):
            entered.set()
            await asyncio.to_thread(release.wait,5)
            return "Gravity affects trajectories [1]."
    with TestClient(create_app(tmp_path/"db",(Search(),Slow(),[]),encoder=encoder)) as c:
        t=threading.Thread(target=lambda:c.post("/api/research",json={"question":"Explain gravity"}))
        t.start()
        try:
            assert entered.wait(3)
            c.post(URL,json=CONFIRM).raise_for_status()
        finally:release.set();t.join(5)
        assert not t.is_alive()
        assert c.get("/api/knowledge").json()["count"]==0

def test_backup_failure(tmp_path,monkeypatch):
    path=tmp_path/"db"
    c=TestClient(create_app(path,(Search(),Agent(),[]),encoder=encoder))
    c.post("/api/research",json={"question":"Explain gravity"})
    def fail(*args):raise OSError
    monkeypatch.setattr(Store,"_backup",fail)
    assert c.post(URL,json=CONFIRM).status_code==503
    assert c.get("/api/knowledge").json()["count"]==1
