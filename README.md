# SkillMatch AI

SkillMatch AI is an AI-powered resume parser and intelligent skill matching
platform that helps recruiters screen candidates against a job description
with a transparent, explainable score. It brings resume parsing, skill
matching, candidate ranking, and side-by-side comparison together in one
workspace, so a shortlist decision can be explained instead of guessed.

**Upload a resume, paste a job — get a score you can explain.**

**[▶ Live demo](https://muneeebmalik.github.io/Resume-Skill-Matcher/)**

[![CI](https://github.com/muneeebmalik/Resume-Skill-Matcher/actions/workflows/ci.yml/badge.svg)](https://github.com/muneeebmalik/Resume-Skill-Matcher/actions/workflows/ci.yml)

## Table of Contents

1. [Explore the screenshots](#product-tour)
2. [See the engineering](#engineering-highlights)
3. [Live demo](https://muneeebmalik.github.io/Resume-Skill-Matcher/)
4. [Source code](https://github.com/muneeebmalik/Resume-Skill-Matcher)
5. [About the author](#about-the-author)

## The problem it addresses

Recruiters often have to read hundreds of resumes for one role. Skills are
missed, similar candidates are hard to compare, and a rejection is difficult
to justify. Keyword search alone is not enough either: a candidate who knows
React is partly ready for a Next.js role, but a plain keyword filter treats
them as a complete miss. SkillMatch AI connects those needs through a shared
workflow: parse the resume, compare skills intelligently with partial credit
for related skills, score transparently, and rank every candidate against
the same job.

## What users can do

| Capability | What it delivers |
| --- | --- |
| **Resume parsing** | Upload PDF, DOCX, or TXT resumes (parsed in the browser, files never leave it) or paste text; name, email, phone, links, skills, experience years, and education level are extracted. |
| **Intelligent skill matching** | 178 skills with aliases (ReactJS → React, postgres → PostgreSQL) and a related-skill graph, so a Next.js requirement earns partial credit from React experience. |
| **Transparent scoring** | 70% skills + 20% experience + 10% education, with per-area bars, a verdict, and a per-skill explanation of every point earned or lost. |
| **Skill depth** | Strong / Working / Basic evidence per skill, based on mentions and presence in the experience section. |
| **Candidate ranking** | Bulk-upload many resumes, rank every candidate against the job, search, filter by score band, sort, and export the ranking as CSV. |
| **Candidate comparison** | Side-by-side skill coverage table, scores, and strengths for any two candidates. |
| **Resume quality audit** | A 10-point checklist (contact links, quantified achievements, action verbs, length) with a grade, plus TF-IDF semantic similarity between resume and job description. |
| **Job templates and history** | Frontend, Backend, Full-Stack, Data, ML, and Mobile templates, saved jobs, and restorable analysis history. |

## A complete screening workflow

1. **Upload.** Add one resume or bulk-upload many — PDF, DOCX, or TXT — or
   paste the resume text directly.
2. **Parse.** Skills, experience, education, and contact details are
   extracted in the browser.
3. **Choose the job.** Pick a template or paste a job description.
4. **Match.** The engine scores skills (with related-skill partial credit),
   experience, and education, and shows matched skills, missing skills, and
   suggestions.
5. **Rank and compare.** Rank all candidates against the job, compare the
   top two side by side, and export or print the report.

## Product tour

Click any screenshot to open the live project.

### 1. Analyze

Upload a resume and define the job in one place.

[![SkillMatch Analyze page](docs/screenshots/analyze.jpg)](https://muneeebmalik.github.io/Resume-Skill-Matcher/?v=11#analyze)

*Upload a resume (PDF/DOCX/TXT, parsed in the browser) or paste its text,
pick a job template or paste a job description, and run the match.
`Ctrl+K` searches candidates from anywhere.*

### 2. Report

A transparent score breakdown for one candidate against one job.

[![SkillMatch Report page](docs/screenshots/result.jpg)](https://muneeebmalik.github.io/Resume-Skill-Matcher/?v=11#result)

*Score breakdown (70% skills, 20% experience, 10% education), matched and
missing skills with depth levels, TF-IDF similarity, a 10-point resume
quality audit, and print/copy report actions.*

### 3. Ranking

Every candidate ranked against the same job.

[![SkillMatch Ranking page](docs/screenshots/ranking.jpg)](https://muneeebmalik.github.io/Resume-Skill-Matcher/?v=11#ranking)

*Bulk-upload many resumes and rank every candidate against the job, with
search, score-band filters, sorting, charts and CSV export.*

### 4. Compare

Two candidates, side by side, so the decision is easy to explain.

[![SkillMatch Compare page](docs/screenshots/compare.jpg)](https://muneeebmalik.github.io/Resume-Skill-Matcher/?v=11#compare)

*Side-by-side comparison of any two candidates: skill coverage table,
scores and strengths, so the shortlist decision is easy to explain.*

## Engineering highlights

### Parsing that respects privacy

Resumes are parsed entirely in the browser with PDF.js and Mammoth, so a
candidate's file never leaves their machine in the live demo. Upload size
and file-count caps, magic-byte checks, and XSS escaping guard every input.

### Scoring grounded in evidence

The score is not a black box. Skills carry depth levels, related skills earn
half credit through a skill graph, TF-IDF similarity measures how closely
the resume language matches the job, and every point can be traced to a
matched or missing skill. Scores support screening decisions — they do not
replace human review.

### Controlled, secure backend

An optional FastAPI backend exposes parse, match, and rank APIs with
candidate CRUD on MongoDB Atlas or SQLite. It fails closed without an API
key when MongoDB is configured, applies rate limits and payload caps, and
never echoes candidate PII back in ranking responses.

### Product interface and repeatable delivery

The interface is a full-window, four-page workspace (Analyze, Report,
Ranking, Compare) with hash routing, a professional theme toggle, keyboard
search, and charts that stay correct in dark mode. Every push runs frontend
tests, backend tests, linting, and a browser smoke test in GitHub Actions.

## Architecture at a glance

```mermaid
flowchart LR
    Resume[Resume Upload] --> Parser[Browser Parser PDF/DOCX/TXT]
    Parser --> Engine[Skill Matching Engine]
    Job[Job Description / Template] --> Engine
    Engine --> Score[Weighted Score + TF-IDF]
    Score --> Ranking[Ranking and Comparison]
    Engine --> API[FastAPI Backend]
    API --> DB[(MongoDB / SQLite)]
```

### Matching flow

```mermaid
flowchart LR
    Skills[Extracted Skills] --> Depth[Depth: Strong / Working / Basic]
    Depth --> Match[Exact = 1, Related = 0.5]
    Match --> Weighted[70% Skills + 20% Experience + 10% Education]
    Weighted --> Verdict[Score, Missing Skills, Suggestions]
```

### Screening workflow

```mermaid
flowchart LR
    Upload --> Parse --> ChooseJob[Choose Job] --> MatchScore[Match Score] --> RankCompare[Rank and Compare]
```

## Technology stack

| Area | Technologies |
| --- | --- |
| Frontend | JavaScript, HTML/CSS, PDF.js, Mammoth |
| Matching engine | Skill graph, TF-IDF, weighted scoring (browser + Node) |
| API | Python, FastAPI, Pydantic |
| Database | MongoDB Atlas / SQLite |
| Deployment and automation | Docker, GitHub Actions, GitHub Pages |

## What this project demonstrates

| Skill area | Concrete work in the repository |
| --- | --- |
| **Applied NLP** | Resume parsing, alias resolution, related-skill graph, and TF-IDF similarity. |
| **Full-stack development** | Four-page dashboard, authenticated APIs, and persisted candidates and jobs. |
| **Backend system design** | Mirrored JS/Python engine, versioned local storage, and data-integrity checks. |
| **Security engineering** | Upload validation, XSS protection, CSV formula guard, rate limiting, and fail-closed API keys. |
| **Delivery and maintainability** | Modular code, automated tests, linting, and CI on every push. |

## About the author

SkillMatch AI is built by Muneeb Asif, BS Computer Science, IISAT
Gujranwala, as a portfolio project inspired by final-year project themes in
AI-based recruitment.

## Run locally

```bash
npm start          # frontend on http://localhost:8000
npm test           # 28 frontend tests (engine, audit, UI wiring)
npm run build      # rebuild src/app.js from src/modules/

cd backend
pip install -r requirements.txt   # pinned runtime dependencies
# for tests/lint instead: pip install -r requirements-dev.txt
uvicorn app.main:app --reload --port 8000   # API docs at /docs
```

## Project structure

```
index.html / styles.css     Four-page interface
src/matcher.js              Parsing + matching engine (browser + Node)
src/modules/                UI source modules (core, jobs/ranking, files/events, routing/search)
src/app.js                  generated bundle (npm run build) — edit modules, not this file
scripts/build.js            concatenates src/modules into src/app.js
tests/                      Engine unit tests
backend/app/engine.py       Python port of the engine
backend/app/main.py         FastAPI endpoints
backend/app/db.py           MongoDB / SQLite candidate storage
backend/tests/              API tests (14)
.env.example                Backend environment variables (placeholders)
LICENSE                     MIT license
```

## License

MIT — see [LICENSE](LICENSE).
