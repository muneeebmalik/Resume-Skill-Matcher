import os
import tempfile

os.environ["SKILLMATCH_DB_PATH"] = os.path.join(tempfile.mkdtemp(), "test.db")

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

client = TestClient(app)

RESUME = """Muneeb Asif
muneeb@example.com
Skills: JavaScript, React, Node.js, MongoDB, REST API, Git
2 years of experience building web apps
BS Computer Science"""

JD = """Frontend Developer, 2+ years of experience.
Required: React, TypeScript, Next.js, Tailwind, REST API, Git.
Bachelor's degree required."""


def test_health():
    data = client.get("/health").json()
    assert data["status"] == "ok"


def test_parse():
    data = client.post("/api/parse", json={"resumeText": RESUME}).json()
    assert data["name"] == "Muneeb Asif"
    assert data["email"] == "muneeb@example.com"
    assert "React" in data["skills"]
    assert data["experienceYears"] == 2


def test_match_related_credit():
    data = client.post("/api/match", json={"resumeText": RESUME, "jobDescription": JD}).json()
    match = data["match"]
    assert "React" in match["matchedSkills"]
    assert any(r["skill"] == "Next.js" for r in match["relatedSkills"])
    assert "Tailwind" in match["missingSkills"]
    assert 40 < match["overall"] < 90


def test_candidates_crud_and_rank():
    created = client.post("/api/candidates", json={"resumeText": RESUME})
    assert created.status_code == 201
    candidate = created.json()
    assert candidate["name"] == "Muneeb Asif"

    ranked = client.post("/api/rank", json={
        "jobDescription": JD,
        "candidates": [
            {"name": "Weak", "resumeText": "Weak\nHTML\n1 years of experience"},
            {"name": "Strong", "resumeText": "Strong\nReact TypeScript Next.js Tailwind REST API Git\n4 years of experience\nBS Computer Science"},
        ],
    }).json()
    assert ranked[0]["name"] == "Strong"

    assert client.delete(f"/api/candidates/{candidate['id']}").status_code == 204
    assert client.get(f"/api/candidates/{candidate['id']}").status_code == 404


def test_validation():
    assert client.post("/api/parse", json={"resumeText": ""}).status_code == 422


def test_analyze_advanced():
    data = client.post("/api/analyze", json={"resumeText": RESUME, "jobDescription": JD}).json()
    assert 0 <= data["similarity"] <= 100
    assert data["quality"]["score"] > 0
    assert len(data["quality"]["checks"]) == 10
    assert 0 <= data["combined"] <= 100
    assert "Java" not in data["parsed"]["skills"]  # JavaScript != Java


def test_skill_depth_and_explanation():
    data = client.post("/api/analyze", json={"resumeText": RESUME, "jobDescription": JD}).json()
    assert data["parsed"]["skillDepth"]["React"]["level"] in ("Basic", "Working", "Strong")
    explanation = data["match"]["explanation"]
    assert len(explanation) == len(data["match"]["requiredSkills"])
    assert any(e["skill"] == "Tailwind" and e["points"] == 0 for e in explanation)
