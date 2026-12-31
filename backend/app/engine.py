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
    found = []
    for skill, aliases in SKILL_ALIASES.items():
        for alias in aliases:
            needle = alias.lower()
            hit = f" {needle} " in haystack if len(needle) <= 2 else needle in haystack
            if hit:
                found.append(skill)
                break
    return found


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
        for start, end in re.findall(r"\b(20\d{2})\s*[-–—]\s*(20\d{2}|present|current|now)\b", lower):
            end_year = date.today().year if end in ("present", "current", "now") else int(end)
            best = max(best, end_year - int(start))
    return best


def parse_resume(text: str = "") -> dict:
    email = re.search(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}", text)
    phone = re.search(r"(\+?\d[\d\s-]{8,}\d)", text)
    links = sorted(set(re.findall(r"(https?://[^\s]+|(?:github|linkedin)\.com/[^\s]+)", text, re.I)))
    name = None
    for line in [ln.strip() for ln in text.splitlines() if ln.strip()][:5]:
        if len(line) <= 40 and not re.search(r"@|http|resume|cv|curriculum", line, re.I) \
                and re.fullmatch(r"[A-Za-z][A-Za-z .'-]{2,}", line) and len(line.split()) <= 4:
            name = line
            break
    education, rank = extract_education(text)
    return {
        "name": name,
        "email": email.group(0) if email else None,
        "phone": phone.group(1).strip() if phone else None,
        "links": links,
        "skills": extract_skills(text),
        "experienceYears": extract_experience_years(text),
        "education": education,
        "educationRank": rank,
        "wordCount": len(text.split()),
    }


def match_resume(resume: dict, jd_text: str = "") -> dict:
    required = extract_skills(jd_text)
    candidate = set(resume.get("skills") or [])
    matched, related, missing, points = [], [], [], 0.0
    for skill in required:
        if skill in candidate:
            matched.append(skill)
            points += 1
        else:
            via = next((r for r in RELATED.get(skill, []) if r in candidate), None)
            if via:
                related.append({"skill": skill, "via": via})
                points += 0.5
            else:
                missing.append(skill)
    skill_score = points / len(required) * 100 if required else 0
    req_match = re.search(r"(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)", jd_text.lower())
    req_exp = float(req_match.group(1)) if req_match else 0
    exp_score = min(100, (resume.get("experienceYears", 0) / req_exp) * 100) if req_exp else 100
    _, jd_rank = extract_education(jd_text)
    edu_score = min(100, (resume.get("educationRank", 0) / jd_rank) * 100) if jd_rank else 100
    overall = round(skill_score * 0.7 + exp_score * 0.2 + edu_score * 0.1)
    verdict = ("Strong match" if overall >= 80 else "Good match" if overall >= 60
               else "Partial match" if overall >= 40 else "Weak match")
    suggestions = []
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
        "requiredExperienceYears": req_exp, "suggestions": suggestions,
    }


def rank_candidates(candidates: list[dict], jd_text: str = "") -> list[dict]:
    ranked = [
        {**c, "match": match_resume(parse_resume(c.get("resumeText", "")), jd_text)}
        for c in candidates
    ]
    return sorted(ranked, key=lambda c: c["match"]["overall"], reverse=True)
