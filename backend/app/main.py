"""SkillMatch AI API — resume parsing, skill matching, candidate ranking.

Run: uvicorn app.main:app --reload --port 8000   Docs: /docs
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from . import db
from .engine import analyze_full, match_resume, parse_resume, rank_candidates


@asynccontextmanager
async def lifespan(_app: FastAPI):
    db.init_db()
    yield


app = FastAPI(
    title="SkillMatch AI API",
    description="AI-powered resume parser and intelligent skill matching.",
    version="0.3.0",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"],
)


class ParseRequest(BaseModel):
    resumeText: str = Field(min_length=1, max_length=100_000)


class MatchRequest(BaseModel):
    resumeText: str = Field(min_length=1, max_length=100_000)
    jobDescription: str = Field(min_length=1, max_length=50_000)
    jobTitle: str = ""


class CandidateIn(BaseModel):
    name: str = ""
    resumeText: str = Field(min_length=1, max_length=100_000)


class RankRequest(BaseModel):
    jobDescription: str = Field(min_length=1, max_length=50_000)
    candidates: list[CandidateIn] = []


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "service": "skillmatch-ai-api", "version": app.version,
            "database": "mongodb" if db.using_mongo() else "sqlite"}


@app.post("/api/parse")
def parse(request: ParseRequest) -> dict:
    return parse_resume(request.resumeText)


@app.post("/api/match")
def match(request: MatchRequest) -> dict:
    parsed = parse_resume(request.resumeText)
    return {"candidate": parsed, "match": match_resume(parsed, request.jobDescription)}


@app.post("/api/candidates", status_code=201)
def create_candidate(candidate: CandidateIn) -> dict:
    parsed = parse_resume(candidate.resumeText)
    name = candidate.name or parsed.get("name") or "Unnamed candidate"
    return db.create_candidate(name, candidate.resumeText, parsed)


@app.get("/api/candidates")
def list_candidates() -> list[dict]:
    return db.list_candidates()


@app.get("/api/candidates/{candidate_id}")
def get_candidate(candidate_id: str) -> dict:
    candidate = db.get_candidate(candidate_id)
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")
    return candidate


@app.delete("/api/candidates/{candidate_id}", status_code=204)
def delete_candidate(candidate_id: str) -> None:
    if not db.delete_candidate(candidate_id):
        raise HTTPException(status_code=404, detail="Candidate not found")


@app.post("/api/rank")
def rank(request: RankRequest) -> list[dict]:
    candidates = [c.model_dump() for c in request.candidates] or db.list_candidates()
    normalised = [
        {"name": c.get("name") or parse_resume(c["resumeText"]).get("name") or "Unnamed",
         "resumeText": c["resumeText"]}
        for c in candidates
    ]
    return rank_candidates(normalised, request.jobDescription)


@app.post("/api/analyze")
def analyze(request: MatchRequest) -> dict:
    """Advanced analysis: parse + match + TF-IDF similarity + quality audit."""
    return analyze_full(request.resumeText, request.jobDescription)
