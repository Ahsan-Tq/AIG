"""Preset environments and composable building blocks for static scenes."""
from dataclasses import dataclass


@dataclass(frozen=True)
class Component:
    action: str
    consequence: str
    height: int = 1
    animation: str = "static"
    hazard: bool = False
    resource: str | None = None
    amount: int = 0


COMPONENTS = {
    "tree": Component("inspect", "reveal_species", 3, "sway"),
    "rock": Component("inspect", "reveal_mineral"),
    "berries": Component("collect", "gain", resource="food", amount=2),
    "spring": Component("collect", "gain", animation="ripple", resource="water", amount=3),
    "thorns": Component("contact", "lose", hazard=True, resource="health", amount=5),
    "shelter": Component("rest", "gain", 2, resource="health", amount=10),
    "asteroid": Component("inspect", "reveal_mineral", 2, "rotate"),
    "black_hole": Component("contact", "gravitational_capture", 3, "orbit", True),
    "debris": Component("contact", "lose", 1, "drift", True, "health", 15),
    "fuel_cell": Component("collect", "gain", resource="fuel", amount=5),
    "beacon": Component("activate", "transmit_signal", 2, "pulse"),
    "console": Component("activate", "restore_power", 2, "blink"),
    "sample": Component("collect", "gain", resource="samples", amount=1),
    "spill": Component("contact", "lose", 0, "bubble", True, "health", 10),
    "cabinet": Component("inspect", "reveal_contents", 2),
    "crate": Component("inspect", "reveal_contents"),
    "exit": Component("escape", "leave_area", 2, "pulse"),
}


@dataclass(frozen=True)
class Setting:
    family: str
    cues: str
    surface: str
    accent: str
    border: str | None
    objects: tuple[str, ...]
    conditions: tuple[str, ...]
    resources: tuple[str, ...]
    sprite: str


NATURE = ("tree", "rock", "berries", "spring", "thorns", "shelter", "exit", "beacon")
SPACE = ("asteroid", "black_hole", "debris", "fuel_cell", "beacon", "exit")
INDOORS = ("console", "sample", "spill", "cabinet", "crate", "exit", "beacon")
WEATHER = ("clear", "rain", "fog", "night")
LIGHT = ("lit", "dim", "abandoned", "dark")
SUPPLIES = ("health", "food", "water")

SETTINGS = {
    "forest": Setting("natural", r"forest|woods|woodland|jungle|rainforest|grove",
                      "grass", "earth", None, NATURE, WEATHER, SUPPLIES, "explorer"),
    "island": Setting("natural", r"island|isle|atoll|archipelago",
                      "grass", "sand", "water", NATURE, WEATHER, SUPPLIES, "explorer"),
    "space": Setting("space", r"space|black[ -]hole|asteroid|orbit|orbital|spacecraft|spaceship|starship",
                     "void", "stardust", None, SPACE, ("vacuum", "nebula", "radiation"),
                     ("health", "fuel"), "spacecraft"),
    "spacecraft": Setting("space", r"spacecraft|spaceship|starship|space station",
                          "deck", "grating", "hull", INDOORS + ("fuel_cell",), LIGHT,
                          ("health", "fuel", "samples"), "astronaut"),
    "laboratory": Setting("constructed", r"lab|laboratory|research facility",
                          "floor", "grating", "wall", INDOORS, LIGHT,
                          ("health", "samples"), "scientist"),
    "room": Setting("constructed", r"room|chamber|office|warehouse|building",
                    "floor", "carpet", "wall", INDOORS, LIGHT,
                    ("health", "samples"), "explorer"),
}


def vocabulary():
    return {key: dict(objects={obj: COMPONENTS[obj].action for obj in setting.objects},
                      conditions=setting.conditions, resources=setting.resources)
            for key, setting in SETTINGS.items()}

# A place name is display data. Only these pieces determine terrain and mechanics.
SURFACES = {
    "indoor": {"tile": "paving", "wood": "carpet", "carpet": "wood", "floor": "tile"},
    "outdoor": {"grass": "earth", "paving": "tile", "asphalt": "paving", "sand": "earth"},
}
COLORS = ("neutral", "blue", "green", "red", "yellow", "brown", "white", "black")
MATERIALS = ("unspecified", "wood", "metal", "glass", "plastic", "stone", "fabric", "ceramic", "sandstone")
# Each entry defines a local illustration and an allowlist of rule descriptors.
PROPS = {
    key: {"inspect": Component("inspect", "show_attributes", height)}
    for key, height in {
        "storage": 2, "doorway": 2, "seat": 1, "table": 1, "sign": 2,
        "plant": 1, "window": 2, "well": 2, "palm": 3, "structure": 3, "vehicle": 1, "prop": 1,
    }.items()
}
PROPS["seat"]["rest"] = Component("rest", "gain", resource="health", amount=10)
PROPS["doorway"]["escape"] = Component("escape", "leave_area", 2)


SITE_OBJECTS = tuple(dict.fromkeys(NATURE + INDOORS))
SITE_RESOURCES = SUPPLIES + ("samples",)


def compose(enclosure: str, surface: str) -> Setting:
    inside = enclosure == "indoor"
    return Setting("constructed" if inside or surface in ("asphalt", "paving") else "natural",
                   "", surface, SURFACES[enclosure][surface], "wall" if inside else None,
                   SITE_OBJECTS, LIGHT if inside else WEATHER, SITE_RESOURCES, "resident")


def building_blocks():
    return {
        "surfaces": {k: list(v) for k, v in SURFACES.items()},
        "conditions": {"indoor": LIGHT, "outdoor": WEATHER},
        "objects": {k: COMPONENTS[k].action for k in SITE_OBJECTS},
        "resources": SITE_RESOURCES,
        "types": {k: list(v) for k, v in PROPS.items()},
        "colors": COLORS, "materials": MATERIALS,
    }
