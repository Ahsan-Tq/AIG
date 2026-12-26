"""A partial map, A* search and one-step utility decisions."""
from heapq import heappop, heappush
from random import Random

from .habitat import SIZE, SOLID, adjacent, distance, region


def nearby(world):
    return [c for c in range(SIZE**2) if distance(c, world["cell"]) <= 3]


def observe(world):
    visible = nearby(world)
    discovered = sorted(set(visible).difference(world["seen"]))
    world["seen"].extend(discovered)
    events = []
    if discovered:
        events.append(f"Mapped {len(discovered)} tiles")
    for cell in visible:
        key = str(cell)
        old = world["known"].pop(key, None)
        kind = world["objects"].get(key)
        if kind:
            world["known"][key] = kind
        if kind != old and cell not in discovered:
            events.append(f"Observed {kind or 'open ground'} at {cell % SIZE},{cell // SIZE}")
    for cell in discovered:
        area = region(cell)
        if area not in world["areas"]:
            world["areas"].append(area)
            events.append("Discovered " + area)
        kind = world["objects"].get(str(cell))
        if kind:
            events.append(f"Saw {kind} at {cell % SIZE},{cell // SIZE}")
    return events


def route(start, goals, walkable):
    """Shortest four-way path to any target using an admissible lower bound."""
    if not goals:
        return None
    queue = [(0, 0, start)]
    parent = {start: None}
    cost = {start: 0}
    while queue:
        _, steps, cell = heappop(queue)
        if steps != cost[cell]:
            continue
        if cell in goals:
            path = []
            while cell != start:
                path.append(cell)
                cell = parent[cell]
            return path[::-1]
        for dest in adjacent(cell):
            if dest in walkable and steps + 1 < cost.get(dest, float("inf")):
                cost[dest] = steps + 1
                parent[dest] = cell
                estimate = min(distance(dest, goal) for goal in goals)
                heappush(queue, (steps + 1 + estimate, steps + 1, dest))
    return None


def context(kind, shards):
    return kind + (" · loaded" if shards else " · empty") if kind == "forge" else kind


def learn(skills, key, delta, episode):
    record = skills.setdefault(key, dict(count=0, energy=0, shards=0, beacons=0))
    record["count"] += 1
    record["last"] = episode
    for field, value in delta.items():
        record[field] += (value - record[field]) / record["count"]
    return f"{key} · trial {record['count']}"


def evaluate(world, skills, concepts):
    """No object effects enter this function except through observed outcomes."""
    start = world["cell"]
    seen = set(world["seen"])
    known = {int(k): v for k, v in world["known"].items()}
    open_cells = seen.difference(known)
    energy = world["energy"]
    curiosity = 1 - len(seen) / SIZE**2
    options = []
    recalled = {}
    unknown = set()
    kinds = set(known.values()).difference(SOLID)
    for kind in sorted(kinds):
        key = context(kind, world["shards"])
        if key in skills:
            recalled[key] = skills[key]
        else:
            unknown.add(key)

    def add(label, score, path, target, reason):
        action = "Move" if path else "Try" if target is not None else "Idle"
        options.append(dict(objective=label, action=action, next=path[0] if path else target,
                            kind=known.get(target), target=target, score=round(score, 2), reason=reason))

    add("Rest", 24 if energy < 12 else 1 if energy < 75 else .01, [], None,
        "Low energy" if energy < 12 else "Conserve energy")
    if energy >= 2:
        for cell, kind in sorted(known.items()):
            if kind in SOLID:
                continue
            path = route(start, set(adjacent(cell)) & open_cells, open_cells)
            if path is None:
                continue
            key = context(kind, world["shards"])
            past = recalled.get(key)
            if past:
                # Value energy in proportion to need. Saturated refills have little value.
                gain = min(100 - energy, past["energy"])
                value = gain * (100 - energy) / 100 if gain > 0 else gain
                value += 11 * past["shards"] + 32 * past["beacons"]
                reason = f"Mean outcome of {past['count']} trial(s)"
            else:
                value = 13 + 4 * curiosity
                reason = "Untried interaction"
            add("Try " + kind, value - len(path) * .85, path, cell, reason)
        for cell in sorted(open_cells):
            if cell == start:
                continue
            unseen = sum(n not in seen for n in adjacent(cell))
            visits = world["visits"].get(str(cell), 0)
            if not unseen and visits >= 2:
                continue
            path = route(start, {cell}, open_cells)
            if path:
                score = (7 + 3 * curiosity + unseen if unseen else 1.8 / (1 + visits)) - .55 * len(path)
                add("Explore" if unseen else "Survey", score, path, cell,
                    "Unmapped boundary" if unseen else "Infrequently visited")
    # Seeded tie breaks preserve reproducibility across process restarts.
    Random(world["seed"] * 1000003 + world["tick"]).shuffle(options)
    options.sort(key=lambda option: -option["score"])
    visible = [{"kind": known[c], "cell": c} for c in nearby(world) if c in known]
    references = [concepts[k] for k in sorted(set(known.values())) if k in concepts]
    return dict(options=options, nearby=visible, memories=recalled, references=references,
                curiosity=round(curiosity * 100), uncertainty=round(100 * len(unknown) / max(1, len(kinds))))
