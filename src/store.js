"use strict";
/* SkillMatch storage + text-safety helpers (split out of app.js, Pass 4).
   Resume text is untrusted: stored records are shape-checked, length-capped
   and id-deduped on load; every value rendered into HTML is escaped. */
(function () {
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
  const uid = () => (typeof window !== "undefined" && window.crypto?.randomUUID
    ? window.crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
  const esc = (value) => String(value ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const cleanText = (value, max) => (typeof value === "string" ? value.slice(0, max) : "");
  // Stored ids are attacker-controlled (localStorage): only accept the shape
  // we mint, otherwise regenerate — never echo a crafted id into the DOM.
  const cleanId = (value) =>
    (typeof value === "string" && /^[A-Za-z0-9-]{1,80}$/.test(value) ? value : uid());
  const cleanLabel = (value, max, fallback) =>
    cleanText(value, max).replace(/[\u0000-\u001f\u007f]/g, " ").trim() || fallback;
  const initialsOf = (name) => {
    const words = String(name || "").split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w[0] || ""));
    return (words.slice(0, 2).map((w) => w[0]).join("") || "?").toUpperCase();
  };

  function saveList(kind, items) {
    try {
      localStorage.setItem(STORE[kind], JSON.stringify({ version: 2, items }));
      return true;
    } catch { return false; } // quota / private mode — caller warns
  }

  function loadList(kind, validate, cap) {
    const read = (key, { legacy = false } = {}) => {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        // v2 must be the versioned envelope; legacy was a bare array. A
        // future/foreign version is treated as corrupt, not silently used.
        const items = legacy && Array.isArray(parsed) ? parsed
          : (parsed && parsed.version === 2 && Array.isArray(parsed.items) ? parsed.items : null);
        if (!items) return [];
        const seen = new Set();
        return items.map(validate).filter(Boolean).filter((item) => {
          if (seen.has(item.id)) item.id = uid(); // duplicate ids break remove/compare
          seen.add(item.id);
          return true;
        }).slice(0, cap);
      } catch { return []; }
    };
    let items = read(STORE[kind]);
    if (items === null) {           // first run on v2: migrate legacy keys
      items = read(LEGACY[kind], { legacy: true }) || [];
      if (saveList(kind, items)) {
        try { localStorage.removeItem(LEGACY[kind]); } catch { /* private mode */ }
      }
    }
    return items;
  }

  const validCandidate = (c) => (c && typeof c === "object" && cleanText(c.resumeText, MAX_TEXT).trim()
    ? { id: cleanId(c.id),
        name: cleanLabel(c.name, 120, "Unnamed candidate"),
        resumeText: cleanText(c.resumeText, MAX_TEXT) }
    : null);
  const validJob = (j) => (j && typeof j === "object" && cleanText(j.title, 120).trim() && cleanText(j.jd, 50_000).trim()
    ? { id: cleanId(j.id), title: cleanLabel(j.title, 120, "Role"), jd: cleanText(j.jd, 50_000) }
    : null);
  const validHistory = (h) => (h && typeof h === "object" && cleanText(h.resumeText, MAX_TEXT).trim()
    ? { id: cleanId(h.id),
        name: cleanLabel(h.name, 120, "Unnamed candidate"),
        title: cleanLabel(h.title, 120, "Role"),
        score: Math.max(0, Math.min(100, Math.round(Number(h.score) || 0))),
        // ISO timestamp (legacy locale strings are kept only if parseable)
        when: Number.isNaN(Date.parse(h.when)) ? "" : new Date(h.when).toISOString(),
        resumeText: cleanText(h.resumeText, MAX_TEXT),
        jdText: cleanText(h.jdText, 50_000) }
    : null);

  const api = { STORE, LEGACY, MAX_TEXT, uid, esc, cleanText, initialsOf,
    loadList, saveList, validCandidate, validJob, validHistory };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.SkillStore = api;
})();
