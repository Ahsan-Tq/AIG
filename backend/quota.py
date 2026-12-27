"""Per-adapter quota state. Store timing and counters only, never provider text."""
import asyncio
import math
import re
import time
from email.utils import parsedate_to_datetime


class ResearchError(Exception):
    """A safe, user-facing failure."""


class Limited(ResearchError):
    def __init__(self, seconds, daily, known):
        self.seconds = math.ceil(seconds)
        self.queueable = known and not daily and 0 < seconds <= 60
        reason = "Daily Groq quota exhausted" if daily else (
            "Temporary model rate limit" if known else "Model usage limit")
        hint = f"Try again in {self.seconds}s." if known else "Check your free quota before retrying."
        super().__init__(f"{reason} (HTTP 429). {hint} Saved environments remain available.")


def duration(value):
    if not value:
        return None
    value = value.strip().lower()
    if re.fullmatch(r"\d+(?:\.\d+)?", value):
        seconds = float(value)
    elif re.fullmatch(r"(?:\d+(?:\.\d+)?(?:ms|[dhms]))+", value):
        units = {"d":86400, "h":3600, "m":60, "s":1, "ms":.001}
        seconds = sum(float(n)*units[u] for n,u in re.findall(r"(\d+(?:\.\d+)?)(ms|[dhms])", value))
    else:
        try:
            seconds = parsedate_to_datetime(value).timestamp() - time.time()
        except (ValueError, OverflowError, TypeError, OSError):
            return None
    return max(0, seconds) if math.isfinite(seconds) else None


class Quota:
    def __init__(self):
        self.lock = asyncio.Lock()
        self.remaining = {}
        self.reset = {}
        self.retry_after = None
        self.observed = 0
        self.until = 0
        self.daily = self.known = False

    def check(self, minimum=0):
        left = self.until - time.monotonic()
        if left > 0:
            raise Limited(left, self.daily, self.known)
        tokens = self.remaining.get("tokens")
        reset = self.observed + (self.reset.get("tokens") or 0) - time.monotonic()
        if tokens is not None and tokens < minimum and reset > 0:
            raise Limited(reset, False, True)

    def observe(self, response):
        self.observed = time.monotonic()
        headers = response.headers
        self.retry_after = duration(headers.get("retry-after"))
        exhausted = []
        for unit in ("requests", "tokens"):
            count = headers.get("x-ratelimit-remaining-"+unit, "")
            self.remaining[unit] = int(count) if re.fullmatch(r"[0-9]{1,16}", count) else None
            self.reset[unit] = duration(headers.get("x-ratelimit-reset-"+unit))
            if self.remaining[unit] == 0:
                exhausted.append(unit)

        limited = response.status_code == 429
        if not limited and not exhausted:
            return
        # A token-per-minute error can have a request-per-day header too.
        # Never infer a daily failure from the presence of that header alone.
        detail = response.text[:2048].lower() if limited else ""
        self.daily = bool(re.search(r"\b(?:daily|[rt]pd|per day)\b", detail))
        delays = [self.retry_after] if limited else []
        delays.extend(self.reset[k] for k in exhausted)
        if limited:
            for key, marker in (("requests", "rpm|rpd|requests per"), ("tokens", "tpm|tpd|tokens per")):
                if re.search(marker, detail):
                    delays.append(self.reset[key])
            if not any(delays) and not self.daily:
                delays.extend(self.reset.values())
        wait = max((d for d in delays if d), default=0)
        self.known = bool(wait)
        self.until = time.monotonic() + (wait or (86400 if self.daily else 60))
        if limited:
            raise Limited(wait or 60, self.daily, self.known)
