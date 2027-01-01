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


  /* ---- Versioned, validated local storage (v2) with v1 migration ----
     Resume text is untrusted: every stored record is shape-checked and
     length-capped on load, and every value rendered into HTML is escaped. */
  const STORE = {
    candidates: "skillmatch:v2:candidates",
    jobs: "skillmatch:v2:jobs",
    history: "skillmatch:v2:history",
  };
  const LEGACY = {
    candidates: "skillmatch-candidates",
    jobs: "skillmatch-jobs",
    history: "skillmatch-history",
  };
  const MAX_TEXT = 200_000;
  const uid = () => (window.crypto?.randomUUID
    ? window.crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
  const esc = (value) => String(value ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const cleanText = (value, max) => (typeof value === "string" ? value.slice(0, max) : "");
  const initialsOf = (name) => {
    const words = String(name || "").split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w[0] || ""));
    return (words.slice(0, 2).map((w) => w[0]).join("") || "?").toUpperCase();
  };

  function loadList(kind, validate, cap) {
    const read = (key) => {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        const items = Array.isArray(parsed) ? parsed
          : (parsed && Array.isArray(parsed.items) ? parsed.items : null);
        return items ? items.map(validate).filter(Boolean).slice(0, cap) : [];
      } catch { return []; }
    };
    let items = read(STORE[kind]);
    if (items === null) {           // first run on v2: migrate legacy keys
      items = read(LEGACY[kind]) || [];
      if (saveList(kind, items, true)) {
        try { localStorage.removeItem(LEGACY[kind]); } catch { /* private mode */ }
      }
    }
    return items;
  }
  let storageWarned = false;
  function saveList(kind, items, silent = false) {
    try {
      localStorage.setItem(STORE[kind], JSON.stringify({ version: 2, items }));
      return true;
    } catch {
      if (!silent && !storageWarned) {
        storageWarned = true;
        toast("Browser storage is full or unavailable — changes will not be saved.");
      }
      return false;
    }
  }
  const validCandidate = (c) => (c && typeof c === "object" && cleanText(c.resumeText, MAX_TEXT)
    ? { id: cleanText(c.id, 80) || uid(),
        name: cleanText(c.name, 120).trim() || "Unnamed candidate",
        resumeText: cleanText(c.resumeText, MAX_TEXT) }
    : null);
  const validJob = (j) => (j && typeof j === "object" && cleanText(j.title, 120).trim() && cleanText(j.jd, 50_000)
    ? { id: cleanText(j.id, 80) || uid(), title: cleanText(j.title, 120).trim(), jd: cleanText(j.jd, 50_000) }
    : null);
  const validHistory = (h) => (h && typeof h === "object" && cleanText(h.resumeText, MAX_TEXT)
    ? { id: cleanText(h.id, 80) || uid(),
        name: cleanText(h.name, 120).trim() || "Unnamed candidate",
        title: cleanText(h.title, 120).trim() || "Role",
        score: Math.max(0, Math.min(100, Math.round(Number(h.score) || 0))),
        when: cleanText(h.when, 60),
        resumeText: cleanText(h.resumeText, MAX_TEXT),
        jdText: cleanText(h.jdText, 50_000) }
    : null);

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
    const jdText = $("jdText").value.trim() || SAMPLE_JD;
    const ranked = rankCandidates(candidates, jdText).slice(0, 4);
    $("topCandidates").innerHTML = ranked.map((c) => `
      <div class="top-row">${avatarFor(c.name)}<span>${esc(c.name)}</span><b>${c.match.overall}%</b></div>`).join("")
      || '<p class="empty">No candidates yet</p>';
  }

  /* ---- Saved jobs + history ---- */
  let savedJobs = loadList("jobs", validJob, 50);
  let history = loadList("history", validHistory, 20);

  function renderSavedJobs(selectedId = "") {
    $("savedJobs").innerHTML = savedJobs.length
      ? `<option value="">Select a saved job…</option>` +
        savedJobs.map((j) => `<option value="${esc(j.id)}">${esc(j.title)}</option>`).join("")
      : `<option value="">No saved jobs yet</option>`;
    if (selectedId) $("savedJobs").value = selectedId;
    $("deleteJobBtn").disabled = !$("savedJobs").value;
  }
  function renderHistory() {
    $("historyList").innerHTML = history.length
      ? history.map((h) => `<li><button type="button" class="history-item" data-history="${esc(h.id)}"><span><strong>${esc(h.name)}</strong><br><small>${esc(h.title)} · ${esc(h.when)}</small></span><span class="score-pill ${h.score >= 80 ? "strong" : h.score < 40 ? "weak" : ""}">${h.score}%</span></button></li>`).join("")
      : `<li class="empty">No analyses yet.</li>`;
    $("clearHistoryBtn").disabled = !history.length;
    document.querySelectorAll("[data-history]").forEach((el) =>
      el.addEventListener("click", () => {
        const h = history.find((x) => x.id === el.dataset.history);
        if (!h) return;
        $("resumeText").value = h.resumeText;
        $("jdText").value = h.jdText;
        $("jobTitle").value = h.title;
        clearTemplateSelection();
        analyze(); renderRanking(); showPage("result");
        toast("Analysis restored");
      }));
  }
  function saveHistory(parsed, match) {
    history.unshift({
      id: uid(),
      name: parsed.name || "Unnamed candidate",
      title: $("jobTitle").value || "Role",
      score: match.overall,
      when: new Date().toLocaleString(),
      resumeText: $("resumeText").value,
      jdText: $("jdText").value,
    });
    history = history.slice(0, 20);
    saveList("history", history);
    renderHistory();
  }

  function saveCandidates() {
    saveList("candidates", candidates);
  }

  function renderRanking() {
    const jdText = $("jdText").value.trim() || SAMPLE_JD;
    const ranked = rankCandidates(candidates, jdText);
    $("statCandidates").textContent = ranked.length;
    $("homeCandidates").textContent = ranked.length;
    $("homeAvg").textContent = ranked.length
      ? `${Math.round(ranked.reduce((sum, c) => sum + c.match.overall, 0) / ranked.length)}%` : "—";
    $("homeStrong").textContent = ranked.filter((c) => c.match.overall >= 80).length;
    $("statAvg").textContent = ranked.length
      ? `${Math.round(ranked.reduce((s, c) => s + c.match.overall, 0) / ranked.length)}%` : "—";
    $("statTop").textContent = ranked.length ? `${ranked[0].match.overall}%` : "—";
    $("statStrong").textContent = ranked.filter((c) => c.match.overall >= 80).length;
    drawBars($("rankChart"), ranked.slice(0, 8).map((c) => ({
      label: c.name, value: c.match.overall, max: 100, text: `${c.match.overall}%`,
    })));
    const query = ($("rankSearch")?.value || "").toLowerCase();
    const minScore = Number($("rankFilter")?.value || 0);
    const sortMode = $("rankSort")?.value || "desc";
    let visible = ranked.filter((c) =>
      c.name.toLowerCase().includes(query) && c.match.overall >= minScore);
    if (sortMode === "asc") visible = [...visible].reverse();
    if (sortMode === "name") visible = [...visible].sort((a, b) => a.name.localeCompare(b.name));
    $("exportCsvBtn").disabled = !ranked.length;
    $("clearCandidatesBtn").disabled = !ranked.length;
    $("rankBody").innerHTML = visible.length
      ? visible.map((c) => { const i = ranked.indexOf(c); return `<tr>
          <td>${i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : i + 1}</td>
          <td><strong>${esc(c.name)}</strong></td>
          <td><span class="score-pill ${c.match.overall >= 80 ? "strong" : c.match.overall < 40 ? "weak" : ""}">${c.match.overall}%</span></td>
          <td>${esc(c.match.verdict)}</td>
          <td>${esc(c.match.matchedSkills.slice(0, 4).join(", ") || "—")}</td>
          <td>${esc(c.match.missingSkills.slice(0, 3).join(", ") || "—")}</td>
          <td><button type="button" data-remove="${esc(c.id)}" aria-label="Remove ${esc(c.name)} from ranking">Remove</button></td>
        </tr>`; }).join("")
      : `<tr><td colspan="7" class="empty">${ranked.length ? "No candidates match the search/filter." : "No candidates yet."}</td></tr>`;

    renderCompare();
    document.querySelectorAll("[data-remove]").forEach((btn) =>
      btn.addEventListener("click", () => {
        candidates = candidates.filter((c) => c.id !== btn.dataset.remove);
        saveCandidates(); renderRanking(); toast("Candidate removed");
      }));
  }


  function renderCompare() {
    const jdText = $("jdText").value.trim() || SAMPLE_JD;
    const ranked = rankCandidates(candidates, jdText);
    const fill = (select, preferred) => {
      const current = select.value;
      select.innerHTML = ranked.map((c) => `<option value="${esc(c.id)}">${esc(c.name)} (${c.match.overall}%)</option>`).join("");
      select.value = ranked.some((c) => c.id === current) ? current
        : (ranked[preferred]?.id || ranked[0]?.id || "");
    };
    fill($("compareA"), 0);
    fill($("compareB"), 1);
    const a = ranked.find((c) => c.id === $("compareA").value);
    const b = ranked.find((c) => c.id === $("compareB").value);
    if (!a || !b || a.id === b.id) {
      $("compareNameA").textContent = "Candidate A";
      $("compareNameB").textContent = "Candidate B";
      $("compareBody").innerHTML = `<tr><td colspan="3" class="empty">Add at least two different candidates to compare.</td></tr>`;
      $("compareVerdict").textContent = "";
      return;
    }
    $("compareNameA").textContent = `${a.name} — ${a.match.overall}%`;
    $("compareNameB").textContent = `${b.name} — ${b.match.overall}%`;
    const cell = (candidate, skill) => {
      const e = candidate.match.explanation.find((x) => x.skill === skill);
      if (!e) return "—";
      return e.status === "matched" ? `✅ +${e.points}`
        : e.status === "related" ? `🔗 +${e.points}` : "❌ 0";
    };
    $("compareBody").innerHTML = a.match.requiredSkills.map((skill) => {
      const ea = a.match.explanation.find((x) => x.skill === skill);
      const eb = b.match.explanation.find((x) => x.skill === skill);
      return `<tr><td><strong>${esc(skill)}</strong></td>
        <td class="${(ea?.points || 0) > (eb?.points || 0) ? "win" : ""}">${cell(a, skill)}</td>
        <td class="${(eb?.points || 0) > (ea?.points || 0) ? "win" : ""}">${cell(b, skill)}</td></tr>`;
    }).join("");
    const winner = a.match.overall === b.match.overall ? null
      : (a.match.overall > b.match.overall ? a : b);
    $("compareVerdict").textContent = winner
      ? `🏆 ${winner.name} is the stronger match for this role (${winner.match.overall}% vs ${winner === a ? b.match.overall : a.match.overall}%).`
      : "🤝 Both candidates score equally for this role.";
  }
  $("compareA").addEventListener("change", renderCompare);
  $("compareB").addEventListener("change", renderCompare);

  const MAX_FILE_BYTES = 8 * 1024 * 1024;
  async function readFile(file) {
    const name = file.name.toLowerCase();
    if (!/\.(pdf|docx|txt|md)$/.test(name)) throw new Error("Only PDF, DOCX, TXT or MD files are supported");
    if (file.size > MAX_FILE_BYTES) throw new Error(`"${file.name}" is larger than 8 MB`);
    if (name.endsWith(".pdf")) {
      if (!window.pdfjsLib) throw new Error("PDF reader still loading, try again in a second");
      pdfjsLib.GlobalWorkerOptions.workerSrc =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
      const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
      if (pdf.numPages > 30) throw new Error("PDF has more than 30 pages — please upload a shorter resume");
      let text = "";
      for (let page = 1; page <= pdf.numPages; page += 1) {
        const content = await (await pdf.getPage(page)).getTextContent();
        text += content.items.map((item) => item.str).join(" ") + "\n";
      }
      return text.slice(0, MAX_TEXT);
    }
    if (name.endsWith(".docx")) {
      if (!window.mammoth) throw new Error("DOCX reader still loading, try again in a second");
      const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
      return result.value.slice(0, MAX_TEXT);
    }
    return (await file.text()).slice(0, MAX_TEXT);
  }

  async function handleFile(file) {
    if (!file) return;
    $("statusLine").textContent = `Reading ${file.name}…`;
    try {
      $("resumeText").value = await readFile(file);
      toast("Resume loaded");
      analyze();
    } catch (error) {
      toast(error.message || "Could not read that file");
      $("statusLine").textContent = "File reading failed. Paste the resume text instead.";
    }
  }

  $("resumeFile").addEventListener("change", (e) => { handleFile(e.target.files[0]); e.target.value = ""; });
  const dropZone = $("dropZone");
  ["dragover", "dragenter"].forEach((ev) => dropZone.addEventListener(ev, (e) => { e.preventDefault(); dropZone.classList.add("drag"); }));
  ["dragleave", "drop"].forEach((ev) => dropZone.addEventListener(ev, (e) => { e.preventDefault(); dropZone.classList.remove("drag"); }));
  dropZone.addEventListener("drop", (e) => handleFile(e.dataTransfer.files[0]));

  $("analyzeBtn").addEventListener("click", () => {
    if (analyze(true)) { toast("Match analyzed"); showPage("result"); }
  });
  $("sampleBtn").addEventListener("click", () => {
  
    $("resumeText").value = SAMPLE_RESUME;
    $("jdText").value = SAMPLE_JD;
    $("jobTitle").value = "Frontend Developer";
    clearTemplateSelection();
    analyze(); renderRanking(); toast("Sample loaded");
  });
  $("addCandidateBtn").addEventListener("click", () => {
    const result = analyze();
    if (!result) return;
    const name = result.parsed.name || `Candidate ${candidates.length + 1}`;
    candidates = candidates.filter((c) => c.name !== name);
    candidates.push({ id: uid(), name, resumeText: result.resumeText });
    saveCandidates(); renderRanking();
    toast(`${name} added to ranking`);
    showPage("ranking");
  });
  $("sampleCandidatesBtn").addEventListener("click", () => {
    if (!$("jdText").value.trim()) $("jdText").value = SAMPLE_JD;
    candidates = SAMPLE_CANDIDATES.map((c) => ({ ...c, id: uid() }));
    saveCandidates(); renderRanking(); toast("Sample candidates loaded");
  });
  $("clearCandidatesBtn").addEventListener("click", () => {
    candidates = []; saveCandidates(); renderRanking(); toast("Ranking cleared");
  });
  let rankTimer = null;
  const scheduleRanking = () => { clearTimeout(rankTimer); rankTimer = setTimeout(renderRanking, 180); };
  $("jdText").addEventListener("input", () => { clearTemplateSelection(); scheduleRanking(); });
  ["rankSearch", "rankFilter", "rankSort"].forEach((id) =>
    $(id).addEventListener("input", scheduleRanking));
  $("saveJobBtn").addEventListener("click", () => {
    const title = $("jobTitle").value.trim();
    const jd = $("jdText").value.trim();
    if (!title || !jd) { toast("Add a job title and description first"); return; }
    savedJobs = savedJobs.filter((j) => j.title !== title);
    const job = { id: uid(), title, jd };
    savedJobs.unshift(job);
    savedJobs = savedJobs.slice(0, 50);
    saveList("jobs", savedJobs);
    renderSavedJobs(job.id);
    toast(`Job saved: ${title}`);
  });
  $("savedJobs").addEventListener("change", (e) => {
    const job = savedJobs.find((j) => j.id === e.target.value);
    $("deleteJobBtn").disabled = !job;
    if (!job) return;
    $("jobTitle").value = job.title;
    $("jdText").value = job.jd;
    clearTemplateSelection();
    analyze(false, true); renderRanking();
    toast(`Loaded job: ${job.title}`);
  });
  $("deleteJobBtn").addEventListener("click", () => {
    const job = savedJobs.find((j) => j.id === $("savedJobs").value);
    if (!job) { toast("Select a saved job first"); return; }
    savedJobs = savedJobs.filter((j) => j.id !== job.id);
    saveList("jobs", savedJobs);
    renderSavedJobs();
    toast(`Deleted saved job: ${job.title}`);
  });
  $("clearHistoryBtn").addEventListener("click", () => {
    history = [];
    saveList("history", history);
    renderHistory();
    toast("History cleared");
  });

  const JOB_TEMPLATES = {
    frontend: ["Frontend Developer", "Frontend Developer with 2+ years of experience. Required: React, TypeScript, Next.js, Tailwind, REST API, Git, Testing. Bachelor's degree in Computer Science. CI/CD and Docker are a plus."],
    backend: ["Backend Developer", "Backend Developer with 3+ years of experience. Required: Node.js, Express, PostgreSQL, MongoDB, REST API, Docker, Redis, Git, Testing. Bachelor's degree required. AWS and CI/CD are a plus."],
    fullstack: ["Full-Stack Developer", "Full-Stack Developer with 3+ years of experience. Required: JavaScript, React, Node.js, Express, MongoDB, REST API, Git, Docker. Bachelor's degree in Computer Science. TypeScript and AWS are a plus."],
    data: ["Data Analyst", "Data Analyst with 2+ years of experience. Required: Python, SQL, Pandas, Excel, Power BI, Data Analysis. Bachelor's degree required. Tableau and Machine Learning are a plus."],
    ml: ["ML Engineer", "ML Engineer with 3+ years of experience. Required: Python, Machine Learning, Deep Learning, PyTorch, TensorFlow, scikit-learn, Pandas, NumPy, Docker, Git. Master's degree preferred. NLP and Computer Vision are a plus."],
    mobile: ["Mobile Developer", "Mobile Developer with 2+ years of experience. Required: Flutter, Dart, Firebase, REST API, Git, Android, iOS. Bachelor's degree required. React Native is a plus."],
  };
  function clearTemplateSelection() {
    $("jobTemplate").value = "";
    document.querySelectorAll("[data-template]").forEach((b) => b.classList.remove("active"));
  }
  function applyTemplate(key) {
    const template = JOB_TEMPLATES[key];
    if (!template) return;
    $("jobTitle").value = template[0];
    $("jdText").value = template[1];
    $("jobTemplate").value = key;
    document.querySelectorAll("[data-template]").forEach((b) =>
      b.classList.toggle("active", b.dataset.template === key));
    analyze(false, true); renderRanking();
    toast(`${template[0]} template loaded`);
  }
  $("jobTemplate").addEventListener("change", (e) => applyTemplate(e.target.value));
  document.querySelectorAll("[data-template]").forEach((btn) =>
    btn.addEventListener("click", () => applyTemplate(btn.dataset.template)));

  $("bulkFiles").addEventListener("change", async (e) => {
    const files = [...e.target.files].slice(0, 30);
    e.target.value = "";
    if (!files.length) return;
    toast(`Reading ${files.length} resumes…`);
    let added = 0;
    let skipped = 0;
    for (const file of files) {
      try {
        const text = await readFile(file);
        if (!text.trim()) { skipped += 1; continue; }
        const name = (parseResume(text).name || file.name.replace(/\.[^.]+$/, "")).slice(0, 120);
        candidates.push({ id: uid(), name, resumeText: text });
        added += 1;
      } catch { skipped += 1; }
    }
    candidates = candidates.slice(-100);
    saveCandidates(); renderRanking();
    toast(`${added} candidates added and ranked${skipped ? `, ${skipped} skipped` : ""}`);
  });

  $("exportCsvBtn").addEventListener("click", () => {
    const ranked = rankCandidates(candidates, $("jdText").value.trim() || SAMPLE_JD);
    if (!ranked.length) { toast("No candidates to export"); return; }
    const rows = [["Rank", "Candidate", "Score", "Verdict", "Matched Skills", "Missing Skills"],
      ...ranked.map((c, i) => [i + 1, c.name, c.match.overall, c.match.verdict,
        c.match.matchedSkills.join("; "), c.match.missingSkills.join("; ")])];
    const cell = (v) => {
      let text = String(v);
      if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`; // neutralise spreadsheet formulas
      return `"${text.replace(/"/g, '""')}"`;
    };
    const csv = rows.map((r) => r.map(cell).join(",")).join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
    link.download = "skillmatch-ranking.csv";
    link.click();
    URL.revokeObjectURL(link.href);
    toast("Ranking exported as CSV");
  });

  $("printBtn").addEventListener("click", () => window.print());
  $("copyReportBtn").addEventListener("click", async () => {
    if (!latest) { toast("Analyze a resume first"); return; }
    const { parsed, match, full } = latest;
    const report = [
      `SkillMatch AI Report — ${parsed.name || "Candidate"}`,
      `Role: ${$("jobTitle").value} | Match: ${match.overall}% (${match.verdict})`,
      `Skills ${match.skillScore}% · Experience ${match.experienceScore}% · Education ${match.educationScore}%`,
      `TF-IDF similarity: ${full.similarity}% · Resume quality: ${full.quality.score}/100 (${full.quality.grade})`,
      `Matched: ${match.matchedSkills.join(", ") || "none"}`,
      `Missing: ${match.missingSkills.join(", ") || "none"}`,
      `Suggestions: ${match.suggestions.join(" ")}`,
    ].join("\n");
    try { await navigator.clipboard.writeText(report); toast("Report copied"); }
    catch { toast("Copy failed in this browser"); }
  });



  const PAGES = ["analyze", "result", "ranking", "compare"];
  function showPage(page, pushHash = true) {
    if (!PAGES.includes(page)) page = "analyze";
    document.querySelectorAll(".page").forEach((el) =>
      el.classList.toggle("active", el.dataset.page === page));
    document.querySelectorAll("[data-nav]").forEach((el) => {
      el.classList.toggle("active", el.dataset.nav === page);
      if (el.dataset.nav === page) el.setAttribute("aria-current", "page");
      else el.removeAttribute("aria-current");
    });
    if (pushHash && location.hash !== `#${page}`) history.replaceState(null, "", `#${page}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
    // Charts sized while their page was hidden need a redraw at real width.
    if (page === "ranking") renderRanking();
    if (page === "result" && latest) drawSkillChart(latest.match);
  }
  document.querySelectorAll("[data-nav]").forEach((el) =>
    el.addEventListener("click", (e) => { e.preventDefault(); showPage(el.dataset.nav); }));
  $("viewReportBtn").addEventListener("click", () => showPage("result"));
  window.addEventListener("hashchange", () => showPage(location.hash.slice(1), false));
  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      renderRanking();
      if (latest) drawSkillChart(latest.match);
    }, 200);
  });

  const themeBtn = $("themeBtn");
  const applyTheme = (theme) => {
    const safe = theme === "dark" ? "dark" : "light";
    document.documentElement.dataset.theme = safe;
    themeBtn.querySelector(".theme-knob").textContent = safe === "dark" ? "🌙" : "☀️";
    themeBtn.classList.toggle("dark", safe === "dark");
    themeBtn.setAttribute("aria-pressed", String(safe === "dark"));
    themeBtn.setAttribute("aria-label", safe === "dark" ? "Switch to light mode" : "Switch to dark mode");
    try { localStorage.setItem("skillmatch-theme", safe); } catch { /* private mode */ }
  };
  let savedTheme = "light";
  try { savedTheme = localStorage.getItem("skillmatch-theme") || "light"; } catch { /* private mode */ }
  applyTheme(savedTheme);
  themeBtn.addEventListener("click", () => {
    applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
    renderRanking();
    if (latest) drawSkillChart(latest.match);
  });

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) =>
      entries.forEach((e) => { if (e.isIntersecting) e.target.classList.add("visible"); }), { threshold: 0.08 });
    document.querySelectorAll(".reveal").forEach((el) => observer.observe(el));
  } else {
    document.querySelectorAll(".reveal").forEach((el) => el.classList.add("visible"));
  }

  document.addEventListener("click", (event) => {
    const btn = event.target.closest("button, .dock a");
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const ripple = document.createElement("span");
    ripple.className = "ripple";
    const size = Math.max(rect.width, rect.height) * 2;
    ripple.style.width = ripple.style.height = `${size}px`;
    ripple.style.left = `${event.clientX - rect.left - size / 2}px`;
    ripple.style.top = `${event.clientY - rect.top - size / 2}px`;
    btn.appendChild(ripple);
    setTimeout(() => ripple.remove(), 650);
  });

  /* ---- Ctrl+K global search: pages, candidates, saved jobs ---- */
  const SEARCH_PAGES = [
    ["analyze", "📄 Analyze — upload a resume and job description"],
    ["result", "📊 Report — score, explanation and quality audit"],
    ["ranking", "🏆 Ranking — candidate table and CSV export"],
    ["compare", "⚖️ Compare — two candidates side by side"],
  ];
  function renderSearch(query = "") {
    const q = query.trim().toLowerCase();
    const match = (text) => !q || text.toLowerCase().includes(q);
    const items = [
      ...SEARCH_PAGES.filter(([, label]) => match(label))
        .map(([page, label]) => ({ kind: "page", id: page, label })),
      ...candidates.filter((c) => match(c.name))
        .map((c) => ({ kind: "candidate", id: c.id, label: `👤 ${c.name} — load resume` })),
      ...savedJobs.filter((j) => match(j.title))
        .map((j) => ({ kind: "job", id: j.id, label: `💼 ${j.title} — load saved job` })),
    ].slice(0, 12);
    $("searchResults").innerHTML = items.length
      ? items.map((item) => `<button type="button" data-search-kind="${item.kind}" data-search-id="${esc(item.id)}">${esc(item.label)}</button>`).join("")
      : `<p class="empty">No matches for “${esc(query)}”.</p>`;
    document.querySelectorAll("[data-search-kind]").forEach((btn) =>
      btn.addEventListener("click", () => {
        closeSearch();
        if (btn.dataset.searchKind === "page") { showPage(btn.dataset.searchId); return; }
        if (btn.dataset.searchKind === "candidate") {
          const candidate = candidates.find((c) => c.id === btn.dataset.searchId);
          if (!candidate) return;
          $("resumeText").value = candidate.resumeText;
          analyze(); renderRanking(); showPage("result");
          toast(`Loaded ${candidate.name}`);
          return;
        }
        const job = savedJobs.find((j) => j.id === btn.dataset.searchId);
        if (!job) return;
        $("jobTitle").value = job.title;
        $("jdText").value = job.jd;
        clearTemplateSelection();
        renderSavedJobs(job.id);
        analyze(false, true); renderRanking(); showPage("analyze");
        toast(`Loaded job: ${job.title}`);
      }));
  }
  function openSearch() {
    $("searchOverlay").hidden = false;
    $("globalSearch").value = "";
    renderSearch("");
    $("globalSearch").focus();
  }
  function closeSearch() { $("searchOverlay").hidden = true; }
  $("searchBtn").addEventListener("click", openSearch);
  $("globalSearch").addEventListener("input", (e) => renderSearch(e.target.value));
  $("searchOverlay").addEventListener("click", (e) => { if (e.target === $("searchOverlay")) closeSearch(); });
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if ($("searchOverlay").hidden) openSearch(); else closeSearch();
    } else if (e.key === "Escape" && !$("searchOverlay").hidden) {
      closeSearch();
    }
  });

  /* ---- Real, computed header facts (no hard-coded metrics) ---- */
  const hour = new Date().getHours();
  $("greeting").textContent =
    `${hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"}, Muneeb`;
  $("skillCount").textContent = Object.keys(SKILL_ALIASES).length;

  $("resumeText").value = SAMPLE_RESUME;
  $("jdText").value = SAMPLE_JD;
  renderSavedJobs();
  renderHistory();
  analyze();
  renderRanking();
  showPage(location.hash.slice(1) || "analyze", false);
})();
