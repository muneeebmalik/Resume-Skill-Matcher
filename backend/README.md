# SkillMatch AI Backend

FastAPI backend with MongoDB (Atlas) or SQLite candidate storage.
The frontend works fully without it; the backend adds server-side
parsing/matching and persistent candidates.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Service status |
| POST | `/api/parse` | Parse resume text into structured fields |
| POST | `/api/match` | Parse + match against a job description |
| POST | `/api/candidates` | Save a candidate |
| GET | `/api/candidates` | List candidates |
| GET | `/api/candidates/{id}` | Get one candidate |
| DELETE | `/api/candidates/{id}` | Delete a candidate |
| POST | `/api/rank` | Rank supplied (or saved) candidates for a job |
| POST | `/api/analyze` | Advanced: match + TF-IDF similarity + quality audit |

## Run

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Set `MONGODB_URI` for MongoDB Atlas; otherwise SQLite is used.

## Security configuration

- `SKILLMATCH_API_KEY` — **set this in every deployed environment.** When set,
  candidate CRUD and `/api/rank` require the `X-API-Key` header (candidate
  records contain resume PII). When unset the API is open and intended for
  local development only; `GET /health` reports the current auth mode.
- `CORS_ORIGINS` — comma-separated browser origins allowed to call the API.
  Defaults to `http://localhost:8000`, `http://127.0.0.1:8000` and
  `https://muneeebmalik.github.io`. Wildcard CORS is never used.
- Requests are capped at 6 MB and 300 requests/minute/IP; rank accepts at
  most 50 candidates and unknown JSON fields are rejected.
Tests: `pip install -r requirements-dev.txt && pytest`
Docker: `docker build -t skillmatch-api backend && docker run -p 8000:8000 skillmatch-api`
