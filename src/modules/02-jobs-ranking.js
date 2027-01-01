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
      ? history.map((h) => `<li><button type="button" class="history-item" data-history="${esc(h.id)}"><span><strong>${esc(h.name)}</strong><br><small>${esc(h.title)} · ${esc(h.when ? new Date(h.when).toLocaleString() : "")}</small></span><span class="score-pill ${h.score >= 80 ? "strong" : h.score < 40 ? "weak" : ""}">${h.score}%</span></button></li>`).join("")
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
      when: new Date().toISOString(),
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
    const jdText = $("jdText").value.trim();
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
    if (!jdText) $("statAvg").textContent = "—";
    $("rankBody").innerHTML = !jdText
      ? `<tr><td colspan="7" class="empty">Paste a job description on the Analyze page to rank candidates.</td></tr>`
      : visible.length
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
    const jdText = $("jdText").value.trim();
    const ranked = rankCandidates(candidates, jdText);
    const fill = (select, preferred) => {
      const current = select.value;
      select.innerHTML = ranked.map((c) => `<option value="${esc(c.id)}">${esc(c.name)} (${c.match.overall}%)</option>`).join("");
      select.value = ranked.some((c) => c.id === current) ? current
        : (ranked[preferred]?.id || ranked[0]?.id || "");
    };
    fill($("compareA"), 0);
    fill($("compareB"), 1);
    if (ranked.length > 1 && $("compareA").value === $("compareB").value)
      $("compareB").value = ranked.find((c) => c.id !== $("compareA").value).id;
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
