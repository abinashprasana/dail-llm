"""FastAPI application and single-origin frontend host."""

from __future__ import annotations

import json
import logging
import os
import sqlite3
import time
import uuid
from contextlib import asynccontextmanager
from pathlib import Path

import anyio
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from dail_llm import __version__
from dail_llm.api.runtime import BusyError, InferenceGate, RateLimiter
from dail_llm.api.schemas import (
    AttentionRequest,
    AttentionResponse,
    GenerateRequest,
    GenerateResponse,
    HealthResponse,
    PredictRequest,
    PredictResponse,
    QARequest,
    ResearchInspectRequest,
)
from dail_llm.api.service import ModelService, PromptValidationError
from dail_llm.config import (
    DEVICE,
    MAX_CONCURRENT_INFERENCE,
    MAX_QUEUED_INFERENCE,
    PLOTS_DIR,
    PREDICT_RATE_LIMIT_REQUESTS,
    PROJECT_ROOT,
    RATE_LIMIT_REQUESTS,
    RATE_LIMIT_WINDOW_SECONDS,
)


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "time": self.formatTime(record, "%Y-%m-%dT%H:%M:%S%z"),
            "level": record.levelname.lower(),
            "message": record.getMessage(),
        }
        for key in ("request_id", "method", "path", "status", "elapsed_ms"):
            if hasattr(record, key):
                payload[key] = getattr(record, key)
        return json.dumps(payload, ensure_ascii=False)


SITE_CSP = (
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; "
    "script-src 'self'; connect-src 'self' http://localhost:8000; "
    "font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
)
# FastAPI's Swagger page loads its assets from a CDN and starts from an inline script.
DOCS_CSP = (
    "default-src 'self'; img-src 'self' data: https://fastapi.tiangolo.com; "
    "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; "
    "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; "
    "object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
)

logger = logging.getLogger("dail_llm.api")
if not logger.handlers:
    handler = logging.StreamHandler()
    handler.setFormatter(JsonFormatter())
    logger.addHandler(handler)
logger.setLevel(logging.INFO)
logger.propagate = False


def _client_key(request: Request) -> str:
    # The ASGI server resolves headers only from its configured trusted proxies.
    # Reading a raw forwarded header here lets a client rotate rate-limit keys.
    return request.client.host if request.client else "unknown"


