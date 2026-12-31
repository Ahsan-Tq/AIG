import sys,tempfile,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
from backend.main import create_app
from backend.store import Store,Source
import uvicorn
class Fixture:
 async def chamber(self,ctx):
    item=ctx["visible"][0] if ctx["visible"] else None
    action="move"
    if item:
        d=sum((a-item[b])**2 for a,b in zip(ctx["location"],("x","y")))
        action="approach" if d>.25**2 else "inspect"
    return json.dumps(dict(action=action,target=item["id"] if item else None,position=[.58,.52],speech="I see "+(item["appearance"] if item else "the chamber walls")+".",reason="Sample the accessible surroundings."))
with tempfile.TemporaryDirectory() as t:
 db=Path(t)/"fixture.sqlite"
 Store(db).save("How do magnets work?","Magnets have poles [1].",{1:Source("Fixture","https://example.org","Magnets have poles.")})
 uvicorn.run(create_app(db,(None,Fixture(),[]),encoder=lambda texts:[[1,0] for _ in texts]),port=8021,log_level="warning")
