"""Local topic cues and open-ended subcategories derived from supported definitions."""
import re
from collections import defaultdict

DOMAINS = (
    "Science & Nature", "Technology & Engineering", "Mathematics & Logic",
    "History & Geography", "Culture & Arts", "Society & Business",
    "Health & Human Body", "Everyday & General Knowledge",
)

# These are routing rules. No category below a root exists until a claim needs it.
RULES = [
    (0, "Physics/Quantum Physics", "quantum|qubit|entanglement"),
    (0, "Astronomy", "black hole|planet|neptune|earth|orbit|star|galaxy|sun|moon|astronomy|space"),
    (0, "Physics", "force|gravity|photon|light|energy|physics|electricity"),
    (0, "Biology", "biology|cell|dna|animal|plant|bird|mammal|tree|insect|bacterium|enzyme"),
    (0, "Chemistry", "chemistry|molecule|atom|chemical|oxygen|hydrogen|element"),
    (1, "Computing/Quantum Computing", "quantum comput\\w*|qubit"),
    (1, "Computing/Artificial Intelligence", "artificial intelligence|machine learning|neural network|ai"),
    (1, "Computing", "comput\\w*|software|algorithm|processor|database|programming|internet"),
    (1, "Engineering", "engineering|robot|machine|engine|circuit|sensor"),
    (2, "Mathematics/Geometry", "geometry|triangle|circle|polygon|angle"),
    (2, "Mathematics/Algebra", "algebra|equation|polynomial"),
    (2, "Mathematics", "math\\w*|number|calculus|probability|theorem|statistics"),
    (2, "Logic", "logic|predicate|proposition|deduction"),
    (3, "Geography", "geography|country|city|capital|river|mountain|continent|ocean|island"),
    (3, "History", "history|historical|war|empire|dynasty|revolution|ancient"),
    (4, "Fashion/Fashion Brands", "fashion brand|clothing brand|fashion label"),
    (4, "Fashion", "fashion|clothing|shirt|shoe|garment"),
    (4, "Storytelling/Characters", "superhero|fictional character|comic book"),
    (4, "Arts", "art|painting|music|song|movie|film|novel|poem|literature"),
    (5, "Business", "brand|company|corporation|business|market|bank|finance|economy|project manager"),
    (5, "Society", "society|government|law|education|school|politics"),
    (6, "Human Body/Anatomy", "heart|lung|liver|brain|blood|bone|muscle|human body"),
    (6, "Medicine", "health|medical|medicine|disease|drug|vaccine|hospital|treatment"),
    (7, "Home/Kitchen", "kitchen|spoon|fork|knife|mug|cup|kettle|utensil|plate"),
    (7, "Home/Household Items", "soap|brush|towel|chair|pillow|broom|furniture|household"),
    (7, "Daily Life/Stationery", "paper clip|paperclip|pencil|eraser|pen|notebook|stationery"),
    (7, "Food", "food|bread|fruit|apple|banana|coffee|tea|recipe|vegetable"),
]
PATTERNS = [(tuple([DOMAINS[i], *path.split("/")]), re.compile(r"\b(?:" + cues + r")(?:s|es)?\b", re.I))
            for i, path, cues in RULES]


def topics(text):
    found = {path for path, pattern in PATTERNS if pattern.search(text)}
    return {p for p in found if not any(q != p and q[:len(p)] == p for q in found)}


def classify(subject, predicate, obj, negated):
    """Use each endpoint's own cues first, then its immediate context."""
    left, right = topics(subject), topics(obj)
    shared = topics(f"{subject} {predicate} {obj}") or {(DOMAINS[7], "General Topics")}
    definition = not negated and predicate in {"is a", "is a form of"}
    parents = (right or left or shared) if definition else (left or shared)
    paths = set()
    for path in parents:
        # Only positive, explicit type statements can supply a new type label.
        if definition and obj.casefold() not in {x.casefold().rstrip("s") for x in path}:
            path = (*path, obj)
        paths.add(path)
    return paths | (left - parents if definition and right else set()), right or shared


def tree(rows, members):
    """Postorder traversal rolls distinct descendant concept IDs up to every ancestor."""
    children = defaultdict(list)
    direct = defaultdict(set)
    for category, concept in members:
        direct[category].add(concept)
    for node, parent, name in rows:
        children[parent].append((node, name))

    def visit(node, name):
        branches = [visit(i, label) for i, label in children[node]]
        descendants = set().union(*(c["concepts"] for c in branches))
        ids = direct[node] | descendants
        return dict(id=node, name=name, direct=sorted(direct[node] - descendants),
                    concepts=sorted(ids), children=branches)
    return [visit(i, label) for i, label in children[None]]
