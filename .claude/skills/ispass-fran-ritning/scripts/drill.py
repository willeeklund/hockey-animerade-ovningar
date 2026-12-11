"""Hjälpfunktioner för att bygga övningar (Scenario-JSON) till appen.

Användning i ett generatorskript i scratchpad:

    import sys; sys.path.insert(0, "<repo>/.claude/skills/ispass-fran-ritning/scripts")
    from drill import *

    b = Builder("ex")
    b.skate("f1", [(0, -5), (3, -2)], "fast")
    b.backward("f1", [(3, 0), (3, 2)])
    b.wait("f1", 1.5, until_puck=True)
    ...
    scn = scenario("min-ovning", "Min övning", "corner", 20, players, pucks, b.actions,
                   cones=..., goals=..., notes=NOTES)
    save_exercise(scn)
"""
import json
import math
import os

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))


def P(x, y):
    return {"x": round(x, 2), "y": round(y, 2)}


class Builder:
    def __init__(self, prefix):
        self.prefix = prefix
        self.n = 0
        self.actions = []

    def _id(self, p):
        self.n += 1
        return f"{self.prefix}-{p}-{self.n}"

    def _add(self, a):
        self.actions.append(a)
        return a

    def skate(self, p, pts, speed="normal"):
        return self._add({"id": self._id(p), "kind": "skate", "playerId": p, "path": [P(*q) for q in pts], "speed": speed})

    def backward(self, p, pts, speed="normal"):
        return self._add({"id": self._id(p), "kind": "skate", "playerId": p, "path": [P(*q) for q in pts], "speed": speed, "backward": True})

    def pas(self, p, to, lift=False):
        a = {"id": self._id(p), "kind": "pass", "playerId": p, "toPlayerId": to}
        if lift:
            a["lift"] = True
        return self._add(a)

    def wait(self, p, s, until_puck=False):
        a = {"id": self._id(p), "kind": "wait", "playerId": p, "seconds": s}
        if until_puck:
            a["untilPuck"] = True
        return self._add(a)

    def shoot(self, p, goal_id, side="left", aim=None):
        a = {"id": self._id(p), "kind": "shoot", "playerId": p, "goal": side, "goalId": goal_id}
        if aim is not None:
            a["aim"] = aim
        return self._add(a)

    def drop(self, p):
        return self._add({"id": self._id(p), "kind": "drop", "playerId": p})

    def play(self, p, seconds, keep_puck=False):
        a = {"id": self._id(p), "kind": "play", "playerId": p, "seconds": seconds}
        if keep_puck:
            a["keepPuck"] = True
        return self._add(a)

    def poke(self, p, target, away_from=None, speed="normal"):
        a = {"id": self._id(p), "kind": "poke", "playerId": p, "targetId": target, "speed": speed}
        if away_from:
            a["awayFrom"] = P(*away_from)
        return self._add(a)

    def mark(self, p, target):
        return self._add({"id": self._id(p), "kind": "mark", "playerId": p, "targetId": target})


def player(pid, team, role, label, pos, heading=0.0, idle=False, support=False):
    d = {"id": pid, "team": team, "role": role, "label": label, "pos": P(*pos), "heading": round(heading, 3)}
    if idle:
        d["idle"] = True
    if support:
        d["support"] = True
    return d


def puck(pid, pos, spare=False):
    d = {"id": pid, "pos": P(*pos)}
    if spare:
        d["spare"] = True
    return d


