"""Resume parsing + skill matching engine (Python port of src/matcher.js)."""

import json
import re
from datetime import date
from pathlib import Path

_DATA = json.loads((Path(__file__).parent / "skills.json").read_text())
SKILL_ALIASES: dict = _DATA["aliases"]
RELATED: dict = _DATA["related"]

EDUCATION_LEVELS = [
    ("PhD", 5, ["phd", "ph.d", "doctorate"]),
    ("Master's", 4, ["master", "msc", "m.sc", "mba", "mphil", "m.phil", "ms "]),
    ("Bachelor's", 3, ["bachelor", "bsc", "b.sc", "bs ", "bcs", "bba", "be ", "b.e", "bscs", "bsse", "bsit"]),
    ("Diploma / Associate", 2, ["diploma", "associate degree", "dae"]),
    ("Intermediate", 1, ["intermediate", "fsc", "fa ", "a-level", "a level"]),
]


def _normalise(text: str = "") -> str:
    cleaned = re.sub(r"[^a-z0-9+#./\s-]", " ", str(text).lower())
    return " " + re.sub(r"\s+", " ", cleaned) + " "


def extract_skills(text: str = "") -> list[str]:
    haystack = _normalise(text)
    matched: dict[str, str] = {}
    for skill, aliases in SKILL_ALIASES.items():
        for alias in aliases:
            needle = alias.lower()
            hit = (re.search(rf"(?<![a-z0-9]){re.escape(needle)}(?![a-z0-9])", haystack)
                   if re.fullmatch(r"[a-z0-9 ]+", needle) else needle in haystack)
            if hit:
                matched[skill] = needle
                break

    # Specific beats generic (React Native != React + React Native, ASP.NET
    # != .NET + ASP.NET); a generic skill survives if it also occurs outside
    # the specific mention (standalone SQL next to MySQL still counts).
    def spans(alias: str) -> list[tuple[int, int]]:
        out, i = [], haystack.find(alias)
        while i != -1:
            out.append((i, i + len(alias)))
            i = haystack.find(alias, i + 1)
        return out

    cache = {a: spans(a) for a in matched.values()}
    kept = []
    for skill, alias in matched.items():
        specific = [sp for other, a in matched.items()
                    if other != skill and len(a) > len(alias) for sp in cache[a]]
        if not all(any(os_ <= s and e <= oe for os_, oe in specific) for s, e in cache[alias]):
            kept.append(skill)
    return kept


def extract_education(text: str = "") -> tuple[str, int]:
    haystack = _normalise(text)
    for label, rank, patterns in EDUCATION_LEVELS:
        if any(p in haystack for p in patterns):
            return label, rank
    return "Not specified", 0


def extract_experience_years(text: str = "") -> float:
    lower = str(text).lower()
    best = 0.0
    for pattern in (
        r"(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)\s+(?:of\s+)?(?:experience|exp)",
        r"experience\s*(?:of|:)?\s*(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)",
    ):
        for match in re.finditer(pattern, lower):
            best = max(best, float(match.group(1)))
    if not best:
        work = "\n".join(
            ln for ln in lower.splitlines()
            if not re.search(r"education|university|college|bachelor|master|degree|\bbs\b|\bms\b|diploma", ln))
        now = date.today().year
        for start, end in re.findall(r"\b(19\d{2}|20\d{2})\s*[-–—]\s*(20\d{2}|present|current|now)\b", work):
            end_year = now if end in ("present", "current", "now") else int(end)
            if int(start) <= end_year <= now + 1:
                best = max(best, end_year - int(start))
    return min(50.0, best)


def parse_resume(text: str = "") -> dict:
    email = re.search(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}", text)
    phone = re.search(r"(\+\d{1,3}[\s-]?\d{3,4}[\s-]\d{6,7}|\(?\d{3,4}\)?[\s-]\d{3,4}[\s-]\d{4})", text)
    links = sorted(set(re.findall(r"(https?://[^\s]+|(?:github|linkedin)\.com/[^\s]+)", text, re.I)))
    name = None
    for line in [ln.strip() for ln in text.splitlines() if ln.strip()][:5]:
        if len(line) <= 40 and not re.search(r"@|http|resume|cv|curriculum", line, re.I) \
                and re.fullmatch(r"[A-Za-z][A-Za-z .'-]{2,}", line) and len(line.split()) <= 4:
            name = line
            break
    education, rank = extract_education(text)
    skills = extract_skills(text)
    return {
        "name": name,
        "email": email.group(0) if email else None,
        "phone": phone.group(1).strip() if phone else None,
        "links": links,
        "skills": skills,
        "skillDepth": compute_skill_depth(text, skills),
        "experienceYears": extract_experience_years(text),
        "education": education,
        "educationRank": rank,
        "wordCount": len(text.split()),
    }


