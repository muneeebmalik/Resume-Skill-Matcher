import os
import tempfile

os.environ["SKILLMATCH_DB_PATH"] = os.path.join(tempfile.mkdtemp(), "test.db")
# The API fails closed without a key; the suite runs in explicit dev mode
# except in the tests that check the locked behaviour.
os.environ.setdefault("SKILLMATCH_ALLOW_OPEN_API", "1")

from app.main import app  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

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


def test_security_headers_and_cors_allowlist():
    response = client.get("/health", headers={"Origin": "https://evil.example"})
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    assert response.headers.get("access-control-allow-origin") != "*"
    assert response.headers.get("access-control-allow-origin") != "https://evil.example"
    ok = client.get("/health", headers={"Origin": "https://muneeebmalik.github.io"})
    assert ok.headers.get("access-control-allow-origin") == "https://muneeebmalik.github.io"


def test_payload_and_shape_caps():
    too_many = {"jobDescription": JD,
                "candidates": [{"resumeText": RESUME}] * 51}
    assert client.post("/api/rank", json=too_many).status_code == 422
    assert client.post("/api/parse", json={"resumeText": RESUME, "admin": True}).status_code == 422
    assert client.post("/api/candidates", json={"name": "x" * 121, "resumeText": RESUME}).status_code == 422
    assert client.post("/api/match", json={
        "resumeText": RESUME, "jobDescription": JD, "jobTitle": "bad\x01title"}).status_code == 422
    assert client.get("/api/candidates/bad.id!").status_code == 422


def test_api_key_required_when_configured(monkeypatch):
    monkeypatch.setenv("SKILLMATCH_API_KEY", "test-secret-key")
    assert client.get("/api/candidates").status_code == 401
    assert client.get("/api/candidates", headers={"X-API-Key": "wrong"}).status_code == 401
    assert client.get("/api/candidates", headers={"X-API-Key": "test-secret-key"}).status_code == 200
    # Stateless endpoints stay public; health reports auth mode without leaking the key.
    assert client.post("/api/parse", json={"resumeText": RESUME}).status_code == 200
    assert client.get("/health").json()["auth"] == "api-key"


def test_rank_response_strips_resume_pii():
    ranked = client.post("/api/rank", json={
        "jobDescription": JD,
        "candidates": [{"name": "A", "resumeText": RESUME}],
    }).json()
    assert ranked and "resumeText" not in ranked[0] and "parsed" not in ranked[0]


def test_sentence_final_skills_and_renormalised_score():
    data = client.post("/api/analyze", json={
        "resumeText": "John Doe\nHTML CSS",
        "jobDescription": "We need HTML. Company founded 10 years ago.",
    }).json()
    assert data["match"]["requiredSkills"] == ["HTML"]
    assert data["match"]["requiredExperienceYears"] == 0
    assert data["match"]["overall"] == 80
    weak = client.post("/api/analyze", json={
        "resumeText": "John Doe\nCooking",
        "jobDescription": "Required: React, Python.",
    }).json()
    assert weak["match"]["overall"] == 0  # no 30 free exp/education points


def test_education_dates_are_not_experience_or_phone():
    data = client.post("/api/parse", json={
        "resumeText": "Jane Doe\nEducation\nBS Computer Science 2020 - 2024\nHTML",
    }).json()
    assert data["experienceYears"] == 0
    assert data["phone"] is None


def test_fail_closed_without_api_key(monkeypatch):
    # No key and no dev flag: locked, whatever database is configured.
    monkeypatch.delenv("SKILLMATCH_API_KEY", raising=False)
    monkeypatch.delenv("SKILLMATCH_ALLOW_OPEN_API", raising=False)
    assert client.get("/api/candidates").status_code == 503
    assert client.post("/api/rank", json={"jobDescription": JD}).status_code == 503
    assert client.get("/health").json()["auth"] == "locked (no API key)"
    # Stateless endpoints stay public.
    assert client.post("/api/parse", json={"resumeText": RESUME}).status_code == 200


def test_open_api_only_with_explicit_dev_flag(monkeypatch):
    monkeypatch.delenv("SKILLMATCH_API_KEY", raising=False)
    monkeypatch.setenv("SKILLMATCH_ALLOW_OPEN_API", "1")
    assert client.get("/api/candidates").status_code == 200
    assert client.get("/health").json()["auth"] == "open (dev flag)"
