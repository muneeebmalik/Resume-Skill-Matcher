  async function readFile(file) {
    const name = file.name.toLowerCase();
    if (!/\.(pdf|docx|txt|md)$/.test(name)) throw new Error("Only PDF, DOCX, TXT or MD files are supported");
    if (file.size > MAX_FILE_BYTES) throw new Error(`"${file.name}" is larger than 8 MB`);
    const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
    const magic = String.fromCharCode(...head);
    if (name.endsWith(".pdf")) {
      if (!magic.startsWith("%PDF")) throw new Error(`"${file.name}" is not a real PDF file`);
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
      if (!magic.startsWith("PK")) throw new Error(`"${file.name}" is not a real DOCX file`);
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
  [["dropZone", "resumeFile"], ["bulkLabel", "bulkFiles"]].forEach(([labelId, inputId]) => {
    const label = $(labelId);
    if (!label) return;
    label.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $(inputId).click(); }
    });
  });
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
    if (candidates.some((c) => c.name === name && c.resumeText === result.resumeText)) {
      toast(`${name} is already in the ranking`); showPage("ranking"); return;
    }
    if (candidates.length >= 100) { toast("Ranking is full (100 candidates) — remove someone first"); return; }
    candidates.push({ id: uid(), name, resumeText: result.resumeText });
    saveCandidates(); renderRanking();
    toast(`${name} added to ranking`);
    showPage("ranking");
  });
  $("sampleCandidatesBtn").addEventListener("click", () => {
    if (!$("jdText").value.trim()) $("jdText").value = SAMPLE_JD;
    const fresh = SAMPLE_CANDIDATES
      .filter((s) => !candidates.some((c) => c.name === s.name && c.resumeText === s.resumeText))
      .map((c) => ({ ...c, id: uid() }));
    candidates = [...candidates, ...fresh].slice(0, 100);
    saveCandidates(); renderRanking();
    toast(fresh.length ? `${fresh.length} sample candidates added` : "Sample candidates already loaded");
  });
  $("clearCandidatesBtn").addEventListener("click", () => {
    candidates = []; saveCandidates(); renderRanking(); toast("Ranking cleared");
  });
  let rankTimer = null;
  const scheduleRanking = () => { clearTimeout(rankTimer); rankTimer = setTimeout(renderRanking, 180); };
  $("jdText").addEventListener("input", () => { clearTemplateSelection(); $("resultStrip").hidden = true; scheduleRanking(); });
  $("resumeText").addEventListener("input", () => { $("resultStrip").hidden = true; $("candidateChip").hidden = true; });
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
  $("jobTemplate").addEventListener("change", (e) => {
    if (e.target.value) applyTemplate(e.target.value); else clearTemplateSelection();
  });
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
      if (candidates.length >= 100) { skipped += 1; continue; }
      try {
        const text = await readFile(file);
        if (!text.trim()) { skipped += 1; continue; }
        const name = (parseResume(text).name || file.name.replace(/\.[^.]+$/, "")).slice(0, 120);
        candidates.push({ id: uid(), name, resumeText: text });
        added += 1;
      } catch { skipped += 1; }
    }
    saveCandidates(); renderRanking();
    toast(`${added} candidates added and ranked${skipped ? `, ${skipped} skipped` : ""}`);
  });

  $("exportCsvBtn").addEventListener("click", () => {
    const ranked = rankCandidates(candidates, $("jdText").value.trim());
    if (!ranked.length) { toast("No candidates to export"); return; }
    const rows = [["Rank", "Candidate", "Score", "Verdict", "Matched Skills", "Missing Skills"],
      ...ranked.map((c, i) => [i + 1, c.name, c.match.overall, c.match.verdict,
        c.match.matchedSkills.join("; "), c.match.missingSkills.join("; ")])];
    const cell = (v) => {
      let text = String(v);
      if (/^\s*[=+\-@\t\r|]/.test(text)) text = `'${text}`; // neutralise spreadsheet formulas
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



