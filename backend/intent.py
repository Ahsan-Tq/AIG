"""Convert an untrusted scene brief into a bounded set of drawing obligations."""
import re
from typing import Literal, get_args

from pydantic import BaseModel, ConfigDict, Field

Feature = Literal["mountain", "hill", "valley", "river", "lake", "coast", "trail", "road",
                  "bridge", "grove", "rooms", "asteroid_field", "streets"]
Relation = Literal["through_relief", "descent", "crossing", "corridor_access", "near_black_hole"]
Equipment = Literal["straw_hat", "apron", "spade", "backpack", "goggles", "lab_coat",
                    "helmet", "uniform", "field_hat", "suit"]


class Features(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    required: list[Feature] = Field(default_factory=list, max_length=12)
    optional: list[Feature] = Field(default_factory=list, max_length=12)
    relations: list[Relation] = Field(default_factory=list, max_length=5)
    required_objects: list[str] = Field(default_factory=list, max_length=12)
    placement: dict[str, Literal["by_water", "by_route", "in_room", "in_corridor", "center", "wall_side"]] = Field(
        default_factory=dict, max_length=12)
    equipment: list[Equipment] = Field(default_factory=list, max_length=10)
    pine: bool = Field(default=False, exclude_if=lambda value: not value)
    bridge_material: Literal["wood", "stone"] = "wood"

    @property
    def active(self):
        return set(self.required + self.optional)


class FeatureError(ValueError):
    """Only locally authored, safe diagnostics may be sent to the provider and UI."""


INSTRUCTIONS = """
Include a features object with this shape:
{"required":[],"optional":[],"relations":[],"required_objects":[],"placement":{},
"equipment":[],"bridge_material":"wood"}.
Extract every requested landform, water body, route, room and crossing into required.
Only incidental scenery belongs in optional. Supported features: """ + ", ".join(get_args(Feature)) + """
Use "grove" for forests with trees, "rooms" for connected interiors, and "asteroid_field"
for multiple asteroids. Supported relations: """ + ", ".join(get_args(Relation)) + """
Use through_relief for water flowing through a landform, descent for downhill trails,
crossing for a bridge over a river, corridor_access for rooms, near_black_hole for proximity.
Do not put terrain or bridges in objects. Only one relief, water body and route per scene.
Use a grass outdoor site for mountains. Prefer 16x16 or larger for landscapes.
Classrooms and other connected rooms need one named doorway per room (2..6) and an indoor
aisle. Include lockers, desks, structures and any explicitly named props as actual objects.
List exact object keys in required_objects. Use built-in tree and asteroid integer counts.
Doorways sit on thresholds automatically, so omit doorway keys from placement. Use placement to map object keys to by_water, by_route,
in_room or in_corridor when requested. Use tree counts >=6 for forests and >=6 asteroids for fields.
Copy the role. Pick relevant equipment from """ + ", ".join(get_args(Equipment)) + """.
Use wood or stone for bridges. Express conditions using the existing condition field.
Travel and crossing describe the starting scene, not a request for live simulation or an objective.
Return {"unsupported":true} for essential details or relationships outside this vocabulary.
"""

CUES = {
    "mountain": r"mountains?|mountainous|peaks?|alpine",
    "hill": r"hills?|hilly|hillside", "valley": r"valleys?",
    "river": r"rivers?|streams?|creeks?", "lake": r"lakes?|ponds?",
    "coast": r"coasts?|coastline|seashore|beach|shoreline",
    "bridge": r"bridges?|footbridge", "trail": r"trails?|paths?|footpaths?",
    "road": r"roads?|highways?", "grove": r"forest|grove|woodland|woods",
    "rooms": r"classrooms?|connected rooms|adjoining rooms|rooms along",
    "asteroid_field": r"asteroid (?:field|belt)|field of asteroids",
}
KITS = {
    "gardener": ["straw_hat", "apron", "spade"],
    "student": ["uniform", "backpack"],
    "scientist": ["lab_coat", "goggles"],
    "explorer": ["field_hat", "backpack"],
    "astronaut": ["suit", "helmet"],
}
# Backstop familiar nouns even if the model omits them from its manifest.
NOUNS = {
    "window": ("window",), "water well": ("well",),
    "locker": ("storage",), "classroom": ("doorway",), "desk": ("table",),
    "bench": ("seat",), "cabin": ("structure",), "hut": ("structure",),
    "tower": ("structure",), "barn": ("structure",),
    "black hole": ("black_hole",), "asteroid": ("asteroid",), "tree": ("tree", "palm"),
    "rock": ("rock",), "console": ("console",), "sample": ("sample",),
    "beacon": ("beacon",), "crate": ("crate",), "shelter": ("shelter",),
    "cabinet": ("cabinet",), "spill": ("spill",), "fuel cell": ("fuel_cell",),
}


def words(pattern, text):
    return re.search(r"\b(?:" + pattern + r")\b", text, re.I)


def extract(plan, prompt):
    """Keep explicit requirements even if Groq proposed a decorative or empty plan."""
    f = plan.features or Features()
    req = set(f.required)
    relations = set(f.relations)
    must = set(f.required_objects)
    equipment = set(f.equipment)
    if words("island|atoll", prompt) and (plan.site or plan.setting != "island"):
        raise FeatureError("Use the island preset without site to generate a surrounding shoreline.")
    if words("school hallway|school corridor", prompt) and not (
            plan.site and plan.site.enclosure == "indoor" and plan.layout == "aisle"):
        raise FeatureError("School corridors require an indoor site with an aisle.")
    for key, cue in CUES.items():
        if words(cue, prompt):
            req.add(key)
    for key in get_args(Equipment):
        if words(key.replace("_", " "), prompt):
            equipment.add(key)
    for role, kit in KITS.items():
        if words(role, prompt) and not words(role, plan.role):
            raise FeatureError("The requested " + role + " role is missing.")
        if words(role, plan.role):
            equipment.update(kit)
    if plan.setting == "space" and not plan.site:
        equipment.update(["helmet", "suit"])
    if words("descending|descend|downhill|down (?:a |the )?(?:mountain|hill|slope|trail|path)", prompt):
        relations.add("descent")
    if words("near (?:a |the )?black[ -]hole", prompt):
        relations.add("near_black_hole")
    if words("wooden bridge|wood bridge|wooden footbridge", prompt):
        f.bridge_material = "wood"
    if words("stone bridge|stone footbridge", prompt):
        f.bridge_material = "stone"
    if words(r"waterfalls?|volcanoes|volcano|glaciers?|tunnels?|canyons?|suspension bridge|"
             r"drawbridge|steel bridge|underwater|(?:two|multiple|[2-9]) (?:rivers|lakes|bridges)", prompt):
        raise FeatureError("Unsupported terrain or structure. Try a river, lake or simple wood or stone bridge.")
    if words(r"(?:road|trail|path) (?:beside|along|parallel to) (?:a |the )?(?:river|lake|coast)", prompt):
        raise FeatureError("Routes following a shoreline are unsupported. Try a crossing or a separate route.")
    for condition in ("abandoned", "rain", "fog", "night", "dark", "dim", "radiation"):
        if words(condition, prompt) and condition != plan.condition:
            raise FeatureError("Missing or unsupported condition: " + condition)
    for noun, allowed in NOUNS.items():
        if not words(noun + r"(?:es|s)?", prompt):
            continue
        matches = []
        for key, spec in plan.objects.items():
            label = key.replace("_", " ") + " " + getattr(spec, "name", "")
            if getattr(spec, "type", key) in allowed and words(noun + r"(?:es|s)?", label):
                matches.append(key)
        if not matches:
            raise FeatureError("Missing required object or wrong type: " + noun)
        if noun in {"classroom", "locker"} and words(noun + "s", prompt):
            if sum(plan.counts()[k] for k in matches) < 2:
                raise FeatureError("Include multiple instances of the requested " + noun + "s.")
        must.update(matches)
        for pattern, zone in [(r"river|stream|lake|sea|coast", "by_water"), (r"road|trail|path", "by_route")]:
            if words(noun + r"(?:es|s)? (?:next to|along|beside|by) (?:a |the )?(?:" + pattern + ")", prompt):
                f.placement.update(dict.fromkeys(matches, zone))
    if words("palm trees?", prompt) and not any(getattr(o, "type", "") == "palm" for o in plan.objects.values()):
        raise FeatureError("Missing palm trees. Use the palm component.")
    if words("sandstone houses?", prompt) and not any(
            getattr(o, "type", "") == "structure" and o.material == "sandstone" and words("houses?",o.name)
            for o in plan.objects.values()):
        raise FeatureError("Missing sandstone houses. Use structures with sandstone material.")
    if words("desert village", prompt):
        if not plan.site or plan.site.surface != "sand":
            raise FeatureError("A desert village needs outdoor sand terrain.")
        if words("streets?", prompt):
            req.add("streets")
        if words("water well at (?:its|the) cent(?:re|er)", prompt):
            for k, obj in plan.objects.items():
                if getattr(obj, "type", "") == "well":
                    f.placement[k] = "center"
    if "rooms" in req:
        for k, obj in plan.objects.items():
            label = k + " " + getattr(obj, "name", "")
            if words("lockers?", label):
                if words("blue lockers?", prompt) and obj.color != "blue":
                    raise FeatureError("The requested lockers must be blue.")
                f.placement[k] = "in_corridor"
            elif getattr(obj, "type", "") == "window":
                f.placement[k] = "wall_side"
            elif words("desks?", label):
                f.placement[k] = "in_room"
    if "bridge" in req:
        relations.add("crossing")
    if "rooms" in req:
        relations.add("corridor_access")
    if words("hiking down", prompt):
        relations.add("descent")
    if "descent" in relations and "road" not in req:
        req.add("trail")
    if "crossing" in relations:
        req.update(["river", "bridge"])
        if "road" not in req:
            req.add("trail")
    if "river" in req and req & {"mountain", "hill", "valley"}:
        relations.add("through_relief")
    if "corridor_access" in relations:
        req.add("rooms")
    if words("laboratory|lab", prompt) and plan.setting != "laboratory" and not (
            plan.site and plan.site.enclosure == "indoor"):
        raise FeatureError("The laboratory requires an indoor scene.")
    if "through_relief" in relations:
        req.add("river")
        if not req & {"mountain", "hill", "valley"}:
            raise FeatureError("Water through terrain needs a specified landform.")
    if "descent" in relations and not req & {"mountain", "hill", "valley"}:
        raise FeatureError("A descent needs a mountain, hill or valley.")
    if "near_black_hole" in relations:
        must.add("black_hole")
    if not (must | set(f.placement)) <= plan.objects.keys():
        raise FeatureError("A required object or placement target is missing from objects.")
    if "grove" in req and plan.counts().get("tree", 0) < 3:
        raise FeatureError("A forest needs at least three trees.")
    if "asteroid_field" in req and plan.counts().get("asteroid", 0) < 5:
        raise FeatureError("An asteroid field needs at least five asteroids.")
    optional = set(f.optional) - req
    # Incidental suggestions cannot displace an explicit landform, route or body of water.
    for group in ({"mountain", "hill", "valley"}, {"river", "lake", "coast"}, {"trail", "road"}):
        if group & req:
            optional -= group
    return Features(pine=bool(words("pine|pines", prompt)), required=sorted(req), optional=sorted(optional),
                    required_objects=sorted(must), placement=f.placement, equipment=sorted(equipment),
                    relations=sorted(relations), bridge_material=f.bridge_material)


def normalize(text):
    spelling = {"schol":"school", "halway":"hallway", "halllway":"hallway", "corridor":"hallway",
                "locckers":"lockers", "lockrs":"lockers", "gardner":"gardener", "mountian":"mountain",
                "moutain":"mountain", "traveler":"traveller", "vilage":"village", "abandond":"abandoned",
                "abondoned":"abandoned", "laboratry":"laboratory", "lab":"laboratory",
                "spaceship":"spacecraft", "scienist":"scientist", "wanderring":"wandering"}
    return re.sub(r"\b[a-z]+\b", lambda m: spelling.get(m[0].lower(), m[0]), " ".join(text.split()), flags=re.I)


def live_action(prompt):
    return words(r"autonomously|autonomous (?:crowd|agents?|behavior|behaviour|simulation)|real[- ]time simulation|simulate (?:traffic|physics)|"
                 r"(?:agents?|characters?|people|cars|students) (?:move|walk|talk|drive) (?:around|on their own)", prompt)


def local_landscape(prompt):
    """Only consume fully matched descriptions. Leave unknown details to the model."""
    text = normalize(prompt).lower().rstrip("!. ")
    text = re.sub(r"^(?:please |imagine |imagine that )?", "", text)
    text = re.sub(r"^(?:you're|i am|i'm|you are|as) ", "", text)
    text = re.sub(r"[., ]+(?:(?:you|i) have |with )?no (?:specific |fixed )?(?:objective|goal)$", "", text)
    result = downhill(text)
    if result:
        return result
    match = re.fullmatch(
        r"(?:(?:a |an )?(student|traveller|scientist|explorer|gardener|pilot) )?"
        r"(?:(?:wander|wandering|walk|walking|explore|exploring|pilot|piloting|fly|flying|standing|inside|in) "
        r"(?:(?:through|around|inside|down|in) )?)?(?:a |an |the )?(?:small )?"
        r"(school hallway|desert village|abandoned laboratory|spacecraft)"
        r"(?:(?: with | containing | near |, )(.+))?", text)
    if not match:
        return None
    role, place, details = match.groups()
    objects, placement, required = {}, {}, []
    data = dict(name=place.title(), role=role or "explorer", width=19, height=17,
                layout="scattered", resources=dict(health=100), objects=objects, objective=None)
    if place == "abandoned laboratory" and not details:
        return dict(data, setting="laboratory", condition="abandoned",
                    objects=dict(console=3, cabinet=5, sample=5, spill=3, crate=3))
    if place == "spacecraft" and " near " in text and details in ("a black hole", "the black hole", "black hole"):
        return dict(data, setting="space", condition="vacuum", objects=dict(black_hole=1, asteroid=6))
    if " near " in text or place not in ("school hallway", "desert village"):
        return None
    indoor = place == "school hallway"
    data.update(setting=place, layout="aisle" if indoor else "clustered",
                condition="lit" if indoor else "clear",
                site=dict(enclosure="indoor" if indoor else "outdoor", surface="tile" if indoor else "sand"))
    for item in re.split(r", *(?:and )?| and ", details or ""):
        item = re.sub(r"^(?:a |an )", "", item)
        if not item:
            continue
        if indoor and re.fullmatch(r"(?:(?:blue|green|red|white|yellow|black) )?lockers?", item):
            objects["locker"] = dict(name="Locker", type="storage", count=8 if item.endswith("s") else 1,
                                     color=item.split()[0] if " " in item else "neutral", material="metal")
        elif indoor and item in ("classrooms", "classroom doors", "classroom door"):
            objects["classroom"] = dict(name="Classroom door", type="doorway",
                                        count=4 if item.endswith("s") else 1, color="brown")
        elif indoor and item in ("benches", "bench"):
            objects["bench"] = dict(name="Bench", type="seat", count=3 if item=="benches" else 1, color="brown")
        elif indoor and item in ("windows", "window"):
            objects["window"] = dict(name="Window", type="window", count=6 if item=="windows" else 1, material="glass")
        elif not indoor and item in ("sandstone houses", "houses"):
            objects["house"] = dict(name=item.capitalize(), type="structure", count=10,
                                    material="sandstone" if "sandstone" in item else "stone", color="yellow")
        elif not indoor and item in ("streets", "narrow streets"):
            required.append("streets")
        elif not indoor and item in ("palm trees", "trees"):
            if item=="palm trees":
                objects["palm"]=dict(name="Palm tree", type="palm", count=9)
            else:
                objects["tree"] = 9
        elif not indoor and re.fullmatch(r"(?:water )?well(?: at (?:its|the) cent(?:re|er))?", item):
            objects["well"] = dict(name="Water well", type="well", material="stone")
            if " at " in item:
                placement["well"] = "center"
        else:
            return None
    if "classroom" in objects and "bench" in objects:
        placement["bench"] = "in_corridor"
    if "streets" in required and "house" in objects:
        placement["house"] = "by_route"
    data["features"] = dict(required=required, required_objects=list(objects), placement=placement)
    return data


def downhill(prompt):
    """Parse a narrow outdoor grammar without spending a model request."""
    text = " ".join(prompt.lower().split())
    match = re.fullmatch(
        r"(?:you are |as )?(?:a |an )?(gardener|student|explorer|scientist|astronaut) "
        r"(?:walking down|descending|hiking down) (?:a |the )?(mountain|hill|valley) "
        r"(?:through which |with )?(?:a |the )?(?:winding )?(river|stream)(?: flows)?"
        r"(?:[., ]+(?:there (?:are|is) |with )?(.+?))?[.!]?", text)
    if not match:
        return None
    role, terrain, _, details = match.groups()
    items = re.split(r", *(?:and )?| and ", details) if details else []
    objects = {}
    for item in items:
        if item in {"pine trees", "trees", "pines"}:
            objects["tree"] = 16
        elif item in {"flowers", "wildflowers"}:
            objects["flowers"] = dict(name="Wildflowers", type="plant", count=12, color="yellow")
        elif not re.fullmatch(r"(?:a )?(?:small )?(?:(?:wooden|stone|wood) )?bridge"
                              r"(?: connecting both sides of the river| over the river)?", item):
            return None
    return dict(name=terrain.title()+" River", setting=terrain, role=role, width=19, height=19,
                site=dict(enclosure="outdoor", surface="grass"), condition="clear",
                layout="clustered", resources=dict(health=100), objective=None, objects=objects,
                features=dict(required_objects=list(objects)))
