const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const app = fs.readFileSync(path.join(root, "src/app.js"), "utf8");
const store = fs.readFileSync(path.join(root, "src/store.js"), "utf8");

test("every button in index.html has a wired handler in app.js", () => {
  const buttons = [...html.matchAll(/<button id="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(buttons.length >= 12);
  for (const id of buttons) assert.ok(app.includes(`$("${id}")`), `#${id} has no handler`);
});

test("template pills and Ctrl+K search are wired", () => {
  assert.ok(app.includes('querySelectorAll("[data-template]")'));
  assert.ok(app.includes("applyTemplate(btn.dataset.template)"));
  assert.ok(app.includes('e.key.toLowerCase() === "k"'));
  assert.ok(app.includes("renderSearch"));
});

test("untrusted text is escaped before innerHTML rendering", () => {
  assert.ok(store.includes("const esc ="));
  for (const sink of ["esc(c.name)", "esc(j.title)", "esc(h.name)", "esc(item)", "esc(s)"]) {
    assert.ok(app.includes(sink), `missing ${sink}`);
  }
  assert.ok(!app.includes('data-remove="${c.name}"'));
  assert.ok(!app.includes('<option value="${c.name}">'));
});

test("localStorage is versioned with migration and validation", () => {
  assert.ok(store.includes('"skillmatch:v2:candidates"'));
  assert.ok(store.includes("validCandidate") && store.includes("validJob") && store.includes("validHistory"));
  assert.ok(html.includes("src/store.js"), "store.js must load before app.js");
  assert.ok(!/localStorage\.setItem\("skillmatch-(candidates|jobs|history)"/.test(app + store));
});

test("header metrics are computed, not hard-coded", () => {
  assert.ok(app.includes("Object.keys(SKILL_ALIASES).length"));
  assert.ok(!html.includes("<b>170+</b>"));
  assert.ok(app.includes("getHours()"));
});