def match_resume(resume: dict, jd_text: str = "") -> dict:
    required = extract_skills(jd_text)
    candidate = set(resume.get("skills") or [])
    matched, related, missing, explanation, points = [], [], [], [], 0.0
    for skill in required:
        if skill in candidate:
            matched.append(skill)
            depth = (resume.get("skillDepth") or {}).get(skill)
            earned = depth["factor"] if depth else 1
            points += earned
            reason = (f"{depth['level']} evidence ({depth['mentions']} mentions"
                      f"{', in experience/projects' if depth['inExperience'] else ''})"
                      if depth else "Present in resume")
            explanation.append({"skill": skill, "status": "matched", "points": earned, "reason": reason})
        else:
            via = next((r for r in RELATED.get(skill, []) if r in candidate), None)
            if via:
                related.append({"skill": skill, "via": via})
                points += 0.5
                explanation.append({"skill": skill, "status": "related", "points": 0.5,
                                    "reason": f"Related skill {via} present"})
            else:
                missing.append(skill)
                explanation.append({"skill": skill, "status": "missing", "points": 0,
                                    "reason": "Not found in resume"})
    skill_score = points / len(required) * 100 if required else 0
    jd_lower = jd_text.lower()
    req_match = (re.search(r"(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)\s+(?:of\s+)?(?:experience|exp)", jd_lower)
                 or re.search(r"experience\s*(?:of|:)?\s*(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)", jd_lower)
                 or re.search(r"(\d+(?:\.\d+)?)\+\s*(?:years?|yrs?)\b", jd_lower))
    req_exp = min(50.0, float(req_match.group(1))) if req_match else 0
    exp_score = min(100, (resume.get("experienceYears", 0) / req_exp) * 100) if req_exp else 100
    _, jd_rank = extract_education(jd_text)
    edu_score = min(100, (resume.get("educationRank", 0) / jd_rank) * 100) if jd_rank else 100
    parts = ([(skill_score, 0.7)] if required else []) + \
        ([(exp_score, 0.2)] if req_exp else []) + \
        ([(edu_score, 0.1)] if jd_rank else [])
    overall = round(sum(v * w for v, w in parts) / sum(w for _, w in parts)) if parts else 0
    verdict = ("Strong match" if overall >= 80 else "Good match" if overall >= 60
               else "Partial match" if overall >= 40 else "Weak match")
    suggestions = []
    if not required:
        suggestions.append("No recognised skills in this job description — add named skills (e.g. React, Python) for a meaningful score.")
    if missing:
        suggestions.append(f"Add or learn: {', '.join(missing[:5])}")
    if req_exp and resume.get("experienceYears", 0) < req_exp:
        suggestions.append(f"Role asks {req_exp:g}+ years; highlight projects/internships to close the gap.")
    if not resume.get("email"):
        suggestions.append("Add a professional email address to the resume.")
    if not resume.get("links"):
        suggestions.append("Add GitHub/LinkedIn links to strengthen the profile.")
    if matched:
        suggestions.append(f"Lead with your strongest matches: {', '.join(matched[:4])}.")
    return {
        "overall": overall, "verdict": verdict,
        "skillScore": round(skill_score), "experienceScore": round(exp_score),
        "educationScore": round(edu_score), "requiredSkills": required,
        "matchedSkills": matched, "relatedSkills": related, "missingSkills": missing,
        "requiredExperienceYears": req_exp, "explanation": explanation,
        "suggestions": suggestions,
    }


def rank_candidates(candidates: list[dict], jd_text: str = "") -> list[dict]:
    ranked = [
        {**c, "match": match_resume(parse_resume(c.get("resumeText", "")), jd_text)}
        for c in candidates
    ]
    return sorted(ranked, key=lambda c: c["match"]["overall"], reverse=True)