def create_app(load_model_on_start: bool = True) -> FastAPI:
    frontend_dist = Path(
        os.getenv("DAIL_FRONTEND_DIST", str(PROJECT_ROOT / "frontend" / "dist"))
    ).resolve()
    public_research = Path(
        os.getenv("DAIL_RESEARCH_PUBLIC", str(frontend_dist / "research-data" / "pilot"))
    )

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.model_service = None
        app.state.model_error = None
        app.state.research_reader = None
        app.state.qa_retriever = None
        app.state.research_release = None
        app.state.research_reason = (
            "Recorded examples are available. Live inspection is not enabled."
        )
        if load_model_on_start:
            try:
                app.state.model_service = await anyio.to_thread.run_sync(ModelService)
                logger.info("model_loaded")
            except Exception:  # Keep health endpoint available on failure.
                app.state.model_error = "The model could not be loaded."
                logger.exception("model_load_failed")
        qa_index = Path(os.getenv("DAIL_QA_INDEX", str(PROJECT_ROOT / "data" /
                                                      "oireachtas" / "passages.sqlite")))
        try:
            if os.getenv("DAIL_D1_DATABASES"):
                from dail_llm.qa.index import D1Retriever

                databases = {int(year): database_id for year, database_id in
                             json.loads(os.environ["DAIL_D1_DATABASES"]).items()}
                coverage = json.loads(os.environ["DAIL_QA_COVERAGE"])
                app.state.qa_retriever = D1Retriever(databases, coverage)
            elif qa_index.exists():
                from dail_llm.qa.index import SQLiteRetriever

                retriever = SQLiteRetriever(qa_index)
                if retriever.coverage()["passages"]:
                    app.state.qa_retriever = retriever
                else:
                    logger.warning("qa_index_empty")
        except Exception:  # A bad index must not take the other pages down.
            logger.exception("qa_index_unavailable")
        try:
            summary = json.loads((public_research / "summary.json").read_text(encoding="utf-8"))
            app.state.research_release = summary["release_id"]
            if os.getenv("DAIL_RESEARCH_RUN"):
                from dail_llm.research.publication import ResearchReader

                reader = await anyio.to_thread.run_sync(
                    ResearchReader, Path(os.environ["DAIL_RESEARCH_RUN"]), summary["seed"]
                )
                if reader.release_id != summary["release_id"]:
                    raise ValueError("Public and private research releases differ")
                app.state.research_reader = reader
                app.state.research_reason = (
                    "Live inspection uses the published research checkpoint."
                )
        except Exception:
            app.state.research_reason = "Live research artifacts are unavailable or incompatible."
            logger.warning("research_unavailable")
        yield

    app = FastAPI(
        title="Dáil LLM API",
        version=__version__,
        docs_url="/api/docs",
        redoc_url=None,
        openapi_url="/api/openapi.json",
        lifespan=lifespan,
    )
    app.state.gate = InferenceGate(MAX_CONCURRENT_INFERENCE, MAX_QUEUED_INFERENCE)
    app.state.rate_limiter = RateLimiter(RATE_LIMIT_REQUESTS, RATE_LIMIT_WINDOW_SECONDS)
    # One forward pass per request, sent while a visitor types: a separate allowance
    # keeps it from using up the one for generation.
    app.state.predict_limiter = RateLimiter(
        PREDICT_RATE_LIMIT_REQUESTS, RATE_LIMIT_WINDOW_SECONDS
    )
    app.state.qa_daily_limiter = RateLimiter(
        int(os.getenv("DAIL_QA_DAILY_REQUESTS", "100")), 24 * 60 * 60
    )

    cors_origins = [
        origin.strip()
        for origin in os.getenv("DAIL_CORS_ORIGINS", "http://localhost:5173").split(",")
        if origin.strip()
    ]
    app.add_middleware(
        CORSMiddleware,
        allow_origins=cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type", "X-Request-ID"],
    )

    @app.middleware("http")
    async def request_context(request: Request, call_next):
        request_id = request.headers.get("x-request-id", str(uuid.uuid4()))[:128]
        started = time.perf_counter()
        try:
            response = await call_next(request)
        except Exception:
            logger.exception("request_failed", extra={"request_id": request_id})
            raise
        elapsed_ms = round((time.perf_counter() - started) * 1000)
        response.headers["X-Request-ID"] = request_id
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
        response.headers["Content-Security-Policy"] = (
            DOCS_CSP if request.url.path == "/api/docs" else SITE_CSP
        )
        if request.url.path.startswith("/assets/") and response.status_code in (200, 206, 304):
            # Vite puts a content hash in these names, so a changed file has a new URL.
            response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
        logger.info(
            "request",
            extra={
                "request_id": request_id,
                "method": request.method,
                "path": request.url.path,
                "status": response.status_code,
                "elapsed_ms": elapsed_ms,
            },
        )
        return response

    def service(request: Request) -> ModelService:
        model_service = getattr(request.app.state, "model_service", None)
        if model_service is None:
            raise HTTPException(
                status_code=503,
                detail=getattr(request.app.state, "model_error", None) or "Model is not ready.",
            )
        return model_service

    async def enforce_rate_limit(request: Request, limiter: RateLimiter | None = None) -> None:
        limiter = limiter or request.app.state.rate_limiter
        allowed, retry_after = await limiter.allow(_client_key(request))
        if not allowed:
            raise HTTPException(
                status_code=429,
                detail="Request limit reached. Try again shortly.",
                headers={"Retry-After": str(retry_after)},
            )

    @app.get("/api/v1/health", response_model=HealthResponse)
    async def health(request: Request):
        model_service = getattr(request.app.state, "model_service", None)
        error = getattr(request.app.state, "model_error", None)
        return {
            "status": "ready" if model_service is not None else "degraded",
            "version": __version__,
            "model_loaded": model_service is not None,
            "device": str(model_service.wrapper.device) if model_service else DEVICE,
            "error": error,
        }

    @app.get("/api/v1/model")
    async def model_metadata(request: Request):
        return service(request).metadata()

    @app.get("/api/v1/evaluation")
    async def evaluation(request: Request):
        try:
            return service(request).evaluation()
        except FileNotFoundError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc

    @app.post("/api/v1/generate", response_model=GenerateResponse)
    async def generate(payload: GenerateRequest, request: Request):
        await enforce_rate_limit(request)
        try:
            async with request.app.state.gate.slot():
                return await anyio.to_thread.run_sync(
                    service(request).generate,
                    payload.prompt,
                    payload.max_new_tokens,
                    payload.temperature,
                )
        except BusyError as exc:
            raise HTTPException(
                status_code=429,
                detail=str(exc),
                headers={"Retry-After": "3"},
            ) from exc
        except PromptValidationError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc

    @app.post("/api/v1/attention", response_model=AttentionResponse)
    async def attention(payload: AttentionRequest, request: Request):
        await enforce_rate_limit(request)
        try:
            async with request.app.state.gate.slot():
                return await anyio.to_thread.run_sync(
                    service(request).attention,
                    payload.prompt,
                    payload.layer,
                    payload.head,
                )
        except BusyError as exc:
            raise HTTPException(
                status_code=429,
                detail=str(exc),
                headers={"Retry-After": "3"},
            ) from exc
        except PromptValidationError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc

    @app.post("/api/v1/predict", response_model=PredictResponse)
    async def predict(payload: PredictRequest, request: Request):
        await enforce_rate_limit(request, request.app.state.predict_limiter)
        try:
            async with request.app.state.gate.slot():
                return await anyio.to_thread.run_sync(service(request).predict, payload.prompt)
        except BusyError as exc:
            raise HTTPException(429, str(exc), headers={"Retry-After": "3"}) from exc
        except PromptValidationError as exc:
            raise HTTPException(422, str(exc)) from exc

    @app.get("/api/v1/research/capabilities")
    async def research_capabilities(request: Request):
        return {
            "release_id": getattr(request.app.state, "research_release", None),
            "live": getattr(request.app.state, "research_reader", None) is not None,
            "reason": getattr(
                request.app.state, "research_reason", "Live inspection is unavailable."
            ),
            "policies": ["uniform", "speech_balanced", "context_diverse"],
        }

    @app.get("/api/v1/qa/capabilities")
    async def qa_capabilities(request: Request):
        retriever = request.app.state.qa_retriever
        return {"available": retriever is not None,
                "generation_configured": bool(os.getenv("CLOUDFLARE_ACCOUNT_ID")
                                              and os.getenv("CLOUDFLARE_API_TOKEN")),
                "coverage": retriever.coverage() if retriever else None}

    @app.post("/api/v1/qa/ask")
    async def qa_ask(payload: QARequest, request: Request):
        await enforce_rate_limit(request)
        retriever = request.app.state.qa_retriever
        if retriever is None:
            raise HTTPException(503, "The current-debates index is unavailable.")
        allowed, retry_after = await request.app.state.qa_daily_limiter.allow("qa-global")
        if not allowed:
            raise HTTPException(429, "Daily Q&A limit reached.",
                                headers={"Retry-After": str(retry_after)})
        from dail_llm.qa.answer import ask

        try:
            async with request.app.state.gate.slot():
                return await anyio.to_thread.run_sync(
                    ask, payload.question, retriever, payload.start_date, payload.end_date
                )
        except BusyError as exc:
            raise HTTPException(429, str(exc), headers={"Retry-After": "3"}) from exc
        except ValueError as exc:
            raise HTTPException(422, str(exc)) from exc
        except (RuntimeError, OSError, sqlite3.Error) as exc:
            logger.warning("qa_backend_unavailable: %s", exc)
            raise HTTPException(503, "Debate search is temporarily unavailable.") from exc

    @app.post("/api/v1/research/inspect")
    async def research_inspect(payload: ResearchInspectRequest, request: Request):
        await enforce_rate_limit(request)
        reader = getattr(request.app.state, "research_reader", None)
        if reader is None:
            raise HTTPException(
                503, "Live inspection is unavailable. Recorded examples still work."
            )
        if payload.release_id != reader.release_id:
            raise HTTPException(409, "The research release changed. Reload the page.")
        try:
            async with request.app.state.gate.slot():
                return await anyio.to_thread.run_sync(
                    reader.inspect, payload.prefix, payload.policy, payload.excluded_speech
                )
        except BusyError as exc:
            raise HTTPException(429, str(exc), headers={"Retry-After": "3"}) from exc
        except ValueError as exc:
            raise HTTPException(422, str(exc)) from exc

    @app.get("/research", include_in_schema=False)
    @app.get("/research/", include_in_schema=False)
    async def research_page():
        index = frontend_dist / "index.html"
        if not index.exists():
            raise HTTPException(404, "Frontend has not been built.")
        return FileResponse(index)

    if PLOTS_DIR.exists():
        app.mount("/research", StaticFiles(directory=PLOTS_DIR), name="research")
    if (frontend_dist / "assets").exists():
        app.mount("/assets", StaticFiles(directory=frontend_dist / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    async def frontend(path: str):
        if path == "api" or path.startswith("api/"):
            raise HTTPException(404, "Unknown API endpoint.")
        candidate = frontend_dist / path
        if path and candidate.is_file() and frontend_dist in candidate.resolve().parents:
            return FileResponse(candidate)
        index = frontend_dist / "index.html"
        if index.exists():
            return FileResponse(index)
        return JSONResponse(
            {"detail": "Frontend has not been built. Use the Vite development server."},
            status_code=404,
        )

    return app


app = create_app()


def run() -> None:
    import uvicorn

    uvicorn.run(
        "dail_llm.api.app:app",
        host="0.0.0.0",
        port=int(os.getenv("PORT", "8000")),
        workers=1,
    )


if __name__ == "__main__":
    run()
