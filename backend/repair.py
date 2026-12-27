"""Bounded normalization for model proposals only. Never rewrite stored snapshots."""
import re

from .intent import FeatureError, normalize, words
from .scenario_registry import COMPONENTS, PROPS


def token(value):
    return re.sub(r"[ -]+", "_", value.strip().lower()) if isinstance(value, str) else value


def reference(value, objects):
    if not isinstance(value, str) or value in objects:
        return value
    key = re.sub(r"_1$", "", token(value))
    matches = []
    for name, obj in objects.items():
        aliases = [name]
        if isinstance(obj, dict) and isinstance(obj.get("name"), str):
            aliases.append(obj["name"])
        if any(token(alias).rstrip("s") == key.rstrip("s") for alias in aliases):
            matches.append(name)
    return matches[0] if len(matches)==1 else value


def repair(data, prompt):
    if not isinstance(data,dict):
        raise FeatureError("Expected one JSON object describing the scene.")
    place = data.get("setting")
    if not isinstance(place,str):
        raise FeatureError("Missing setting. Name one place in the description.")
    place = normalize(place).lower().replace("_"," ")
    if place == "open space":
        place = "space"
    data["setting"] = place
    data.setdefault("name", place.title())
    role = words("student|gardener|scientist|pilot|traveller|explorer|astronaut",prompt)
    data.setdefault("role", role[0].lower() if role else "explorer")
    data.setdefault("objective", None)
    data.setdefault("width", 18)
    data.setdefault("height", 16)
    data.setdefault("resources", {})
    if data["resources"] is None:
        data["resources"] = {}
    if isinstance(data["resources"],dict):
        data["resources"].setdefault("health",100)
    if place in ("mountain","hill","valley","park") and not data.get("site"):
        data["site"] = dict(enclosure="outdoor",surface="grass")
    if place in ("school hallway", "desert village") and not data.get("site"):
        data["site"] = (dict(enclosure="indoor",surface="tile") if place=="school hallway"
                        else dict(enclosure="outdoor",surface="sand"))
    site = data.get("site")
    if isinstance(site, dict):
        for field in ("enclosure","surface"):
            if field in site:
                site[field] = token(site[field])
        if site.get("surface") == "tiles":
            site["surface"] = "tile"
    indoor = (site.get("enclosure")=="indoor" if isinstance(site,dict)
              else place in ("room","laboratory","spacecraft"))
    default = "vacuum" if place=="space" else "lit" if indoor else "clear"
    data.setdefault("condition",next((c for c in ("abandoned","fog","rain","night","dim","dark")
                                     if words(c,prompt)), default))
    data.setdefault("layout","scattered")
    for k in ("layout","condition"):
        data[k] = token(data[k])
    if data["layout"] in ("corridor","hallway","linear") or (
            place=="school hallway" and data["layout"] in ("scattered","clustered","perimeter")):
        data["layout"]="aisle"
    for k in ("width","height"):
        if isinstance(data[k],str) and re.fullmatch("[0-9]{1,2}",data[k]):
            data[k]=int(data[k])
    goal = data["objective"]
    if isinstance(goal,dict) and goal.get("action") in ("wander","explore","look_around") and words(
            "exploring|wandering|no specific objective",prompt):
        data["objective"]=None
    if isinstance(goal,str) and token(goal) in ("","none","explore","wander","open_ended","no_objective"):
        data["objective"]=None
    objects = data.get("objects")
    if isinstance(objects,list):
        keyed = {}
        for obj in objects:
            if not isinstance(obj,dict):
                raise FeatureError("Each object needs a name and component type.")
            name = obj.pop("id", obj.get("name"))
            if not isinstance(name,str) or name in keyed:
                raise FeatureError("Object names must be present and distinct.")
            keyed[name] = obj
        objects = keyed
    if not isinstance(objects,dict):
        raise FeatureError("Objects must be a dictionary of named props or counts.")
    fixed = {}
    aliases = {"locker":"storage","door":"doorway","classroom_door":"doorway","bench":"seat",
               "chair":"seat","desk":"table","house":"structure","building":"structure",
               "palm_tree":"palm","water_well":"well","decoration":"prop","decor":"prop"}
    for old, spec in objects.items():
        key = token(old)
        if key in fixed:
            raise FeatureError("Two object names resolve to the same identifier.")
        if isinstance(spec,dict):
            # Placement belongs to the verified builder, never to model coordinates.
            spec.pop("position",None)
            spec.pop("coordinates",None)
            if "x" in spec and "y" in spec:
                spec.pop("x")
                spec.pop("y")
            spec.setdefault("name",key.replace("_"," ").title())
            for k in ("type","interaction","material","color"):
                if k in spec:
                    spec[k]=token(spec[k])
            kind = spec.get("type",key)
            if not isinstance(kind,str):
                raise FeatureError("Object type must be a component name.")
            if kind in ("time_machine","teleporter","script","portal","npc"):
                raise FeatureError("Unsupported interactive component. Only static props can be displayed.")
            if key in COMPONENTS and kind==key and spec.keys() <= {"name","type","count"} and token(spec["name"])==key:
                spec=spec.get("count",1)
            else:
                if kind not in PROPS and kind not in aliases and isinstance(spec["name"],str):
                    if (token(spec["name"])==kind or kind in ("ornament","decorative","scenery")) and spec.get("interaction","inspect")=="inspect" and words(
                            re.escape(spec["name"])+r"s?",prompt):
                        kind="prop"
                spec["type"]=aliases.get(kind,kind)
                if spec.get("material")=="wooden":
                    spec["material"]="wood"
            if isinstance(spec,dict) and isinstance(spec.get("count"),str) and re.fullmatch("[0-9]{1,2}",spec["count"]):
                spec["count"]=int(spec["count"])
        fixed[key]=spec
    data["objects"]=fixed
    if isinstance(goal,dict) and "target" in goal:
        goal["target"]=reference(goal["target"],fixed)
    f=data.get("features")
    if isinstance(f,dict):
        if isinstance(f.get("required_objects"),list):
            f["required_objects"]=[reference(k,fixed) for k in f["required_objects"]]
        if isinstance(f.get("placement"),dict):
            zones={reference(k,fixed):token(v) for k,v in f["placement"].items()}
            if len(zones)!=len(f["placement"]):
                raise FeatureError("Conflicting placement references.")
            f["placement"]=zones
        for field in ("required","optional","relations","equipment"):
            if isinstance(f.get(field),list):
                f[field]=[token(k) for k in f[field]]
    return data
