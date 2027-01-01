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
    if (pushHash && location.hash !== `#${page}`) window.history.replaceState(null, "", `#${page}`);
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
  let searchOpener = null;
  function openSearch() {
    searchOpener = document.activeElement;
    $("searchOverlay").hidden = false;
    $("globalSearch").value = "";
    renderSearch("");
    $("globalSearch").focus();
  }
  function closeSearch() {
    $("searchOverlay").hidden = true;
    if (searchOpener?.focus) searchOpener.focus();
  }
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
