import json
import re
import sqlite3

from fastapi.concurrency import run_in_threadpool

from .providers import LanguageModel, ResearchError, SearchProvider
from .store import Source, Store


def event(stage, message, **extra):
    return json.dumps({"stage": stage, "message": message, **extra}) + "\n"


class InvalidCitation(ValueError):
    """A draft may be corrected once using the same evidence."""


BRACKETS = re.compile(r"\[([^\[\]\r\n]*)\]")
REFERENCE = re.compile(r"([1-9][0-9]*)(?:\s*[-–]\s*([1-9][0-9]*))?")


def normalize_citations(answer: str, sources: list[Source]) -> tuple[str, dict[int, Source]]:
    allowed = {str(i): source for i, source in enumerate(sources, 1)}
    cited = {}

    def expand(match):
        group = re.sub(r"^sources?\b\s*:?\s*", "", match[1].strip(), flags=re.I)
        markers = []
        for item in re.split(r"[,;]", group):
            ref = REFERENCE.fullmatch(item.strip())
            if not ref:
                raise InvalidCitation
            start, end = ref[1], ref[2] or ref[1]
            # Check both endpoints before integer conversion or range expansion.
            if start not in allowed or end not in allowed or int(start) > int(end):
                raise InvalidCitation
            for number in range(int(start), int(end) + 1):
                cited[number] = allowed[str(number)]
                markers.append(f"[{number}]")
        return " ".join(markers)

    answer = answer.strip()
    if not answer:
        raise InvalidCitation
    for paragraph in re.split(r"\n\s*\n", answer):
        prose, count = BRACKETS.subn("", paragraph)
        if not count or "[" in prose or "]" in prose or not re.search(r"[^\W\d_]", prose):
            raise InvalidCitation
    normalized = BRACKETS.sub(expand, answer)
    return normalized.replace("][", "] ["), cited


async def respond(question: str, store: Store, search: SearchProvider, model: LanguageModel,
                  saved: dict | None, force_research: bool):
    if force_research:
        yield event("refresh", "Researching again at your request")
    else:
        yield event("memory", "Searching existing memory")
        if saved is not None:
            yield event("found", "Knowledge found")
            yield event("recall", "Recalling acquired information")
            yield event("complete", "Recalled from memory", origin="memory", entry=saved)
            return
        yield event("miss", "No matching knowledge found")
    async for update in research(question, store, search, model):
        yield update


async def research(question: str, store: Store, search: SearchProvider, model: LanguageModel):
    try:
        yield event("search", "Researching new information on the web")
        sources = await search.search(question)
        if not sources:
            raise ResearchError("No usable web sources found. Try a more specific question.")
        yield event("sources", f"Retrieved {len(sources)} source(s)")
        yield event("explain", "Writing a sourced explanation")
        answer = await model.explain(question, sources)
        for attempt in range(2):
            if re.match(r"^INSUFFICIENT\b", answer, re.I):
                raise ResearchError("The sources did not contain enough evidence to answer.")
            try:
                answer, cited = normalize_citations(answer, sources)
                break
            except InvalidCitation:
                if attempt:
                    raise ResearchError("Missing or invalid citations. No answer was saved.") from None
                yield event("correct", "Requesting one citation correction using the same sources")
                answer = await model.explain(question, sources, draft=answer)
        yield event("save", "Saving the explanation and cited sources")
        entry = await run_in_threadpool(store.save, question, answer, cited)
        yield event("complete", "Saved to knowledge", origin="research", entry=entry)
    except ResearchError as exc:
        yield event("error", str(exc))
    except sqlite3.Error:
        yield event("error", "Could not save to SQLite. Check storage and permissions.")
