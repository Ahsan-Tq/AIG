"""One seeded island. Only this module knows the effects of objects."""
from random import Random

SIZE = 13
CENTER = 84
KINDS = ("tree", "rock", "crystal", "spring", "fungus", "bloom", "forge")
SOLID = {"tree", "rock", "water"}


def distance(a, b):
    return abs(a % SIZE - b % SIZE) + abs(a // SIZE - b // SIZE)


def adjacent(cell):
    for step in (1, SIZE, -1, -SIZE):
        dest = cell + step
        if 0 <= dest < SIZE * SIZE and distance(cell, dest) == 1:
            yield dest


def region(cell):
    x, y = cell % SIZE, cell // SIZE
    if 4 <= x <= 8 and 4 <= y <= 8:
        return "Meadow"
    if y < 5:
        return "North grove" if x < 7 else "Highlands"
    return "Lagoon" if x < 6 else "Wildwood"


def generate(seed):
    rng = Random(seed)
    objects = {str(i): "water" for i in (92, 93, 104, 105, 106, 107, 117, 118, 119, 131)}
    objects.update({"70": "crystal", "86": "fungus", "59": "forge", "109": "spring",
                    "55": "tree", "45": "rock", "111": "bloom"})
    # Preserve the two central lanes and keep all open ground connected.
    spaces = [c for c in range(SIZE**2) if str(c) not in objects
              and distance(c, CENTER) > 3 and c % SIZE != 6 and c // SIZE != 6]
    rng.shuffle(spaces)
    for kind in ["tree"]*15 + ["rock"]*8 + ["crystal"]*7 + ["fungus"]*3 + ["bloom"]*4 + ["spring", "forge"]:
        while spaces:
            spot = str(spaces.pop())
            objects[spot] = kind
            if connected(objects):
                break
            del objects[spot]
    return dict(seed=seed, tick=0, cell=CENTER, energy=80, shards=0, beacons=0,
                objects=objects, seen=[], known={}, areas=[], visits={}, last=None)


def connected(objects):
    cells = {CENTER}
    stack = [CENTER]
    while stack:
        for cell in adjacent(stack.pop()):
            if cell not in cells and str(cell) not in objects:
                cells.add(cell)
                stack.append(cell)
    return len(cells) + len(objects) == SIZE**2


def edit(world, cell, kind):
    key = str(cell)
    objects = world["objects"]
    if kind == "remove":
        if objects.get(key) not in KINDS:
            raise ValueError("Choose an object on land to remove.")
        return "Removed " + objects.pop(key)
    if kind not in KINDS or cell == world["cell"] or key in objects:
        raise ValueError("Choose an empty land tile.")
    objects[key] = kind
    return "Placed " + kind


def apply(world, choice):
    """Execute one primitive action after checking its physical preconditions."""
    here = world["cell"]
    dest = choice["next"]
    if dest is None:
        world["energy"] = min(100, world["energy"] + 5)
        return "Rested"
    if dest not in adjacent(here) or world["energy"] < 2:
        raise ValueError("Out of reach or exhausted.")
    key = str(dest)
    kind = world["objects"].get(key)
    if choice["action"] == "Move":
        if kind:
            raise ValueError("Blocked tile.")
        world["cell"] = dest
        world["energy"] -= 2
        return "Entered " + region(dest)
    if not kind or kind in SOLID:
        raise ValueError("No interaction available.")
    world["energy"] -= 2
    if kind == "forge":
        if not world["shards"]:
            return "Forge failed · missing crystal"
        world["shards"] -= 1
        world["beacons"] += 1
        return "Forged a beacon"
    if kind == "spring":
        world["energy"] = min(100, world["energy"] + 38)
        return "Drank from spring"
    del world["objects"][key]
    if kind == "crystal":
        world["shards"] += 1
        return "Collected crystal"
    if kind == "bloom":
        world["energy"] = min(100, world["energy"] + 23)
        return "Bloom restored energy"
    world["energy"] = max(0, world["energy"] - 18)
    return "Fungus drained energy"
