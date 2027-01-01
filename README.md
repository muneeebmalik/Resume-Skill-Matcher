# SkillMatch AI 🎯

**AI-Powered Resume Parser and Intelligent Skill Matching System**

Upload a resume, paste a job description — SkillMatch parses the resume,
compares skills intelligently (related skills earn partial credit), and
produces a transparent match score with matched skills, missing skills,
suggestions, and candidate ranking.

**[▶ Live demo](https://muneeebmalik.github.io/Resume-Skill-Matcher/)**

[![CI](https://github.com/muneeebmalik/Resume-Skill-Matcher/actions/workflows/ci.yml/badge.svg)](https://github.com/muneeebmalik/Resume-Skill-Matcher/actions/workflows/ci.yml)

## Screenshots

Click any screenshot to open the live project.

### Analyze page

[![SkillMatch Analyze page](https://api.microlink.io?url=https%3A%2F%2Fmuneeebmalik.github.io%2FResume-Skill-Matcher%2F%3Fv%3D11%23analyze&screenshot=true&meta=false&embed=screenshot.url)](https://muneeebmalik.github.io/Resume-Skill-Matcher/?v=11#analyze)

*Upload a resume (PDF/DOCX/TXT, parsed in the browser) or paste its text,
pick a job template or paste a job description, and run the match.
`Ctrl+K` searches candidates from anywhere.*

### Report page

[![SkillMatch Report page](https://api.microlink.io?url=https%3A%2F%2Fmuneeebmalik.github.io%2FResume-Skill-Matcher%2F%3Fv%3D11%23result&screenshot=true&meta=false&embed=screenshot.url)](https://muneeebmalik.github.io/Resume-Skill-Matcher/?v=11#result)

*Transparent score breakdown (70% skills, 20% experience, 10% education),
matched and missing skills with depth levels, TF-IDF similarity, a
10-point resume quality audit, and print/copy report actions.*

### Ranking page

[![SkillMatch Ranking page](https://api.microlink.io?url=https%3A%2F%2Fmuneeebmalik.github.io%2FResume-Skill-Matcher%2F%3Fv%3D11%23ranking&screenshot=true&meta=false&embed=screenshot.url)](https://muneeebmalik.github.io/Resume-Skill-Matcher/?v=11#ranking)

*Bulk-upload many resumes and rank every candidate against the job, with
search, score-band filters, sorting, charts and CSV export.*

### Compare page

[![SkillMatch Compare page](https://api.microlink.io?url=https%3A%2F%2Fmuneeebmalik.github.io%2FResume-Skill-Matcher%2F%3Fv%3D11%23compare&screenshot=true&meta=false&embed=screenshot.url)](https://muneeebmalik.github.io/Resume-Skill-Matcher/?v=11#compare)

*Side-by-side comparison of any two candidates: skill coverage table,
scores and strengths, so the shortlist decision is easy to explain.*

## Features

- 📄 **Resume parsing** — PDF, DOCX and TXT upload (files never leave the
  browser) or paste text; extracts name, email, phone, links, skills,
  experience years and education level
- 🧠 **Intelligent skill matching** — 178 skills with aliases
  (ReactJS → React, postgres → PostgreSQL) and a related-skill graph
  (Next.js requirement earns partial credit from React experience)
- 📊 **Transparent scoring** — 70% skills + 20% experience + 10% education,
  with per-area bars and a verdict
- ❌ **Missing skills + suggestions** — exactly what to learn or highlight
- 🏆 **Candidate ranking** — add candidates, rank them against any job,
  dashboard stats, persisted locally
- 📂 **Bulk resume upload** — drop many resumes at once, auto-rank them,
  export the ranking as CSV
- 🧬 **TF-IDF semantic similarity** — vector-space similarity between the
  resume and the job description, beyond keyword skills
- ⭐ **Resume quality audit** — 10-point checklist (contact links, quantified
  achievements, action verbs, length…) with a grade
- 🧩 **Job templates** — Frontend, Backend, Full-Stack, Data, ML, Mobile
- 🖨️ **Print/PDF report + copy-to-clipboard summary**
- 🔍 **Skill depth + score explanation** — Strong/Working/Basic evidence per
  skill (mentions + experience-section presence) and per-skill points with reasons
- ⚖️ **Candidate comparison** — side-by-side skill table for any two candidates
- 📈 **Charts** — candidate ranking bar chart and per-skill points chart
  (HiDPI canvas, dark-mode aware)
- 💾 **Saved jobs + analysis history** — reuse job descriptions and restore
  past analyses, persisted locally
- 🔎 **Ranking search / filter / sort** — find candidates by name, filter by
  score band, sort by score or name
- 🗂️ **Four-page interface** — Analyze, Report, Ranking and Compare as
  separate pages with animated transitions and hash routing (`#analyze`,
  `#result`, `#ranking`, `#compare`)
- 🌙 Dark mode, glassmorphism UI, mobile-friendly floating dock
- ⚙️ **FastAPI backend** — parse/match/rank APIs, candidate CRUD,
  MongoDB Atlas or SQLite storage, Docker support

## How scoring works

| Area | Weight | Logic |
| --- | --- | --- |
| Skills | 70% | Exact match = 1 point, related skill = 0.5 points |
| Experience | 20% | Candidate years vs years asked in the JD (capped) |
| Education | 10% | Candidate level vs level asked in the JD |

Scores support screening decisions — they do not replace human review.

## Run locally

```bash
npm start          # frontend on http://localhost:8000
npm test           # 28 frontend tests (engine, audit, UI wiring)

cd backend
pip install -r requirements.txt   # pinned runtime dependencies
# for tests/lint instead: pip install -r requirements-dev.txt
uvicorn app.main:app --reload --port 8000   # API docs at /docs
```

## Project structure

```
index.html / styles.css     Glass UI
src/matcher.js              Parsing + matching engine (browser + Node)
src/app.js                  UI logic, PDF/DOCX reading, ranking
tests/                      Engine unit tests
backend/app/engine.py       Python port of the engine
backend/app/main.py         FastAPI endpoints
backend/app/db.py           MongoDB / SQLite candidate storage
backend/tests/              API tests (14)
.env.example                Backend environment variables (placeholders)
LICENSE                     MIT license
```

## Roadmap

- [x] Bulk resume upload (multiple files)
- [x] TF-IDF semantic similarity + resume quality audit
- [ ] Semantic embeddings matching (Sentence Transformers)
- [ ] OCR for scanned resumes
- [ ] Recruiter accounts + saved jobs
- [ ] Deploy backend + connect frontend

## Author

Muneeb Asif — BS Computer Science, IISAT Gujranwala.
Built as a portfolio project; concept inspired by final-year project themes
in AI-based recruitment.

## License

MIT — see [LICENSE](LICENSE).
