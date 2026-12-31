const test = require("node:test");
const assert = require("node:assert/strict");
const { extractSkills, parseResume, matchResume, rankCandidates } = require("../src/matcher.js");

const RESUME = `Muneeb Asif
muneeb@example.com | +92 300 1234567
github.com/muneeebmalik
Skills: JavaScript, React, Node.js, MongoDB, REST API, Git
Experience: 2 years of experience building web apps
Education: BS Computer Science`;

const JD = `Frontend Developer, 2+ years of experience.
Required: React, TypeScript, Next.js, Tailwind, REST API, Git.
Bachelor's degree required.`;

test("extracts skills with aliases", () => {
  const skills = extractSkills("I know ReactJS, node js, postgres and ML");
  assert.ok(skills.includes("React"));
  assert.ok(skills.includes("Node.js"));
  assert.ok(skills.includes("PostgreSQL"));
  assert.ok(skills.includes("Machine Learning"));
});

test("parses resume contact, experience and education", () => {
  const parsed = parseResume(RESUME);
  assert.equal(parsed.name, "Muneeb Asif");
  assert.equal(parsed.email, "muneeb@example.com");
  assert.equal(parsed.experienceYears, 2);
  assert.equal(parsed.education, "Bachelor's");
  assert.ok(parsed.links.some((l) => l.includes("github.com")));
});

test("experience from date ranges", () => {
  const parsed = parseResume("Dev (2022 - 2025)\nSkills: Python");
  assert.equal(parsed.experienceYears, 3);
});

test("match score with related-skill partial credit", () => {
  const match = matchResume(parseResume(RESUME), JD);
  assert.ok(match.matchedSkills.includes("React"));
  assert.ok(match.relatedSkills.some((r) => r.skill === "Next.js" && r.via === "React"));
  assert.ok(match.missingSkills.includes("Tailwind"));
  assert.ok(match.overall > 40 && match.overall < 90);
});

test("perfect match scores high", () => {
  const resume = parseResume("A B\na@b.com\nSkills: React TypeScript Next.js Tailwind REST API Git\nExperience: React TypeScript Next.js Tailwind REST API Git projects, React TypeScript Next.js Tailwind REST API Git\n5 years of experience\nBS Computer Science");
  const match = matchResume(resume, JD);
  assert.equal(match.skillScore, 100);
  assert.ok(match.overall >= 95);
  assert.equal(match.verdict, "Strong match");
});

test("weak match scores low", () => {
  const resume = parseResume("Cook\ncooking, baking\n1 years of experience");
  const match = matchResume(resume, JD);
  assert.ok(match.overall < 40);
});

test("ranking sorts best candidate first", () => {
  const ranked = rankCandidates([
    { name: "Weak", resumeText: "Weak\nHTML\n1 years of experience" },
    { name: "Strong", resumeText: "Strong\nReact TypeScript Next.js Tailwind REST API Git\n4 years of experience\nBS Computer Science" },
  ], JD);
  assert.equal(ranked[0].name, "Strong");
});

test("suggestions mention missing skills", () => {
  const match = matchResume(parseResume(RESUME), JD);
  assert.ok(match.suggestions.some((s) => s.includes("Tailwind")));
});

const { semanticSimilarity, resumeQuality, analyzeFull } = require("../src/matcher.js");

test("javascript does not falsely count as java", () => {
  const skills = extractSkills("JavaScript and React");
  assert.ok(skills.includes("JavaScript"));
  assert.ok(!skills.includes("Java"));
});

test("semantic similarity higher for related texts", () => {
  const jd = "Frontend developer React JavaScript dashboards REST API";
  const related = semanticSimilarity("React JavaScript developer built dashboards with REST API", jd);
  const unrelated = semanticSimilarity("Chef cooking baking restaurant kitchen food", jd);
  assert.ok(related > unrelated);
});

test("resume quality rewards complete resumes", () => {
  const good = resumeQuality(RESUME + "\nProjects: built app, improved speed 40%, developed APIs, designed UI, " + "word ".repeat(160));
  const bad = resumeQuality("John\nhello");
  assert.ok(good.score > bad.score);
  assert.ok(good.checks.length === 10);
});

test("analyzeFull combines match, similarity and quality", () => {
  const result = analyzeFull(RESUME, JD);
  assert.ok(result.combined >= 0 && result.combined <= 100);
  assert.ok(result.quality.score > 0);
  assert.ok(result.similarity >= 0);
});

const { computeSkillDepth, SKILL_ALIASES } = require("../src/matcher.js");

test("dictionary covers 150+ skills", () => {
  assert.ok(Object.keys(SKILL_ALIASES).length >= 150);
  assert.ok(extractSkills("Vue, Terraform, Cypress, Salesforce").length >= 4);
});

test("skill depth rewards repeated experience evidence", () => {
  const depth = computeSkillDepth("Skills: React, Docker\nExperience: Built React apps and React dashboards");
  assert.equal(depth.React.level, "Strong");
  assert.equal(depth.Docker.level, "Basic");
});

test("match explanation gives per-skill reasons and points", () => {
  const match = matchResume(parseResume(RESUME), JD);
  assert.equal(match.explanation.length, match.requiredSkills.length);
  const react = match.explanation.find((e) => e.skill === "React");
  assert.equal(react.status, "matched");
  assert.ok(react.points > 0 && react.reason.length > 0);
  const tailwind = match.explanation.find((e) => e.skill === "Tailwind");
  assert.equal(tailwind.points, 0);
});
