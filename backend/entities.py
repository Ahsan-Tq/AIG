"""Deterministic graph identity. Vector similarity is never an identity rule."""
import re
import unicodedata

# Inflect known count nouns only. Blindly removing "s" damages Mars, gas and physics.
_COUNT = """atom galaxy planet star satellite particle system cell molecule protein
computer network algorithm model qubit bit chip processor device machine circuit transistor
graph node edge entity property concept relation relationship equation theory force field
mass wave hole cloud region area object body element material substance organism
plant animal photon electron proton neutron source detector sensor
event reaction collision explosion eclipse calculation measurement experiment process
language program function method component structure layer crystal magnet brain
glacier robot engine enzyme tissue organ gene virus browser database tool""".split()
PLURALS = {
    (w[:-1] + "ies" if w.endswith("y") else w + ("es" if w.endswith(("s", "ch")) else "s")): w
    for w in _COUNT
}
PLURALS.update({"nuclei": "nucleus", "bacteria": "bacterium", "vertices": "vertex",
                "matrices": "matrix", "analyses": "analysis", "viruses": "virus"})

# Reviewed equivalences, not generated initialisms. Avoid ambiguous abbreviations like US.
ALIASES = {
    "AI": "Artificial Intelligence", "NLP": "Natural Language Processing",
    "LLM": "Large Language Model", "LLMs": "Large Language Model",
    "CPUs": "Central Processing Unit", "GPUs": "Graphics Processing Unit",
    "CPU": "Central Processing Unit", "GPU": "Graphics Processing Unit",
    "DNA": "Deoxyribonucleic Acid", "RNA": "Ribonucleic Acid",
    "USA": "United States of America", "United States": "United States of America",
    "Region in Space": "Region of Space",
}
_EQUIVALENTS = {alias.casefold(): name for alias, name in ALIASES.items()}
_EXPANSIONS = {name.casefold() for name in ALIASES.values()}
_ENTITIES = {"earth", "sun", "moon", "mars", "jupiter", "saturn", "mercury", "venus",
             "neptune", "uranus", "united states of america"}
_PROPERTIES = {"invisible", "visible", "transparent", "translucent", "opaque", "magnetic",
               "conductive", "radioactive", "stable", "unstable", "elastic", "soluble",
               "dense", "hot", "cold", "massless", "solid", "liquid", "spherical"}
_EVENTS = {"event", "reaction", "collision", "explosion", "eclipse", "calculation", "measurement",
           "formation", "decay", "collapse", "evaporation", "eruption", "merger", "transition"}


def clean(text: str) -> str:
    text = " ".join(unicodedata.normalize("NFC", text).split())
    text = text.strip(" \t*_~\x60\"'“”‘’")
    return re.sub(r"^(?:a|an|the)\s+", "", text, flags=re.I).strip(" *_~\x60\"'“”‘’")


def resolve(text: str) -> tuple[str, str, str]:
    """Return a comparison key, display name and coarse presentation type."""
    surface = clean(text)
    words = surface.casefold().split()
    # Singularize the head of e.g. 'regions of space', never the qualifier.
    head = next((i - 1 for i, w in enumerate(words) if i and w in {"of", "in", "with", "for"}),
                len(words) - 1)
    if not words:
        raise ValueError("Empty concept")
    words[head] = PLURALS.get(words[head], words[head])
    key = " ".join(words)
    key = _EQUIVALENTS.get(key, key).casefold()
    display = " ".join(w if i and w in {"of", "in", "with", "for", "on", "and"} else w.capitalize()
                       for i, w in enumerate(key.split()))
    # Preserve established case-sensitive scientific/technical spellings.
    if key == surface.casefold() and re.fullmatch(r"(?:[A-Z][a-z]+[A-Z]\w*|[A-Z]+[0-9]+\w*|[a-z][A-Z]\w+)", surface):
        display = surface
    if re.sub(r"^(?:extremely|highly|very) ", "", key) in _PROPERTIES or key.isdecimal():
        kind = "property"
    elif words[head] in _EVENTS:
        kind = "event"
    elif key in _ENTITIES or (key not in _EXPANSIONS and words[head] not in _COUNT
                              and len(words) > 1 and all(w.istitle() for w in surface.split())):
        kind = "entity"
    else:
        kind = "concept"
    return key, display, kind


def predicate_label(predicate: str, kind: str) -> str:
    if predicate in {"is", "are"}:
        if kind == "property":
            return "has property"
        return "is a" if predicate == "are" and kind == "concept" else "is"
    if predicate.startswith("is the ") and predicate.endswith(" of"):
        return predicate[7:]
    return predicate


def valid_endpoints(subject: str, predicate: str, obj: str) -> bool:
    # A decimal clipped at its first period must never turn into "Neptune is 2".
    return (meaningful(subject) and meaningful(obj) and not clean(subject).isdecimal()
            and (not clean(obj).isdecimal() or predicate == "has atomic number"))


def meaningful(name: str) -> bool:
    """Reject dangling phrases, scaffolding and incomplete clauses before indexing."""
    words = clean(name).casefold().split()
    if not words or words[-1] in {"of", "in", "at", "on", "as", "by", "to", "from", "with",
                                  "for", "the", "a", "an", "than", "into", "about", "via"}:
        return False
    if words[0] in {"to", "and", "or", "but", "then", "these", "those", "this", "my", "their",
                    "its", "we", "our", "they", "it", "i", "he", "she", "your", "you", "such"}:
        return False
    if any(w in {"is", "are", "was", "were", "has", "have", "will", "would", "where", "when",
                 "which", "because", "while", "etc", "very", "really", "probably", "often",
                 "typically", "mostly", "likely", "alleged", "possible", "perhaps"} for w in words):
        return False
    return (" ".join(words) not in {"a", "an", "the", "it", "there", "they", "thing", "things",
                                   "stuff", "information", "something", "someone", "unknown", "example",
                                   "other", "more", "many", "various", "none", "null", "n/a", "system of"}
            and not name.endswith(("-", "‐", "‑", "…", "...")))
