import json
import re
import sqlite3
from itertools import zip_longest

from fastapi.concurrency import run_in_threadpool

from .graph import evidence_for, index_claims, index_local
from .providers import Explanation, LanguageModel, ResearchError, SearchProvider
from .semantic import EmbeddingUnavailable, Match, Memory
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


def recalled_sources(store: Store, matches: list[Match]) -> list[Source]:
    """Keep a bounded mix of actual cited excerpts, following lineage to the first use."""
    groups = [(m.entry_id, store.get(m.entry_id)["sources"]) for m in matches]
    seen = set()
    sources = []
    for row in zip_longest(*(group for _, group in groups)):
        for (entry_id, _), item in zip(groups, row):
            if item is None or (item["url"], item["excerpt"]) in seen:
                continue
            seen.add((item["url"], item["excerpt"]))
            original = (item.get("original_entry", entry_id), item.get("original_number", item["number"]))
            sources.append(Source(item["title"], item["url"], item["excerpt"], original))
            if len(sources) == 5:
                return sources
    return sources


async def respond(question: str, store: Store, search: SearchProvider | None, model: LanguageModel,
                  saved: dict | None, force_research: bool, memory: Memory | None,
                  compare: bool, matches: list[Match] | None = None):
    try:
        sources = []
        if force_research:
            yield event("refresh", "Researching again at your request")
        else:
            yield event("memory", "Searching existing memory")
            if compare:
                if memory is None:
                    raise EmbeddingUnavailable
                yield event("semantic", "Comparing questions and answers with local MiniLM")
                if matches is None:
                    matches = await run_in_threadpool(memory.rank, question)
                for match in matches:
                    yield event("match", match.question, entry_id=match.entry_id,
                                score=round(match.score, 4), equivalent=match.equivalent)
                equivalent = next((m for m in matches if m.equivalent), None)
                if equivalent:
                    saved = await run_in_threadpool(store.get, equivalent.entry_id)
                elif matches:
                    sources = await run_in_threadpool(recalled_sources, store, matches)
            if saved is not None:
                yield event("found", "Equivalent question found" if compare else "Knowledge found")
                yield event("recall", "Recalling acquired information")
                yield event("complete", "Recalled from memory", origin="memory", entry=saved)
                return
            if not sources:
                yield event("miss", "No matching knowledge found")

        async for update in research(question, store, search, model, memory, sources):
            yield update
    except EmbeddingUnavailable:
        yield event("error", "Install the local MiniLM model and restart AIG to compare saved knowledge.")
    except ResearchError as exc:
        yield event("error", str(exc))
    except sqlite3.Error:
        yield event("error", "Could not access SQLite. Check storage and permissions.")


async def research(question, store, search, model, memory, sources):
    searched = False
    need_web = not sources
    corrected = False
    draft = None
    if sources:
        yield event("synthesis", f"Checking {len(sources)} saved excerpt(s) for a complete answer")
    # One saved-evidence pass, one web pass and at most one correction across both.
    for _ in range(3):
        if need_web:
            if search is None:
                raise ResearchError("Additional evidence needed. Set TAVILY_API_KEY and restart AIG.")
            yield event("search", "Researching new information on the web")
            fresh = await search.search(question)
            if not fresh:
                raise ResearchError("No usable web sources found. Try a more specific question.")
            yield event("sources", f"Retrieved {len(fresh)} source(s)")
            old = {(s.url, s.excerpt) for s in sources}
            additional = [s for s in fresh if (s.url, s.excerpt) not in old]
            if not additional:
                raise ResearchError("Web search returned only previously considered evidence.")
            sources = sources + additional
            searched, need_web = True, False
            yield event("explain", "Writing a sourced explanation")
        response = await model.explain(question, sources, draft=draft)
        answer = response.text if isinstance(response, Explanation) else response
        if re.match(r"^INSUFFICIENT\b", answer, re.I):
            if not searched and answer.strip().upper() == "INSUFFICIENT":
                yield event("gap", "Saved excerpts do not cover the full question")
                need_web, draft = True, None
                continue
            raise ResearchError("The sources did not contain enough evidence to answer.")
        try:
            answer, cited = normalize_citations(answer, sources)
            if searched and all(s.original for s in cited.values()):
                raise InvalidCitation
            break
        except InvalidCitation:
            if corrected:
                raise ResearchError("Missing or invalid citations. No answer was saved.") from None
            yield event("correct", "Requesting one citation correction using the same sources")
            corrected, draft = True, answer
    else:
        raise ResearchError("No supported explanation was returned.")

    reused = sum(s.original is not None for s in cited.values())
    origin = "synthesis" if not searched else "hybrid" if reused else "research"
    yield event("save", "Saving the explanation and cited sources")
    vectors = None
    try:
        if memory is None:
            raise EmbeddingUnavailable
        vectors = (await run_in_threadpool(memory.pairs, [(question, answer)]))[0]
    except EmbeddingUnavailable:
        yield event("deferred", "MiniLM unavailable. Install it and restart to index this answer.")
    entry = await run_in_threadpool(store.save, question, answer, cited, vectors)
    # The answer is durable before graph work. Never discard it or retry the LLM
    # when a metadata section is absent, malformed or unsupported.
    try:
        await run_in_threadpool(index_local, store, entry)
    except (ValueError, sqlite3.Error):
        yield event("deferred", "Answer saved. Local graph indexing pending in Knowledge.")
    if isinstance(response, Explanation):
        evidence = {s["number"]: evidence_for(entry, s) for s in entry["sources"]}
        try:
            count = await run_in_threadpool(index_claims, store, [entry], evidence, response.claims)
            yield event("graph", f"Matched {count} model-proposed graph claim(s) to cited excerpts")
        except (ValueError, sqlite3.Error):
            yield event("deferred", "Answer saved. Optional model review deferred to Knowledge.")
    yield event("complete", "Saved to knowledge", origin=origin, entry=entry)