def puck_pile(prefix, at, n=6, cols=3, gap=0.35):
    return [puck(f"{prefix}{i}", (at[0] + gap * (i % cols), at[1] + gap * (i // cols)), spare=True) for i in range(n)]


def cone(cid, pos):
    return {"id": cid, "pos": P(*pos)}


def goal(gid, pos, angle):
    return {"id": gid, "pos": P(*pos), "angle": round(angle, 4)}


def divider(did, pos, angle=0.0):
    return {"id": did, "pos": P(*pos), "angle": round(angle, 4)}


def circle(c, r, a0, a1, n):
    return [(c[0] + r * math.cos(a0 + (a1 - a0) * i / n), c[1] + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]


def lap(c, r, start_angle, clockwise=True, n=8, turns=1.0):
    """Ett varv runt en punkt. Skärmens y pekar nedåt, så medurs på skärmen är ökande vinkel."""
    sign = 1 if clockwise else -1
    return circle(c, r, start_angle, start_angle + sign * 2 * math.pi * turns, n)[1:]


def scenario(sid, name, layout, duration, players, pucks, actions, cones=None, goals=None, dividers=None,
             notes="", home_attacks="left", colors=None, seed=1, autonomous=True, updated="2026-01-01T12:00:00.000Z"):
    s = {
        "id": sid,
        "name": name,
        "updatedAt": updated,
        "players": players,
        "pucks": pucks,
        "cones": cones or [],
        "goals": goals or [],
        "actions": actions,
        "settings": {"durationSec": duration, "seed": seed, "autonomous": autonomous, "homeAttacks": home_attacks, "layout": layout, "offside": False},
        "notes": notes,
    }
    if dividers:
        s["dividers"] = dividers
    if colors:
        s["settings"]["colors"] = colors
    return s


def save_exercise(scn):
    path = os.path.join(REPO, "ovningar", f"{scn['id']}.json")
    with open(path, "w") as f:
        json.dump(scn, f, ensure_ascii=False, indent=2)
        f.write("\n")
    return path


def save_pass(slug, name, notes, refs, stations=None):
    data = {"name": name, "notes": notes}
    if stations:
        data["stations"] = stations
    data["scenarios"] = refs
    path = os.path.join(REPO, "traningspass", f"{slug}.json")
    with open(path, "w") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")
    return path


def calibrate(refs):
    """Likformig avbildning bild → plan från minst två referenspunkter.

    refs: [((px, py), (x, y)), ...], till exempel konernas mittpunkter i bilden och var de ska stå på planen.
    Returnerar en funktion (px, py) -> (x, y). Avbildningen kan rotera och skala men aldrig spegla,
    så medurs i bilden blir medurs i appen.
    """
    n = len(refs)
    mpx = sum(r[0][0] for r in refs) / n
    mpy = sum(r[0][1] for r in refs) / n
    mx = sum(r[1][0] for r in refs) / n
    my = sum(r[1][1] for r in refs) / n
    a = b = d = 0.0
    for (px, py), (x, y) in refs:
        u, v = px - mpx, py - mpy
        X, Y = x - mx, y - my
        a += u * X + v * Y
        b += u * Y - v * X
        d += u * u + v * v
    a /= d
    b /= d

    def f(px, py):
        u, v = px - mpx, py - mpy
        return (round(mx + a * u - b * v, 2), round(my + b * u + a * v, 2))

    f.scale = math.hypot(a, b)
    f.rotation = math.degrees(math.atan2(b, a))
    return f


def transform_scenario(scn, fn, turn):
    """Flytta en hel övning: fn(x, y) -> (x, y) för punkter och turn(vinkel) -> vinkel för riktningar."""
    def tp(p):
        x, y = fn(p["x"], p["y"])
        return P(x, y)
    for p in scn["players"]:
        p["pos"] = tp(p["pos"])
        p["heading"] = round(turn(p["heading"]), 4)
    for k in scn["pucks"]:
        k["pos"] = tp(k["pos"])
    for c in scn.get("cones", []):
        c["pos"] = tp(c["pos"])
    for g in scn.get("goals", []) + scn.get("dividers", []):
        g["pos"] = tp(g["pos"])
        g["angle"] = round(turn(g["angle"]), 4)
    for a in scn["actions"] + [x for r in scn.get("rounds", []) for x in r["actions"]]:
        if "path" in a:
            a["path"] = [tp(q) for q in a["path"]]
        if "awayFrom" in a:
            a["awayFrom"] = tp(a["awayFrom"])
    return scn


def mirror_x(scn):
    return transform_scenario(scn, lambda x, y: (-x, y), lambda a: math.pi - a)
