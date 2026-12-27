"""Seeded physical layout. No model calls, simulation or agent navigation."""
from math import cos, sin, pi

import networkx as nx
from pydantic import BaseModel, ConfigDict, Field

from .intent import FeatureError

WATER = {"water", "river", "lake", "sea"}
DECK = {"wood_bridge", "stone_bridge"}
ROUTES = DECK | {"trail", "road"}
BLOCKED = WATER | {"outside", "partition", "wall", "hull"}
LAND = {"grass", "earth", "sand", "shale", "snow"}
RELIEF = {"mountain", "hill", "valley"}


class Layer(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")


class Room(Layer):
    door: str
    left: int
    right: int
    top: int
    bottom: int
    entrance: list[int] = Field(min_length=2, max_length=2)

    def contains(self, x, y):
        return self.left <= x <= self.right and self.top <= y <= self.bottom


class Geography(Layer):
    heights: list[list[int]]
    river: list[list[int]] = Field(default_factory=list)
    route: list[list[int]] = Field(default_factory=list)
    rooms: list[Room] = Field(default_factory=list)


def need(condition, message):
    if not condition:
        raise FeatureError(message)


def natural(plan):
    return plan.environment.surface in ("grass", "sand") or (
        plan.features and bool(plan.features.active & (RELIEF | {"river", "lake", "coast", "trail", "road", "grove"})))


def configure(plan):
    f = plan.features
    active = f.active
    inside = plan.environment.border in ("wall", "hull")
    space = plan.environment.surface == "void"
    if "streets" in active:
        need(plan.environment.surface == "sand" and active == {"streets"},
             "Village lanes require a sandy site without other terrain layers.")
    if "rooms" in active:
        need(inside, "Connected rooms require an indoor setting.")
        doors = sum(v.count for v in plan.objects.values() if getattr(v, "type", "") == "doorway")
        need(1 <= doors <= 6, "Connected rooms need one to six doorway objects.")
        plan.width = max(plan.width, 6*((doors+1)//2)+1, 14)
        plan.height = max(plan.height, 14)
    if "near_black_hole" in f.relations or "asteroid_field" in active:
        need(space, "Astronomical features require open space.")
    if active - {"rooms", "asteroid_field"}:
        need(not inside and not space, "Outdoor geography requires an outdoor setting.")
    if "grove" in active:
        need(plan.counts().get("tree", 0) >= 3, "A grove needs trees.")
    if natural(plan):
        need(len(active & RELIEF) <= 1 and len(active & {"lake", "coast", "river"}) <= 1
             and len(active & {"road", "trail"}) <= 1,
             "Choose one landform, one water body and one route.")
        need(not ("descent" in f.relations and not active & RELIEF),
             "A descending route needs a relief.")
        need("through_relief" not in f.relations or ("river" in active and active & RELIEF),
             "Flow through terrain needs a river and a landform.")
        need("bridge" not in active or "crossing" in f.relations, "A bridge requires a river crossing.")
        need(plan.setting != "island" or not active & {"lake", "river"},
             "An additional inland water body on an island is unsupported.")
        plan.width = max(plan.width, 16)
        plan.height = max(plan.height, 15)
    return plan


def line(coords, x, y):
    # Retain intermediate cells when a winding line changes column.
    if coords:
        a, b = coords[-1]
        while a != x:
            a += 1 if x > a else -1
            coords.append([a, b])
        while b != y:
            b += 1 if y > b else -1
            coords.append([x, b])
    else:
        coords.append([x, y])


def landscape(plan, rng):
    w, h = plan.width, plan.height
    active = plan.features.active
    phase = rng.random()*2*pi
    water = "river" in active
    bridge = "bridge" in active
    island = plan.setting == "island" and not plan.site
    grid = [["outside"]*w for _ in range(h)]
    geo = Geography(heights=[[0]*w for _ in range(h)])
    mid = h//2
    channel = []
    for y in range(h):
        offset = round(1.6*sin(y*.58+phase))
        if bridge and abs(y-mid) <= 2:
            offset = 0
        channel.append(w//2+offset)
    if water:
        for y in range(1, h):
            line(geo.river, channel[y], y)
    if active & {"trail", "road"}:
        if bridge and "descent" in plan.features.relations:
            # Approach from high ground, cross on the contour, then descend the far bank.
            for y in range(2, mid+1):
                line(geo.route, w//2-4, y)
            line(geo.route, w//2+4, mid)
            for y in range(mid+1, h-2):
                line(geo.route, w//2+4, y)
        elif bridge:
            for x in range(2, w-2):
                offset = 0 if abs(x-w//2) <= 3 else round(1.6*sin(phase+x*.63))
                line(geo.route, x, mid+offset)
        else:
            for y in range(2, h-2):
                x = round(w*.24 + 1.35*sin(phase+.62*y))
                line(geo.route, max(2, min(x, channel[y]-2)), y)

    for y in range(h):
        for x in range(w):
            u, v = x/(w-1), y/(h-1)
            radius = abs(2*u-1)**2.6 + abs(2*v-1)**2.6
            rim = min(x, y, w-1-x, h-1-y)
            if island:
                if rim == 0 or radius > .79+.07*sin(x+y+phase):
                    grid[y][x] = "water"
                    continue
            elif radius > 1.16+.08*cos(phase+x*.8-y*.4):
                # Leave a connected ridge behind the source. Otherwise the
                # island cleanup could discard one complete bank.
                if not (water and y <= 1 and abs(x-channel[1]) <= 3):
                    continue
            shore = round(.72*w+1.6*cos(phase+y*.54))
            if "coast" in active and not island and x >= shore:
                grid[y][x] = "sea"
                continue
            if "lake" in active and ((u-.64)/.21)**2+((v-.52)/.25)**2 < 1+.12*sin(x+phase):
                grid[y][x] = "lake"
                continue
            # Longitudinal fall with sculpted shoulders and a lower channel.
            slope = max(0, 1-v)
            ridge = abs(x-channel[y]) if water else abs(x-w*.58)
            z = 0
            if "mountain" in active:
                shoulder = 11 + 6*cos((u-.38)*5) + 1.6*sin(phase+x*.8+y*.4)
                peak = max(0, 1-abs(u-.36)*4-abs(v-.19)*3)
                z = min(20, round(slope*shoulder + 9*peak))
            elif "hill" in active:
                z = round(7*slope*(.72+.28*cos((u-.45)*6)))
            elif "valley" in active:
                if "coast" in active:
                    ridge = abs(x-shore*.5)
                z = round(slope*5 + min(8, ridge*.95))
            if water and ridge < 2:
                z = round(slope*(11 if "mountain" in active else 4 if active & RELIEF else 0)) + ridge
            if island:
                z = round(z * max(0, 1-radius))
            elif "coast" in active:
                z = round(z*min(1, (shore-x)*.6))
            elif "lake" in active:
                distance = ((u-.64)/.21)**2 + ((v-.52)/.25)**2
                z = round(z*max(0, min(1, (distance-.88)*.65)))
            if bridge and abs(y-mid) <= 1:
                z = round((1-mid/(h-1)) * (11 if "mountain" in active else 4 if active & RELIEF else 0))
            geo.heights[y][x] = max(0, z)
            base = plan.environment.surface
            if island and radius > .52:
                base = "sand"
            if z >= 13:
                base = "snow"
            elif z >= 9:
                base = "shale"
            elif base == "grass" and rng.random() < .055:
                base = "earth"
            grid[y][x] = base

    for x, y in geo.river:
        geo.heights[y][x] = round((1-y/(h-1))*(11 if "mountain" in active else 4 if active & RELIEF else 0))
        grid[y][x] = "river"
    if "streets" in active:
        for y in range(2,h-2):
            for x in range(2,w-2):
                if abs(x-w//2)==2 or abs(y-mid)==2:
                    grid[y][x] = "lane"
    previous = None
    for x, y in geo.route:
        need(grid[y][x] not in {"water", "sea", "outside", "lake"}, "Route intersects a boundary.")
        crossing = bridge and y == mid and abs(x-w//2) <= 1
        need(grid[y][x] != "river" or crossing, "A water crossing needs a bridge.")
        grid[y][x] = plan.features.bridge_material+"_bridge" if crossing else (
            "road" if "road" in active else "trail")
        if "descent" in plan.features.relations:
            # At a crossing the path and water share the stored cell height.
            rise = (11 if "mountain" in active else 4) if bridge else (16 if "mountain" in active else 6)
            geo.heights[y][x] = round((1-y/(h-1))*rise)
        if previous is not None and not crossing:
            geo.heights[y][x] = min(previous+2, max(previous-2, geo.heights[y][x]))
        previous = geo.heights[y][x]
    # Suppress isolated pieces cut off by a jagged coast.
    floor = floor_graph(grid)
    main = max(nx.connected_components(floor), key=len)
    if water:
        need(any(x > channel[y]+1 for x,y in main) and any(x < channel[y]-1 for x,y in main),
             "River must retain land on both sides.")
    for x, y in set(floor)-main:
        grid[y][x] = "water" if island else "outside"
        geo.heights[y][x] = 0
    return grid, geo


def interior(plan):
    w, h = plan.width, plan.height
    geo = Geography(heights=[[0]*w for _ in range(h)])
    grid = [["wall" if x in (0, w-1) or y in (0, h-1) else plan.environment.surface
             for x in range(w)] for y in range(h)]
    keys = [f"{k}_{i}" for k, v in sorted(plan.objects.items()) if getattr(v, "type", "") == "doorway"
            for i in range(1, v.count+1)]
    for side in range(2):
        doors = keys[side::2]
        if not doors:
            continue
        wall = h//2 + (2 if side else -2)
        top, bottom = (wall+1, h-2) if side else (1, wall-1)
        grid[wall][1:-1] = ["partition"]*(w-2)
        for i, door in enumerate(doors):
            left = 1 + (w-1)*i//len(doors)
            right = (w-1)*(i+1)//len(doors)-1
            x = (left+right)//2
            for y in range(top, bottom+1):
                grid[y][left:right+1] = ["wood"]*(right-left+1)
                if left > 1:
                    grid[y][left-1] = "partition"
            grid[wall][x] = "threshold"
            geo.rooms.append(Room(door=door, left=left, right=right, top=top, bottom=bottom,
                                  entrance=[x, wall]))
    return grid, geo


def floor_graph(grid):
    floor = nx.grid_2d_graph(len(grid[0]), len(grid))
    floor.remove_nodes_from([(x,y) for y,row in enumerate(grid) for x,k in enumerate(row) if k in BLOCKED])
    return floor


def neighbors(x, y):
    return [(x-1,y), (x+1,y), (x,y-1), (x,y+1)]


def zone_ok(key, point, plan, grid, geo):
    x, y = point
    zone = plan.features.placement.get(key)
    if zone == "center":
        return (x,y) == (plan.width//2,plan.height//2)
    if zone == "wall_side":
        return y == 1 or x == 1
    if zone in ("by_water", "by_route"):
        kinds = WATER if zone == "by_water" else ROUTES | {"lane"}
        return any(grid[b][a] in kinds for a,b in neighbors(x,y)
                   if 0 <= a < plan.width and 0 <= b < plan.height)
    if zone == "in_room":
        return any(room.contains(x,y) for room in geo.rooms)
    if zone == "in_corridor":
        return bool(geo.rooms) and abs(y-plan.height//2) == 1
    return True


def place(plan, grid, geo, rng):
    """Remove occupied cells only if the remaining ground and all access faces stay usable."""
    floor = floor_graph(grid)
    w, h = plan.width, plan.height
    spawn = tuple(geo.route[len(geo.route)//3]) if geo.route else min(
        floor, key=lambda p: abs(p[0]-w//2)+abs(p[1]-h//2))
    if "center" in plan.features.placement.values() and spawn == (w//2,h//2):
        spawn = (w//2-1,h//2)
    positions = {r.door: tuple(r.entrance) for r in geo.rooms}
    keep = {spawn, *positions.values(), *(tuple(p) for p in geo.route)}
    # Tall foreground props on the next diagonal would cover the character.
    sx, sy = spawn
    keep.update((sx+i, sy+j) for i,j in [(0,1),(1,0),(1,1),(2,2)])
    if "center" in plan.features.placement.values():
        keep.discard((w//2,h//2))
        keep.update((w//2+i,h//2+i) for i in (1,2,3))
    # Keep canopies and other tall props out of the isometric sightline to a crossing.
    for x,y in geo.route:
        if grid[y][x] in DECK:
            keep.update((x+i, y+j) for i in range(4) for j in range(4) if abs(i-j) <= 1)
    for x,y in positions.values():
        keep.update(neighbors(x,y))
    available = [(x,y) for x,y in floor if (x,y) not in keep and grid[y][x] not in {"snow", "threshold", "lane"}
                 and (not geo.rooms or y != h//2)]
    rng.shuffle(available)
    centers = available[:3]
    keys = sorted(plan.objects, key=lambda k: (plan.features.placement.get(k)!="center", k not in plan.features.placement, k=="tree", k))
    for key in keys:
        if key == "tree" and centers:
            available.sort(key=lambda p: min((p[0]-a)**2+(p[1]-b)**2 for a,b in centers)+rng.random()*10)
        for i in range(1, plan.counts()[key]+1):
            ident = f"{key}_{i}"
            if ident in positions:
                continue
            for p in available:
                if not zone_ok(key, p, plan, grid, geo):
                    continue
                adjacent = list(floor[p])
                floor.remove_node(p)
                if nx.is_connected(floor) and all(any(q in floor for q in neighbors(*pos))
                                                  for pos in [p, *positions.values()]):
                    positions[ident] = p
                    available.remove(p)
                    break
                floor.add_node(p)
                floor.add_edges_from((p, q) for q in adjacent)
            else:
                raise FeatureError("No valid placement for all objects. Reduce counts or use a larger scene.")
    return spawn, positions


def verify(world):
    """Measure the actual snapshot, including named bindings, before commit and on reopen."""
    plan, grid, geo = world.plan, world.terrain, world.geography
    f = plan.features
    active = f.active
    w, h = plan.width, plan.height
    need(geo and len(geo.heights) == h and all(len(r) == w for r in geo.heights),
         "Missing or inconsistent heightmap.")
    levels = [z for y,row in enumerate(geo.heights) for x,z in enumerate(row) if grid[y][x] != "outside"]
    need(levels and all(0 <= z <= 20 for z in levels), "Invalid elevations.")
    if active & RELIEF:
        need(max(levels)-min(levels) >= (8 if "mountain" in active else 3), "Insufficient relief.")
    if "valley" in active:
        # The valley axis follows the channel or coastline, so test several
        # cross sections for a trough between two higher sides.
        sections = 0
        for y in range(h//5, 4*h//5):
            row = [z for x,z in enumerate(geo.heights[y]) if grid[y][x] not in {"sea","outside"}]
            if any(z < min(max(row[:i]), max(row[i+1:])) for i,z in enumerate(row)
                   if 1 < i < len(row)-2):
                sections += 1
        need(sections >= 2, "Missing valley floor.")
    def cells(kinds):
        return {(x,y) for y,row in enumerate(grid) for x,k in enumerate(row) if k in kinds}

    def trace(points):
        need(all(len(p)==2 and 0 <= p[0] < w and 0 <= p[1] < h for p in points),
             "Invalid coordinates on route or river.")
        need(len(set(map(tuple, points))) == len(points) and all(
             tuple(b) in neighbors(*a) for a,b in zip(points, points[1:])), "Disconnected route or river.")
        return [geo.heights[y][x] for x,y in points]

    if "streets" in active:
        need(cells({"lane"}) == {(x,y) for x in range(2,w-2) for y in range(2,h-2)
                                 if abs(x-w//2)==2 or abs(y-h//2)==2}, "Missing village streets.")
    stream, path = trace(geo.river), trace(geo.route)
    water = set(map(tuple, geo.river))
    route = set(map(tuple, geo.route))
    decks = cells(DECK)
    need(bool(stream)==("river" in active) and water-decks == cells({"river"}),
         "Missing or misaligned river.")
    if stream:
        need(len(stream) >= h-1 and geo.river[0][1] == 1 and geo.river[-1][1] == h-1 and
             all(a >= b for a,b in zip(stream, stream[1:])), "River must flow continuously downhill.")
    if "through_relief" in f.relations:
        need(stream and stream[0]-stream[-1] >= 3 and
             any(geo.heights[y][x] >= 3 and w//4 <= x <= 3*w//4 for x,y in water),
             "River misses elevated terrain.")
    for feature, tile in (("lake","lake"), ("coast","sea")):
        if feature in active:
            island = plan.setting == "island" and not plan.site
            body = cells({"water" if island else tile})
            need(len(body) >= 5 and nx.is_connected(nx.grid_2d_graph(w,h).subgraph(body))
                 and any(x == w-1 for x,_ in body) == (feature == "coast"),
                 "Water body has invalid boundaries or connectivity.")
    need(bool(route)==bool(active & {"road","trail"}) and route==cells(ROUTES),
         "Route geometry does not match the request.")
    if route:
        need(len(route) >= 6 and cells({"road" if "road" in active else "trail"}) and
             all(abs(a-b)<=2 for a,b in zip(path,path[1:])), "Invalid path grade or length.")
    if "descent" in f.relations:
        need(path and path[0]-path[-1] >= 3 and all(a>=b for a,b in zip(path,path[1:])),
             "Route must descend from high ground.")
    if "crossing" in f.relations:
        need(len(water & route)==1 and len(decks)==3 and decks == cells({f.bridge_material+"_bridge"}),
             "Missing or misaligned bridge.")
        x,y = next(iter(water & route))
        need(decks == {(x-1,y),(x,y),(x+1,y)} and {(x-2,y),(x+2,y)} <= route
             and {(x,y-1),(x,y+1)} <= water and len({geo.heights[b][a] for a,b in decks})==1,
             "Bridge must span water and meet both banks.")
    else:
        need(not decks and not water & route, "Unrequested water crossing.")
    objects = {o.id:o for o in world.objects}
    kinds = {o.kind for o in world.objects}
    need((set(f.required_objects) | set(f.placement)) <= kinds, "Required object missing.")
    if "grove" in active:
        need(sum(o.kind=="tree" for o in world.objects)>=3, "Missing grove.")
    if "asteroid_field" in active:
        need(sum(o.kind=="asteroid" for o in world.objects)>=5, "Missing asteroid field.")
    if "near_black_hole" in f.relations:
        p = world.agent.position
        need(any(o.kind=="black_hole" and 2 <= abs(o.position.x-p.x)+abs(o.position.y-p.y) <= 5
                 for o in world.objects), "Black hole must be near the ship.")
    if "rooms" in active:
        expected_grid, expected = interior(plan)
        need(geo.rooms and geo.rooms==expected.rooms and grid==expected_grid,
             "Missing room, partition or threshold.")
        for r in geo.rooms:
            obj = objects.get(r.door)
            need(obj and obj.sprite=="prop.doorway" and [obj.position.x,obj.position.y]==r.entrance,
                 "Door does not connect to its room.")
    else:
        need(not geo.rooms, "Unexpected rooms.")
    for o in world.objects:
        p = o.position.x, o.position.y
        need(grid[p[1]][p[0]]!="lane" and p not in route and zone_ok(o.kind,p,plan,grid,geo), "Object violates its requested placement.")
    if route:
        need((world.agent.position.x,world.agent.position.y) in route, "Spawn must be on the route.")
