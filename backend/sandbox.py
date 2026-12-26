"""Atomic transitions for a single shared local experiment."""
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from . import agent, habitat


class Command(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    revision: int = Field(ge=1)
    op: Literal["step", "reset", "forget", "edit"]
    seed: int = Field(default=42, ge=0, le=999999)
    retain: bool = True
    cell: int | None = Field(default=None, ge=0, lt=habitat.SIZE**2)
    kind: str = Field(default="", max_length=16)


def advance(world, skills):
    decision = agent.evaluate(world, skills, {})
    selected = decision["options"][0]
    before = {k: world[k] for k in ("energy", "shards", "beacons")}
    origin = world["cell"]
    result = habitat.apply(world, selected)
    world["tick"] += 1
    key = str(world["cell"])
    world["visits"][key] = world["visits"].get(key, 0) + 1
    delta = {k: world[k] - v for k, v in before.items()}
    seen_count = len(world["seen"])
    memories = agent.observe(world)
    if selected["action"] == "Try":
        kind = selected["kind"]
        association = agent.context(kind, before["shards"])
        episode = dict(seed=world["seed"], tick=world["tick"], outcome=result)
        memories.append(agent.learn(skills, association, delta, episode))
    return dict(origin=origin, choice=selected, outcome=result, delta=delta, memories=memories,
                discovered=world["seen"][seen_count:])


def snapshot(store, command=None):
    def transition(world, skills):
        clear = False
        if world is None or command.op in ("reset", "forget"):
            if world is None:
                seed = 42
            else:
                seed = world["seed"] if command.op == "forget" else command.seed
                clear = command.op == "forget" or not command.retain
                if clear:
                    skills.clear()
            world = habitat.generate(seed)
            event = dict(outcome="Habitat initialized", memories=agent.observe(world), discovered=world["seen"][:])
        elif command.op == "edit":
            if command.cell is None:
                raise ValueError("Select a tile.")
            result = habitat.edit(world, command.cell, command.kind)
            event = dict(outcome=f"{result} · tile {command.cell}", memories=agent.observe(world))
        else:
            event = advance(world, skills)
        event["observed"] = {str(cell): world["known"].get(str(cell)) for cell in agent.nearby(world)}
        event.update(tick=world["tick"], seed=world["seed"], cell=world["cell"])
        world["last"] = event
        return world, event, clear

    saved = store.experiment(transition, command.revision if command else None)
    if not saved:
        return None
    revision, world, skills, recent, references = saved
    decision = agent.evaluate(world, skills, references)
    return dict(revision=revision, size=habitat.SIZE, kinds=habitat.KINDS, world=world,
                decision=decision, recent=recent, trials=sum(r["count"] for r in skills.values()))
