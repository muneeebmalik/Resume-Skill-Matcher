# SkillMatch AI

Keyword filters reject good candidates. Someone who knows React is partly
ready for a Next.js role, but a plain keyword search scores them zero on
that requirement. SkillMatch AI gives partial credit for related skills
and shows its working, so a shortlist decision can be explained to the
person who got rejected.

**[Live demo](https://muneeebmalik.github.io/Resume-Skill-Matcher/)**

[![CI](https://github.com/muneeebmalik/Resume-Skill-Matcher/actions/workflows/ci.yml/badge.svg)](https://github.com/muneeebmalik/Resume-Skill-Matcher/actions/workflows/ci.yml)

Upload a resume as PDF, DOCX, or TXT, or paste the text. Parsing happens
in the browser with PDF.js and Mammoth, so the file stays on your machine.
Then pick a job template or paste a job description and run the match.

[![SkillMatch report page](docs/screenshots/result.jpg)](https://muneeebmalik.github.io/Resume-Skill-Matcher/#result)

## How the score is built

Skills carry 70 percent of the score, experience 20, education 10. The
engine knows 178 skills with aliases, so ReactJS counts as React and
postgres counts as PostgreSQL. A related-skill graph gives half credit
when a candidate has a neighbouring skill instead of the exact one. Each
skill also gets a depth label, Strong, Working, or Basic, based on how
often it appears and whether it shows up in the experience section.

Alongside that, TF-IDF text similarity compares the wording of the resume
with the wording of the job posting. It is keyword based, not embeddings,
so it rewards shared vocabulary rather than meaning. The report lists matched skills, missing
skills, and what each one did to the score. There is also a 10-point
resume quality checklist covering contact links, quantified achievements,
action verbs, and length.

For bulk screening, upload many resumes at once and rank everyone against
the same job. You can search the ranking, filter by score band, export it
as CSV, and put any two candidates side by side.

[![SkillMatch ranking page](docs/screenshots/ranking.jpg)](https://muneeebmalik.github.io/Resume-Skill-Matcher/#ranking)

[![SkillMatch compare page](docs/screenshots/compare.jpg)](https://muneeebmalik.github.io/Resume-Skill-Matcher/#compare)

## A note on the backend

The demo needs no server. There is an optional FastAPI backend in
`backend/` exposing parse, match, and rank endpoints with candidate
storage on MongoDB Atlas or SQLite. Candidate and ranking endpoints fail
closed without an API key in every setup, and ranking responses do not echo candidate
personal data back. The matching engine exists twice, once in JavaScript
for the browser and once in Python for the API, with tests on both sides.

Scores here support a human decision. They do not replace reading the
resume.

## Running it

```bash
npm start
npm test
npm run build

cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Frontend tests: 28. Backend tests: 15. CI runs both, plus linting and a
browser smoke test, on every push.

The page loads `src/app.js`, a single script built by `npm run build` from
the modules in `src/modules/`. GitHub Pages serves the repo as-is with no
bundler, so the built file is committed on purpose; edit the modules and
rebuild rather than editing `src/app.js` by hand.

## Author

Muneeb Asif, BS Computer Science, IISAT Gujranwala. MIT licensed, see
[LICENSE](LICENSE).
