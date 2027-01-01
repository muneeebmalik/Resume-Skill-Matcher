"""Candidate storage: MongoDB when MONGODB_URI is set, else SQLite."""

import json
import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

DB_PATH = Path(os.environ.get("SKILLMATCH_DB_PATH", Path(__file__).parent.parent / "skillmatch.db"))
MONGODB_URI = os.environ.get("MONGODB_URI", "").strip()
_collection = None


def using_mongo() -> bool:
    return bool(MONGODB_URI)


def _mongo():
    global _collection
    if _collection is None:
        from pymongo import MongoClient
        client = MongoClient(MONGODB_URI, serverSelectionTimeoutMS=5000)
        _collection = client.get_default_database("skillmatch")["candidates"]
    return _collection


def _connect() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute(
        """CREATE TABLE IF NOT EXISTS candidates (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL, resume_text TEXT NOT NULL,
            parsed TEXT NOT NULL, created_at TEXT NOT NULL)"""
    )
    return conn


def init_db() -> None:
    if using_mongo():
        _mongo().create_index("createdAt")
    else:
        with _connect():
            pass


def create_candidate(name: str, resume_text: str, parsed: dict) -> dict:
    created = datetime.now(timezone.utc).isoformat()
    if using_mongo():
        doc = {"schemaVersion": 2, "name": name, "resumeText": resume_text,
               "parsed": parsed, "createdAt": created}
        result = _mongo().insert_one(doc)
        return {"id": str(result.inserted_id), **doc}
    with _connect() as conn:
        cursor = conn.execute(
            "INSERT INTO candidates (name, resume_text, parsed, created_at) VALUES (?, ?, ?, ?)",
            (name, resume_text, json.dumps(parsed), created),
        )
        candidate_id = cursor.lastrowid
    return get_candidate(candidate_id)


def _row(row) -> dict:
    try:
        parsed = json.loads(row["parsed"])
        if not isinstance(parsed, dict):
            parsed = {}
    except (ValueError, TypeError):
        parsed = {}
    return {"id": str(row["id"]), "schemaVersion": 2, "name": row["name"],
            "resumeText": row["resume_text"], "parsed": parsed,
            "createdAt": row["created_at"]}


def list_candidates(limit: int = 200) -> list[dict]:
    limit = max(1, min(int(limit), 200))
    if using_mongo():
        return [{"id": str(d.pop("_id")), **d} for d in _mongo().find().sort("_id", -1).limit(limit)]
    with _connect() as conn:
        rows = conn.execute("SELECT * FROM candidates ORDER BY id DESC LIMIT ?", (limit,)).fetchall()
    return [_row(r) for r in rows]


def get_candidate(candidate_id) -> dict | None:
    if using_mongo():
        from bson import ObjectId
        from bson.errors import InvalidId
        try:
            doc = _mongo().find_one({"_id": ObjectId(str(candidate_id))})
        except InvalidId:
            return None
        return {"id": str(doc.pop("_id")), **doc} if doc else None
    with _connect() as conn:
        row = conn.execute("SELECT * FROM candidates WHERE id = ?", (candidate_id,)).fetchone()
    return _row(row) if row else None


def delete_candidate(candidate_id) -> bool:
    if using_mongo():
        from bson import ObjectId
        from bson.errors import InvalidId
        try:
            return _mongo().delete_one({"_id": ObjectId(str(candidate_id))}).deleted_count > 0
        except InvalidId:
            return False
    with _connect() as conn:
        return conn.execute("DELETE FROM candidates WHERE id = ?", (candidate_id,)).rowcount > 0
