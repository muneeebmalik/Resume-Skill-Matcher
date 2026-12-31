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
Tests: `pip install -r requirements-dev.txt && pytest`
Docker: `docker build -t skillmatch-api backend && docker run -p 8000:8000 skillmatch-api`
