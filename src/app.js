"use strict";
(function () {
  const $ = (id) => document.getElementById(id);
  const { parseResume, matchResume, rankCandidates, analyzeFull } = window.SkillMatcher;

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

  let candidates = [];
  try { candidates = JSON.parse(localStorage.getItem("skillmatch-candidates") || "[]"); } catch { candidates = []; }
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
      ? items.map((item) => `<span class="chip ${cls}">${item}</span>`).join("")
      : `<span class="empty">${emptyText}</span>`;
  }

  function analyze() {
    const resumeText = $("resumeText").value.trim();
    const jdText = $("jdText").value.trim();
    if (!resumeText) { toast("Paste or upload a resume first"); return null; }
    if (!jdText) { toast("Paste a job description first"); return null; }
    const full = analyzeFull(resumeText, jdText);
    const { parsed, match } = full;
    latest = { parsed, match, resumeText, full };

    $("scoreText").textContent = `${match.overall}%`;
    $("scoreDonut").style.background =
      `conic-gradient(${match.overall < 40 ? "#b3261e" : "#0e9f8a"} ${match.overall * 3.6}deg, rgba(36,86,166,.15) 0deg)`;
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
      .map((c) => `<li class="${c.ok ? "ok" : ""}">${c.ok ? "✅" : "⬜"} ${c.label}</li>`).join("");

    chips($("matchedChips"), match.matchedSkills.map((skill) => {
      const d = parsed.skillDepth?.[skill];
      return d ? `${skill} · ${d.level}` : skill;
    }), "ok", "No exact skill matches");
    const icons = { matched: "✅", related: "🔗", missing: "❌" };
    $("explainList").innerHTML = match.explanation.map((e) =>
      `<li>${icons[e.status]} <b>${e.skill}</b> ${e.reason}<span class="pts">+${e.points}</span></li>`).join("");
    chips($("relatedChips"), match.relatedSkills.map((r) => `${r.skill} ← ${r.via}`), "rel", "No related skills");
    chips($("missingChips"), match.missingSkills, "miss", "Nothing missing 🎉");
    $("suggestions").innerHTML = match.suggestions.map((s) => `<li>${s}</li>`).join("");
    $("statusLine").textContent =
      `Parsed ${parsed.wordCount} words · ${parsed.skills.length} skills · required ${match.requiredSkills.length} skills · TF-IDF similarity ${full.similarity}% · combined score ${full.combined}%.`;
    return latest;
  }

  function saveCandidates() {
    localStorage.setItem("skillmatch-candidates", JSON.stringify(candidates));
  }

  function renderRanking() {
    const jdText = $("jdText").value.trim() || SAMPLE_JD;
    const ranked = rankCandidates(candidates, jdText);
    $("statCandidates").textContent = ranked.length;
    $("statAvg").textContent = ranked.length
      ? `${Math.round(ranked.reduce((s, c) => s + c.match.overall, 0) / ranked.length)}%` : "—";
    $("statTop").textContent = ranked.length ? `${ranked[0].match.overall}%` : "—";
    $("statStrong").textContent = ranked.filter((c) => c.match.overall >= 80).length;
    $("rankBody").innerHTML = ranked.length
      ? ranked.map((c, i) => `<tr>
          <td>${i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : i + 1}</td>
          <td><strong>${c.name}</strong></td>
          <td><span class="score-pill ${c.match.overall >= 80 ? "strong" : c.match.overall < 40 ? "weak" : ""}">${c.match.overall}%</span></td>
          <td>${c.match.verdict}</td>
          <td>${c.match.matchedSkills.slice(0, 4).join(", ") || "—"}</td>
          <td>${c.match.missingSkills.slice(0, 3).join(", ") || "—"}</td>
          <td><button type="button" data-remove="${c.name}">Remove</button></td>
        </tr>`).join("")
      : `<tr><td colspan="7" class="empty">No candidates yet.</td></tr>`;

  function renderCompare() {
    const jdText = $("jdText").value.trim() || SAMPLE_JD;
    const ranked = rankCandidates(candidates, jdText);
    const fill = (select, preferred) => {
      const current = select.value;
      select.innerHTML = ranked.map((c) => `<option value="${c.name}">${c.name} (${c.match.overall}%)</option>`).join("");
      select.value = ranked.some((c) => c.name === current) ? current
        : (ranked[preferred]?.name || ranked[0]?.name || "");
    };
    fill($("compareA"), 0);
    fill($("compareB"), 1);
    const a = ranked.find((c) => c.name === $("compareA").value);
    const b = ranked.find((c) => c.name === $("compareB").value);
    if (!a || !b || a.name === b.name) {
      $("compareBody").innerHTML = `<tr><td colspan="3" class="empty">Add at least two different candidates to compare.</td></tr>`;
      $("compareVerdict").textContent = "";
      return;
    }
    $("compareNameA").textContent = `${a.name} — ${a.match.overall}%`;
    $("compareNameB").textContent = `${b.name} — ${b.match.overall}%`;
    const skills = [...new Set([...a.match.requiredSkills])];
    const cell = (candidate, skill) => {
      const e = candidate.match.explanation.find((x) => x.skill === skill);
      if (!e) return "—";
      const label = e.status === "matched" ? `✅ +${e.points}` : e.status === "related" ? "🔗 +0.5" : "❌ 0";
      return label;
    };
    $("compareBody").innerHTML = skills.map((skill) => {
      const ea = a.match.explanation.find((x) => x.skill === skill);
      const eb = b.match.explanation.find((x) => x.skill === skill);
      return `<tr><td><strong>${skill}</strong></td>
        <td class="${ea.points > eb.points ? "win" : ""}">${cell(a, skill)}</td>
        <td class="${eb.points > ea.points ? "win" : ""}">${cell(b, skill)}</td></tr>`;
    }).join("");
    const winner = a.match.overall === b.match.overall ? null
      : (a.match.overall > b.match.overall ? a : b);
    $("compareVerdict").textContent = winner
      ? `🏆 ${winner.name} is the stronger match for this role (${winner.match.overall}% vs ${winner === a ? b.match.overall : a.match.overall}%).`
      : "🤝 Both candidates score equally for this role.";
  }
  $("compareA").addEventListener("change", renderCompare);
  $("compareB").addEventListener("change", renderCompare);
    renderCompare();
    document.querySelectorAll("[data-remove]").forEach((btn) =>
      btn.addEventListener("click", () => {
        candidates = candidates.filter((c) => c.name !== btn.dataset.remove);
        saveCandidates(); renderRanking(); toast("Candidate removed");
      }));
  }

  async function readFile(file) {
    const name = file.name.toLowerCase();
    if (name.endsWith(".pdf")) {
      if (!window.pdfjsLib) throw new Error("PDF reader still loading, try again in a second");
      pdfjsLib.GlobalWorkerOptions.workerSrc =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
      const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
      let text = "";
      for (let page = 1; page <= pdf.numPages; page += 1) {
        const content = await (await pdf.getPage(page)).getTextContent();
        text += content.items.map((item) => item.str).join(" ") + "\n";
      }
      return text;
    }
    if (name.endsWith(".docx")) {
      if (!window.mammoth) throw new Error("DOCX reader still loading, try again in a second");
      const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
      return result.value;
    }
    return file.text();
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

  $("resumeFile").addEventListener("change", (e) => handleFile(e.target.files[0]));
  const dropZone = $("dropZone");
  ["dragover", "dragenter"].forEach((ev) => dropZone.addEventListener(ev, (e) => { e.preventDefault(); dropZone.classList.add("drag"); }));
  ["dragleave", "drop"].forEach((ev) => dropZone.addEventListener(ev, (e) => { e.preventDefault(); dropZone.classList.remove("drag"); }));
  dropZone.addEventListener("drop", (e) => handleFile(e.dataTransfer.files[0]));

  $("analyzeBtn").addEventListener("click", () => {
    if (analyze()) { toast("Match analyzed"); showPage("result"); }
  });
  $("sampleBtn").addEventListener("click", () => {
    $("resumeText").value = SAMPLE_RESUME;
    $("jdText").value = SAMPLE_JD;
    analyze(); toast("Sample loaded");
  });
  $("addCandidateBtn").addEventListener("click", () => {
    const result = analyze();
    if (!result) return;
    const name = result.parsed.name || `Candidate ${candidates.length + 1}`;
    candidates = candidates.filter((c) => c.name !== name);
    candidates.push({ name, resumeText: result.resumeText });
    saveCandidates(); renderRanking();
    toast(`${name} added to ranking`);
    showPage("ranking");
  });
  $("sampleCandidatesBtn").addEventListener("click", () => {
    if (!$("jdText").value.trim()) $("jdText").value = SAMPLE_JD;
    candidates = SAMPLE_CANDIDATES.slice();
    saveCandidates(); renderRanking(); toast("Sample candidates loaded");
  });
  $("clearCandidatesBtn").addEventListener("click", () => {
    candidates = []; saveCandidates(); renderRanking(); toast("Ranking cleared");
  });
  $("jdText").addEventListener("input", renderRanking);

  const JOB_TEMPLATES = {
    frontend: ["Frontend Developer", "Frontend Developer with 2+ years of experience. Required: React, TypeScript, Next.js, Tailwind, REST API, Git, Testing. Bachelor's degree in Computer Science. CI/CD and Docker are a plus."],
    backend: ["Backend Developer", "Backend Developer with 3+ years of experience. Required: Node.js, Express, PostgreSQL, MongoDB, REST API, Docker, Redis, Git, Testing. Bachelor's degree required. AWS and CI/CD are a plus."],
    fullstack: ["Full-Stack Developer", "Full-Stack Developer with 3+ years of experience. Required: JavaScript, React, Node.js, Express, MongoDB, REST API, Git, Docker. Bachelor's degree in Computer Science. TypeScript and AWS are a plus."],
    data: ["Data Analyst", "Data Analyst with 2+ years of experience. Required: Python, SQL, Pandas, Excel, Power BI, Data Analysis. Bachelor's degree required. Tableau and Machine Learning are a plus."],
    ml: ["ML Engineer", "ML Engineer with 3+ years of experience. Required: Python, Machine Learning, Deep Learning, PyTorch, TensorFlow, scikit-learn, Pandas, NumPy, Docker, Git. Master's degree preferred. NLP and Computer Vision are a plus."],
    mobile: ["Mobile Developer", "Mobile Developer with 2+ years of experience. Required: Flutter, Dart, Firebase, REST API, Git, Android, iOS. Bachelor's degree required. React Native is a plus."],
  };
  $("jobTemplate").addEventListener("change", (e) => {
    const template = JOB_TEMPLATES[e.target.value];
    if (!template) return;
    $("jobTitle").value = template[0];
    $("jdText").value = template[1];
    analyze(); renderRanking();
    toast(`${template[0]} template loaded`);
  });

  $("bulkFiles").addEventListener("change", async (e) => {
    const files = [...e.target.files];
    if (!files.length) return;
    toast(`Reading ${files.length} resumes…`);
    let added = 0;
    for (const file of files) {
      try {
        const text = await readFile(file);
        const name = parseResume(text).name || file.name.replace(/\.[^.]+$/, "");
        candidates = candidates.filter((c) => c.name !== name);
        candidates.push({ name, resumeText: text });
        added += 1;
      } catch { /* skip unreadable file */ }
    }
    saveCandidates(); renderRanking();
    toast(`${added} candidates added and ranked`);
  });

  $("exportCsvBtn").addEventListener("click", () => {
    const ranked = rankCandidates(candidates, $("jdText").value.trim() || SAMPLE_JD);
    if (!ranked.length) { toast("No candidates to export"); return; }
    const rows = [["Rank", "Candidate", "Score", "Verdict", "Matched Skills", "Missing Skills"],
      ...ranked.map((c, i) => [i + 1, c.name, c.match.overall, c.match.verdict,
        c.match.matchedSkills.join("; "), c.match.missingSkills.join("; ")])];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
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
    document.querySelectorAll("[data-nav]").forEach((el) =>
      el.classList.toggle("active", el.dataset.nav === page));
    if (pushHash && location.hash !== `#${page}`) history.replaceState(null, "", `#${page}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  document.querySelectorAll("[data-nav]").forEach((el) =>
    el.addEventListener("click", (e) => { e.preventDefault(); showPage(el.dataset.nav); }));
  window.addEventListener("hashchange", () => showPage(location.hash.slice(1), false));

  const themeBtn = $("themeBtn");
  const applyTheme = (theme) => {
    document.documentElement.dataset.theme = theme;
    themeBtn.textContent = theme === "dark" ? "☀️ Light" : "🌙 Dark";
    localStorage.setItem("skillmatch-theme", theme);
  };
  applyTheme(localStorage.getItem("skillmatch-theme") || "light");
  themeBtn.addEventListener("click", () =>
    applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));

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

  $("resumeText").value = SAMPLE_RESUME;
  $("jdText").value = SAMPLE_JD;
  analyze();
  renderRanking();
  showPage(location.hash.slice(1) || "analyze", false);
})();
