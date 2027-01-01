"use strict";
const { run, assert } = require("./smoke-common");
run(async (page, base) => {
  await page.goto(base + "/#analyze", { waitUntil: "networkidle2" });
  await page.click("#sampleBtn");
  await page.click("#analyzeBtn");
  await page.waitForFunction(() => document.getElementById("stripScore").textContent.includes("%"));
  const score = await page.$eval("#stripScore", (el) => el.textContent.trim());
  assert(/\d+%/.test(score), "match score shown, got " + score);
  await page.$eval("#viewReportBtn", (el) => el.click());
  await page.waitForFunction(() => location.hash === "#result");
  console.log("SkillMatch smoke: sample analysis score", score);
}).catch((e) => { console.error(e); process.exit(1); });
