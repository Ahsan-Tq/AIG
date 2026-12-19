import json
import re
import sqlite3

from fastapi.concurrency import run_in_threadpool

from .providers import LanguageModel, ResearchError, SearchProvider
from .store import Store


def event(stage, message, **extra):
    return json.dumps({"stage": stage, "message": message, **extra}) + "\n"


async def research(question: str, store: Store, search: SearchProvider, model: LanguageModel):
    try:
        yield event("search", "Searching the web")
        sources = await search.search(question)
        if not sources:
            raise ResearchError("No usable web sources found. Try a more specific question.")
        yield event("sources", f"Retrieved {len(sources)} source(s)")
        yield event("explain", "Writing a sourced explanation")
        answer = await model.explain(question, sources)
        if answer == "INSUFFICIENT":
            raise ResearchError("The sources did not contain enough evidence to answer.")
        labels = re.findall(r"\[([^\]]*)\]", answer)
        allowed = {str(i): s for i, s in enumerate(sources, 1)}
        if (not labels or any(label not in allowed for label in labels)
                or not re.search(r"[^\W\d_]", re.sub(r"\[\d+\]", "", answer))):
            raise ResearchError("Missing or invalid citations. No answer was saved.")
        cited = {int(n): allowed[n] for n in labels}
        yield event("save", "Saving the explanation and cited sources")
        entry = await run_in_threadpool(store.save, question, answer, cited)
        yield event("complete", "Saved to knowledge", entry=entry)
    except ResearchError as exc:
        yield event("error", str(exc))
    except sqlite3.Error:
        yield event("error", "Could not save to SQLite. Check storage and permissions.")
