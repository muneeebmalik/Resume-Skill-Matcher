const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const m = require("../src/matcher.js");
const store = require("../src/store.js");

test("sentence-final skills are not dropped (TypeScript.)", () => {
  assert.deepEqual(
    m.extractSkills("Required: React, TypeScript. HTML.").sort(),
    ["HTML", "React", "TypeScript"]);
});

test("specific skill does not double-count its generic parent", () => {
  const skills = m.extractSkills("React Native, GitHub Actions, ASP.NET, SQL Server");
  assert.ok(!skills.includes("React") && !skills.includes("Git"));
  assert.ok(!skills.includes(".NET") && !skills.includes("SQL"));
  // ...but a standalone generic mention still counts
  assert.ok(m.extractSkills("SQL and MySQL").includes("SQL"));
});

test("education dates are not experience, and not a phone number", () => {
  const parsed = m.parseResume("Jane Doe\nEducation\nBS Computer Science 2020 - 2024\nHTML");
  assert.equal(parsed.experienceYears, 0);
  assert.equal(parsed.phone, null);
  assert.equal(m.parseResume("Jane Doe\n+92 300 1234567\nHTML").phone, "+92 300 1234567");
});

test("required experience needs experience context", () => {
  const match = m.analyzeFull("John Doe\nHTML CSS",
    "We need HTML. Company founded 10 years ago.").match;
  assert.equal(match.requiredExperienceYears, 0);
  assert.equal(match.overall, 80); // skills only, renormalised (Basic depth 0.8)
});

test("no free points: JD without exp/education does not inflate a weak match", () => {
  const match = m.analyzeFull("John Doe\nCooking", "Required: React, Python.").match;
  assert.equal(match.overall, 0);
  const noSkills = m.analyzeFull("John Doe\nHTML", "We need a wizard.").match;
  assert.ok(noSkills.suggestions.some((s) => s.includes("No recognised skills")));
});

test("frontend and backend skill dictionaries agree exactly", () => {
  const backend = JSON.parse(fs.readFileSync(
    path.join(__dirname, "..", "backend/app/skills.json"), "utf8"));
  assert.deepEqual(Object.keys(m.SKILL_ALIASES).sort(),
    Object.keys(backend.aliases).sort());
  for (const skill of Object.keys(m.SKILL_ALIASES)) {
    assert.deepEqual([...m.SKILL_ALIASES[skill]].sort(),
      [...backend.aliases[skill]].sort(), `aliases differ for ${skill}`);
  }
});

test("store validators reject whitespace resumes and crafted ids", () => {
  assert.equal(store.validCandidate({ name: "X", resumeText: "   " }), null);
  const c = store.validCandidate({ id: '"><script>', name: "A\u0001B", resumeText: "React" });
  assert.match(c.id, /^[A-Za-z0-9-]{1,80}$/);
  assert.ok(!c.name.includes("\u0001"));
  assert.equal(store.esc('<img src=x onerror=1>'),
    "&lt;img src=x onerror=1&gt;");
});

test("loadList dedupes ids and rejects foreign storage versions", () => {
  const data = {
    "skillmatch:v2:candidates": JSON.stringify({ version: 2, items: [
      { id: "same", name: "One", resumeText: "React" },
      { id: "same", name: "Two", resumeText: "Python" },
    ] }),
    "skillmatch:v2:jobs": JSON.stringify({ version: 99, items: [
      { id: "j1", title: "X", jd: "React" },
    ] }),
  };
  global.localStorage = {
    getItem: (k) => data[k] ?? null,
    setItem: (k, v) => { data[k] = v; },
    removeItem: (k) => { delete data[k]; },
  };
  const candidates = store.loadList("candidates", store.validCandidate, 100);
  assert.equal(candidates.length, 2);
  assert.notEqual(candidates[0].id, candidates[1].id);
  assert.deepEqual(store.loadList("jobs", store.validJob, 50), []);
  delete global.localStorage;
});
