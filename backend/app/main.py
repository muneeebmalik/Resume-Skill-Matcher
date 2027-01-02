"""SkillMatch AI API — resume parsing, skill matching, candidate ranking.

Run: uvicorn app.main:app --reload --port 8000   Docs: /docs
"""

import os
import secrets
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Header, HTTPException, Path, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, field_validator
from starlette.middleware.base import BaseHTTPMiddleware

from . import db
from .engine import analyze_full, match_resume, parse_resume, rank_candidates


@asynccontextmanager
async def lifespan(_app: FastAPI):
    db.init_db()
    yield


app = FastAPI(
    title="SkillMatch AI API",
    description="AI-powered resume parser and intelligent skill matching.",
    version="0.7.0",
    lifespan=lifespan,
)

# CORS: explicit allowlist only (never "*"). Override with a comma-separated
# CORS_ORIGINS env var, e.g. CORS_ORIGINS=https://example.com,http://localhost:8000
_DEFAULT_ORIGINS = [
    "http://localhost:8000", "http://127.0.0.1:8000",
    "https://muneeebmalik.github.io",
]
ALLOWED_ORIGINS = [o.strip() for o in os.environ.get("CORS_ORIGINS", "").split(",")
                   if o.strip() and o.strip() != "*"] or _DEFAULT_ORIGINS
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "X-API-Key"],
    max_age=600,
)

MAX_BODY_BYTES = 6_000_000          # hard payload cap (rank: 50 x ~100k resumes)
RATE_LIMIT = 300                    # requests per IP per minute
POST_RATE_LIMIT = 120               # writes/analysis are the expensive path
_hits: dict[str, deque] = defaultdict(deque)
_post_hits: dict[str, deque] = defaultdict(deque)


class GuardMiddleware(BaseHTTPMiddleware):
    """Security headers + payload cap + simple per-IP rate limit."""

    async def dispatch(self, request: Request, call_next):
        now = time.monotonic()
        client = request.client.host if request.client else "unknown"

        def over_limit(store: dict, limit: int) -> bool:
            bucket = store[client]
            while bucket and bucket[0] < now - 60:
                bucket.popleft()
            if len(bucket) >= limit:
                return True
            bucket.append(now)
            if len(store) > 10_000:  # prune expired buckets; never reset all limits
                for key in [k for k, b in store.items() if not b or b[-1] < now - 60]:
                    del store[key]
            return False

        if over_limit(_hits, RATE_LIMIT) or (
                request.method == "POST" and over_limit(_post_hits, POST_RATE_LIMIT)):
            return JSONResponse({"detail": "Too many requests"}, status_code=429)
        declared = request.headers.get("content-length", "")
        if declared.isdigit() and int(declared) > MAX_BODY_BYTES:
            return JSONResponse({"detail": "Payload too large"}, status_code=413)
        body = await request.body()
        if len(body) > MAX_BODY_BYTES:
            return JSONResponse({"detail": "Payload too large"}, status_code=413)
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["Cache-Control"] = "no-store"
        return response


app.add_middleware(GuardMiddleware)


def _open_api_allowed() -> bool:
    """Explicit local-development opt-out; never set this when deployed."""
    return os.environ.get("SKILLMATCH_ALLOW_OPEN_API", "").strip().lower() in ("1", "true", "yes")


def require_api_key(x_api_key: str = Header(default="")) -> None:
    """Candidate records hold resume PII, so candidate CRUD + ranking fail
    closed: they need SKILLMATCH_API_KEY (constant-time compare) in every
    environment, MongoDB or SQLite. The only way to run without a key is
    the explicit SKILLMATCH_ALLOW_OPEN_API=1 dev flag."""
    expected = os.environ.get("SKILLMATCH_API_KEY", "").strip()
    if not expected:
        if _open_api_allowed():
            return
        raise HTTPException(
            status_code=503,
            detail="SKILLMATCH_API_KEY is not configured; set it, or set "
                   "SKILLMATCH_ALLOW_OPEN_API=1 for local development only")
    if not secrets.compare_digest(x_api_key, expected):
        raise HTTPException(status_code=401, detail="Invalid or missing API key")


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


def _clean_label(value: str) -> str:
    value = value.strip()
    if any(ord(ch) < 32 for ch in value):
        raise ValueError("control characters are not allowed")
    return value


class ParseRequest(StrictModel):
    resumeText: str = Field(min_length=1, max_length=100_000)


class MatchRequest(StrictModel):
    resumeText: str = Field(min_length=1, max_length=100_000)
    jobDescription: str = Field(min_length=1, max_length=50_000)
    jobTitle: str = Field(default="", max_length=120)

    _title = field_validator("jobTitle")(_clean_label)


class CandidateIn(StrictModel):
    name: str = Field(default="", max_length=120)
    resumeText: str = Field(min_length=1, max_length=100_000)

    _name = field_validator("name")(_clean_label)


class RankRequest(StrictModel):
    jobDescription: str = Field(min_length=1, max_length=50_000)
    candidates: list[CandidateIn] = Field(default=[], max_length=50)


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "service": "skillmatch-ai-api", "version": app.version,
            "database": "mongodb" if db.using_mongo() else "sqlite",
            "auth": ("api-key" if os.environ.get("SKILLMATCH_API_KEY", "").strip()
                     else "open (dev flag)" if _open_api_allowed() else "locked (no API key)")}


@app.post("/api/parse")
def parse(request: ParseRequest) -> dict:
    return parse_resume(request.resumeText)


@app.post("/api/match")
def match(request: MatchRequest) -> dict:
    parsed = parse_resume(request.resumeText)
    return {"candidate": parsed, "match": match_resume(parsed, request.jobDescription)}


@app.post("/api/candidates", status_code=201, dependencies=[Depends(require_api_key)])
def create_candidate(candidate: CandidateIn) -> dict:
    parsed = parse_resume(candidate.resumeText)
    name = candidate.name or parsed.get("name") or "Unnamed candidate"
    return db.create_candidate(name, candidate.resumeText, parsed)


@app.get("/api/candidates", dependencies=[Depends(require_api_key)])
def list_candidates() -> list[dict]:
    return db.list_candidates()


@app.get("/api/candidates/{candidate_id}", dependencies=[Depends(require_api_key)])
def get_candidate(candidate_id: str = Path(pattern=r"^[A-Za-z0-9-]{1,64}$")) -> dict:
    candidate = db.get_candidate(candidate_id)
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")
    return candidate


@app.delete("/api/candidates/{candidate_id}", status_code=204, dependencies=[Depends(require_api_key)])
def delete_candidate(candidate_id: str = Path(pattern=r"^[A-Za-z0-9-]{1,64}$")) -> None:
    if not db.delete_candidate(candidate_id):
        raise HTTPException(status_code=404, detail="Candidate not found")


@app.post("/api/rank", dependencies=[Depends(require_api_key)])
def rank(request: RankRequest) -> list[dict]:
    candidates = [c.model_dump() for c in request.candidates] or db.list_candidates()
    normalised = [
        {"name": c.get("name") or parse_resume(c["resumeText"]).get("name") or "Unnamed",
         "resumeText": c["resumeText"]}
        for c in candidates
    ]
    ranked = rank_candidates(normalised, request.jobDescription)
    return [{"name": c["name"], "match": c["match"]} for c in ranked]


@app.post("/api/analyze")
def analyze(request: MatchRequest) -> dict:
    """Advanced analysis: parse + match + TF-IDF similarity + quality audit."""
    return analyze_full(request.resumeText, request.jobDescription)
