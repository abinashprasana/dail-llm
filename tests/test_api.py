from fastapi.testclient import TestClient

from dail_llm.api.app import create_app


class FakeService:
    def generate(self, prompt, max_new_tokens, temperature):
        return {
            "text": prompt + " generated",
            "prompt": prompt,
            "generated_characters": max_new_tokens,
            "elapsed_ms": 12,
            "filtered_characters": [],
        }

    def predict(self, prompt):
        return {
            "prompt": prompt,
            "predictions": [{"character": " ", "label": "space", "probability": 0.5}],
            "filtered_characters": [],
        }

    def metadata(self):
        return {"name": "Dáil LLM", "architecture": {}, "dataset": None}

    def evaluation(self):
        return {"metrics": {}, "samples": []}


def test_health_is_degraded_without_model():
    app = create_app(load_model_on_start=False)
    with TestClient(app) as client:
        response = client.get("/api/v1/health")
        assert response.status_code == 200
        assert response.json()["model_loaded"] is False
        assert response.headers["x-content-type-options"] == "nosniff"


def test_generate_contract_and_bounds():
    app = create_app(load_model_on_start=False)
    with TestClient(app) as client:
        app.state.model_service = FakeService()
        response = client.post(
            "/api/v1/generate",
            json={"prompt": "The Minister for", "max_new_tokens": 50, "temperature": 0.8},
        )
        assert response.status_code == 200
        assert response.json()["generated_characters"] == 50

        invalid = client.post(
            "/api/v1/generate",
            json={"prompt": "x", "max_new_tokens": 20, "temperature": 0.8},
        )
        assert invalid.status_code == 422


def test_unknown_api_route_is_json_404():
    with TestClient(create_app(load_model_on_start=False)) as client:
        response = client.get("/api/v1/unknown")
        assert response.status_code == 404
        assert response.headers["content-type"] == "application/json"


def test_docs_policy_allows_swagger_without_relaxing_the_site():
    with TestClient(create_app(load_model_on_start=False)) as client:
        assert "cdn.jsdelivr.net" in client.get("/api/docs").headers["content-security-policy"]
        site = client.get("/api/v1/health").headers["content-security-policy"]
        assert "script-src 'self';" in site and "jsdelivr" not in site


def test_model_load_failure_hides_server_paths(monkeypatch):
    def fail():
        raise FileNotFoundError("/private/model.pt")

    monkeypatch.setattr("dail_llm.api.app.ModelService", fail)
    with TestClient(create_app()) as client:
        assert "/private" not in client.get("/api/v1/health").text
        assert "/private" not in client.get("/api/v1/model").text


def test_predictions_have_their_own_allowance(monkeypatch):
    monkeypatch.setattr("dail_llm.api.app.RATE_LIMIT_REQUESTS", 1)
    monkeypatch.setattr("dail_llm.api.app.PREDICT_RATE_LIMIT_REQUESTS", 3)
    app = create_app(load_model_on_start=False)
    with TestClient(app) as client:
        assert client.post("/api/v1/predict", json={"prompt": "The"}).status_code == 503
        app.state.model_service = FakeService()
        for _ in range(2):
            response = client.post("/api/v1/predict", json={"prompt": "The"})
            assert response.status_code == 200
            assert response.json()["predictions"][0]["label"] == "space"
        limited = client.post("/api/v1/predict", json={"prompt": "The"})
        assert limited.status_code == 429 and "retry-after" in limited.headers
        body = {"prompt": "The", "max_new_tokens": 50, "temperature": 0.8}
        assert client.post("/api/v1/generate", json=body).status_code == 200


def test_built_assets_are_cacheable_and_support_byte_ranges(tmp_path, monkeypatch):
    (tmp_path / "assets").mkdir()
    (tmp_path / "assets" / "clip-abc.mp4").write_bytes(bytes(range(100)))
    (tmp_path / "index.html").write_text("<!doctype html>", encoding="utf-8")
    monkeypatch.setenv("DAIL_FRONTEND_DIST", str(tmp_path))
    with TestClient(create_app(load_model_on_start=False)) as client:
        part = client.get("/assets/clip-abc.mp4", headers={"Range": "bytes=10-19"})
        assert part.status_code == 206 and part.content == bytes(range(10, 20))
        assert "immutable" in part.headers["cache-control"]
        assert "cache-control" not in client.get("/assets/missing.mp4").headers
        assert "immutable" not in client.get("/").headers.get("cache-control", "")