STOPWORDS = set(
    "the a an and or of to in for with on at by is are was were be been i we you he she "
    "they it this that as from will would can could should have has had do does our your "
    "their my me us them who what when where which while into over under per etc".split()
)
ACTION_VERBS = ["built", "developed", "designed", "implemented", "improved", "led", "created",
                "optimized", "automated", "delivered", "launched", "reduced", "increased",
                "managed", "integrated"]


def _tokenize(text: str = "") -> list[str]:
    words = re.sub(r"[^a-z0-9+#. ]", " ", str(text).lower()).split()
    return [w for w in words if len(w) > 2 and w not in STOPWORDS]


def text_similarity(resume_text: str = "", jd_text: str = "") -> int:
    """TF-IDF cosine similarity between resume and job description (0-100)."""
    import math
    from collections import Counter

    docs = [_tokenize(resume_text), _tokenize(jd_text)]
    if not docs[0] or not docs[1]:
        return 0
    doc_freq = Counter()
    for doc in docs:
        doc_freq.update(set(doc))

    # Two documents only: document frequency is 1 or 2, so idf is constant per case.
    idf_once = math.log(3 / 2) + 1

    def vector(doc):
        counts = Counter(doc)
        return {w: (c / len(doc)) * (1 if doc_freq[w] == 2 else idf_once)
                for w, c in counts.items()}

    a, b = (vector(d) for d in docs)
    dot = sum(v * b.get(w, 0) for w, v in a.items())
    mag = math.sqrt(sum(v * v for v in a.values())) * math.sqrt(sum(v * v for v in b.values()))
    return round(dot / mag * 100) if mag else 0


def resume_quality(text: str = "", parsed: dict | None = None) -> dict:
    parsed = parsed or parse_resume(text)
    lower = str(text).lower()
    checks = [
        ("Email address present", bool(parsed["email"]), 10),
        ("Phone number present", bool(parsed["phone"]), 5),
        ("GitHub/LinkedIn link", bool(parsed["links"]), 10),
        ("Skills section (6+ skills)", len(parsed["skills"]) >= 6, 15),
        ("Experience mentioned", parsed["experienceYears"] > 0 or "experience" in lower, 10),
        ("Education mentioned", parsed["educationRank"] > 0, 10),
        ("Projects section", "project" in lower, 10),
        ("Quantified achievements (numbers/%)",
         bool(re.search(r"\d+\s*%|\d+x|\b(?:increased|reduced|improved|cut|saved)\b[^.\n]{0,30}\d", lower)), 10),
        ("Strong action verbs", sum(v in lower for v in ACTION_VERBS) >= 3, 10),
        ("Good length (150-900 words)", 150 <= parsed["wordCount"] <= 900, 10),
    ]
    score = sum(weight for _, ok, weight in checks if ok)
    grade = ("Excellent" if score >= 85 else "Strong" if score >= 70
             else "Average" if score >= 50 else "Needs work")
    return {"score": score, "grade": grade,
            "checks": [{"label": label, "ok": ok, "weight": weight} for label, ok, weight in checks]}


def analyze_full(resume_text: str = "", jd_text: str = "") -> dict:
    parsed = parse_resume(resume_text)
    match = match_resume(parsed, jd_text)
    similarity = text_similarity(resume_text, jd_text)
    return {"parsed": parsed, "match": match, "similarity": similarity,
            "quality": resume_quality(resume_text, parsed),
            "combined": round(match["overall"] * 0.8 + similarity * 0.2)}


def compute_skill_depth(text: str = "", skills: list[str] | None = None) -> dict:
    """Mentions + experience/projects presence => Strong/Working/Basic per skill."""
    lower = f" {str(text).lower()} "
    section = re.search(r"\b(experience|projects|work history|employment)\b", lower)
    section_start = section.start() if section else -1
    depth = {}
    for skill in (skills if skills is not None else extract_skills(text)):
        mentions, in_section = 0, False
        for alias in SKILL_ALIASES[skill]:
            pattern = r"(?<![a-z0-9])" + re.escape(alias.lower()) + r"(?![a-z0-9])"
            for m in re.finditer(pattern, lower):
                mentions += 1
                if section_start != -1 and m.start() > section_start:
                    in_section = True
        level = ("Strong" if mentions >= 3 or (in_section and mentions >= 2)
                 else "Working" if mentions >= 2 or in_section else "Basic")
        depth[skill] = {"mentions": mentions, "inExperience": in_section, "level": level,
                        "factor": {"Strong": 1, "Working": 0.9, "Basic": 0.8}[level]}
    return depth
