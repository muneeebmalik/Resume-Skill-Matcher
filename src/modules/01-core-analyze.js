"use strict";
(function () {
  const $ = (id) => document.getElementById(id);
  const { parseResume, rankCandidates, analyzeFull, SKILL_ALIASES } = window.SkillMatcher;

  const SAMPLE_RESUME = `Muneeb Asif
muneeb@example.com | +92 300 1234567
github.com/muneeebmalik | linkedin.com/in/muneebasif

Summary
BS Computer Science graduate with 2 years of experience building web applications.

Skills
JavaScript, React, Node.js, Express, MongoDB, REST API, Git, HTML, CSS, Python, FastAPI

Experience
Frontend Developer, TechStudio (2024 - Present)
Built dashboards with React and REST APIs, improved page speed by 40%.

Projects
FasalMunafa - crop profit and risk planner with Urdu voice entry, FastAPI backend, tests and CI.

Education
BS Computer Science, IISAT Gujranwala (2022 - 2026)`;

  const SAMPLE_JD = `We are hiring a Frontend Developer with 2+ years of experience.
Required: React, TypeScript, Next.js, Tailwind, REST API, Git, Testing.
Bachelor's degree in Computer Science preferred. Experience with CI/CD and Docker is a plus.`;

  const SAMPLE_CANDIDATES = [
    { name: "Ayesha Khan", resumeText: `Ayesha Khan\nayesha@example.com\nSkills: React, TypeScript, Next.js, Tailwind, REST API, Git, Jest testing, CI/CD\nExperience: 3 years of experience as Frontend Developer\nEducation: BS Computer Science` },
    { name: "Ali Raza", resumeText: `Ali Raza\nali@example.com\nSkills: JavaScript, React, HTML, CSS, Git\nExperience: 1 years of experience\nEducation: BS Software Engineering` },
    { name: "Fatima Noor", resumeText: `Fatima Noor\nfatima@example.com\nSkills: Python, Django, PostgreSQL, Docker, REST API\nExperience: 4 years of experience backend\nEducation: MS Computer Science` },
    { name: "Hassan Tariq", resumeText: `Hassan Tariq\nhassan@example.com\nSkills: React, JavaScript, TypeScript, Tailwind, Git, Docker\nExperience: 2 years of experience\nEducation: BS Computer Science` },
  ];


  /* ---- Storage/text-safety helpers live in src/store.js (Pass 4 split) ---- */
  const { MAX_TEXT, uid, esc, initialsOf, loadList, validCandidate, validJob, validHistory } =
    window.SkillStore;
  let storageWarned = false;
  function saveList(kind, items) {
    const ok = window.SkillStore.saveList(kind, items);
    if (!ok && !storageWarned) {
      storageWarned = true;
      toast("Browser storage is full or unavailable — changes will not be saved.");
    }
    return ok;
  }
  let candidates = loadList("candidates", validCandidate, 100);
  let latest = null;
  let toastTimer = null;

  function toast(message) {
    const el = $("toast");
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }

  function chips(el, items, cls, emptyText) {
    el.innerHTML = items.length
      ? items.map((item) => `<span class="chip ${cls}">${esc(item)}</span>`).join("")
      : `<span class="empty">${esc(emptyText)}</span>`;
  }

  function analyze(record = false, quiet = false) {
    const resumeText = $("resumeText").value.trim();
    const jdText = $("jdText").value.trim();
    if (!resumeText) { if (!quiet) toast("Paste or upload a resume first"); return null; }
    if (!jdText) { if (!quiet) toast("Paste a job description first"); return null; }
    if (resumeText.length > MAX_TEXT || jdText.length > 50_000) {
      if (!quiet) toast("Text is too long — resume max 200k characters, job description max 50k");
      return null;
    }
    const full = analyzeFull(resumeText, jdText);
    const { parsed, match } = full;
    latest = { parsed, match, resumeText, full };

    $("scoreText").textContent = `${match.overall}%`;
    $("scoreDonut").style.background =
      `conic-gradient(${match.overall < 40 ? "#b3261e" : "#1f4d3a"} ${match.overall * 3.6}deg, rgba(198,90,46,.18) 0deg)`;
    $("verdict").textContent = `${match.verdict} for ${$("jobTitle").value || "this role"}`;
    $("candidateName").textContent = parsed.name || "Unnamed candidate";
    $("candidateMeta").textContent = [
      parsed.email, parsed.phone, parsed.education,
      `${parsed.experienceYears} yrs experience`, `${parsed.skills.length} skills found`,
    ].filter(Boolean).join(" · ");

    const setBar = (bar, label, value) => { $(bar).style.width = `${value}%`; $(label).textContent = `${value}%`; };
    setBar("skillBar", "skillScore", match.skillScore);
    setBar("expBar", "expScore", match.experienceScore);
    setBar("eduBar", "eduScore", match.educationScore);
    setBar("simBar", "simScore", full.similarity);
    setBar("qualityBar", "qualityScore", full.quality.score);
    $("qualityGrade").textContent = `— ${full.quality.grade} (${full.quality.score}/100)`;
    $("qualityList").innerHTML = full.quality.checks
      .map((c) => `<li class="${c.ok ? "ok" : ""}">${c.ok ? "✅" : "⬜"} ${esc(c.label)}</li>`).join("");

    chips($("matchedChips"), match.matchedSkills.map((skill) => {
      const d = parsed.skillDepth?.[skill];
      return d ? `${skill} · ${d.level}` : skill;
    }), "ok", "No exact skill matches");
    const icons = { matched: "✅", related: "🔗", missing: "❌" };
    $("explainList").innerHTML = match.explanation.map((e) =>
      `<li>${icons[e.status] || ""} <b>${esc(e.skill)}</b> ${esc(e.reason)}<span class="pts">+${esc(e.points)}</span></li>`).join("");
    chips($("relatedChips"), match.relatedSkills.map((r) => `${r.skill} ← ${r.via}`), "rel", "No related skills");
    chips($("missingChips"), match.missingSkills, "miss", "Nothing missing 🎉");
    $("suggestions").innerHTML = match.suggestions.map((s) => `<li>${esc(s)}</li>`).join("");
    $("statusLine").textContent =
      `Parsed ${parsed.wordCount} words · ${parsed.skills.length} skills · required ${match.requiredSkills.length} skills · TF-IDF similarity ${full.similarity}% · combined score ${full.combined}%.`;
    drawSkillChart(match);
    // Mockup-style candidate chip + result strip on Analyze page
    const initials = initialsOf(parsed.name);
    $("candidateChip").hidden = false;
    $("chipAvatar").textContent = initials;
    $("chipName").textContent = parsed.name || "Unnamed candidate";
    $("chipMeta").textContent = `${parsed.experienceYears} yrs exp · ${parsed.education || "Education n/a"} · ${parsed.skills.length} skills`;
    $("resultStrip").hidden = false;
    $("stripScore").textContent = `${match.overall}%`;
    $("stripDonut").style.background =
      `conic-gradient(${match.overall < 40 ? "#b3261e" : "#1f4d3a"} ${match.overall * 3.6}deg, rgba(198,90,46,.18) 0deg)`;
    $("stripVerdict").textContent = `${match.verdict} — ${$("jobTitle").value || "this role"}`;
    chips($("stripMatched"), match.matchedSkills.map((x) => `✓ ${x}`), "ok", "No matched skills");
    chips($("stripMissing"), match.missingSkills.map((x) => `✕ ${x}`), "miss", "Nothing missing");
    const covered = match.matchedSkills.length + match.relatedSkills.length;
    const totalReq = Math.max(1, match.requiredSkills.length);
    $("coverageText").textContent = `${covered}/${totalReq}`;
    $("coverageDonut").style.background =
      `conic-gradient(#c65a2e ${covered / totalReq * 360}deg, rgba(31,77,58,.15) 0deg)`;
    renderTopCandidates();
    $("printBtn").disabled = false;
    $("copyReportBtn").disabled = false;
    if (record) saveHistory(parsed, match);
    return latest;
  }

  function drawBars(canvas, items) {
    if (!canvas) return;
    const dpr = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
    const width = canvas.clientWidth || 720;
    const baseHeight = Number(canvas.getAttribute("height")) || 200;
    const height = items.length ? Math.max(baseHeight, items.length * 34 + 24) : baseHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.height = `${height}px`;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);
    const dark = document.documentElement.dataset.theme === "dark";
    if (!items.length) {
      ctx.fillStyle = dark ? "#c9b8a3" : "#7a6a5c"; ctx.font = "600 14px Inter, sans-serif";
      ctx.fillText("No data yet", 18, 34);
      return;
    }
    const labelW = Math.min(170, width * 0.3);
    const barH = 20;
    const rect = (x, y, w, h) => {
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, w, h, 3); else ctx.rect(x, y, w, h);
      ctx.fill();
    };
    items.forEach((item, i) => {
      const y = 14 + i * (barH + 14);
      ctx.fillStyle = dark ? "#e8dcc8" : "#4a3a2a";
      ctx.font = "600 12.5px Inter, sans-serif";
      ctx.fillText(String(item.label).slice(0, 24), 12, y + barH / 2 + 4);
      const maxW = Math.max(40, width - labelW - 70);
      ctx.fillStyle = dark ? "rgba(255,255,255,.12)" : "rgba(31,77,58,.12)";
      rect(labelW, y, maxW, barH);
      const w = Math.max(4, maxW * Math.min(1, item.max ? item.value / item.max : 0));
      const grad = ctx.createLinearGradient(labelW, 0, labelW + maxW, 0);
      grad.addColorStop(0, "#1f4d3a"); grad.addColorStop(0.65, "#c65a2e"); grad.addColorStop(1, "#e0a83c");
      ctx.fillStyle = item.color || grad;
      rect(labelW, y, w, barH);
      ctx.fillStyle = dark ? "#f3e9da" : "#2b2118";
      ctx.font = "800 12.5px Inter, sans-serif";
      ctx.fillText(item.text, labelW + maxW + 10, y + barH / 2 + 4);
    });
  }

  function drawSkillChart(match) {
    const top = [...match.explanation].sort((x, y) => y.points - x.points).slice(0, 15);
    drawBars($("skillChart"), top.map((e) => ({
      label: e.skill, value: e.points, max: 1, text: `+${e.points}`,
      color: e.status === "missing" ? "#b3261e" : e.status === "related" ? "#e0a83c" : "#1f4d3a",
    })));
  }

  function avatarFor(name) {
    const colors = ["#c65a2e", "#1f4d3a", "#2563eb", "#db2777", "#92600a", "#0e7490"];
    let hash = 0;
    for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) % colors.length;
    return `<span class="avatar mini" style="background:${colors[hash]}">${esc(initialsOf(name))}</span>`;
  }
  function renderTopCandidates() {
    const jdText = $("jdText").value.trim();
    const ranked = rankCandidates(candidates, jdText).slice(0, 4);
    $("topCandidates").innerHTML = ranked.map((c) => `
      <div class="top-row">${avatarFor(c.name)}<span>${esc(c.name)}</span><b>${c.match.overall}%</b></div>`).join("")
      || '<p class="empty">No candidates yet</p>';
  }

