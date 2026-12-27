from contextlib import asynccontextmanager
import os
from pathlib import Path
import sys
import threading
from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

load_dotenv(Path(__file__).resolve().parents[2] / ".env")
load_dotenv(Path(__file__).resolve().parents[1] / ".env", override=False)

from .config import probe_chat_model, validate_ai_config
from .graph import SUPPORTED_TASKS, invoke
from .retrieval import inspect_retrieval_status, warmup_retrieval


def _should_preload_on_startup() -> bool:
    if os.getenv("AI_SKIP_WARMUP", "").strip().lower() in {"1", "true", "yes"}:
        return False
    if "unittest" in sys.modules or "pytest" in sys.modules:
        return False
    return True


def _run_background_warmup() -> None:
    try:
        warmup_retrieval()
    except Exception:
        pass


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if _should_preload_on_startup():
        # Run Chroma preload in a background daemon thread so /health binds immediately for orchestrator probes
        threading.Thread(target=_run_background_warmup, daemon=True).start()
    yield


app = FastAPI(
    title="CodeFlow AI Agent Service",
    version="1.1.0",
    description="LangGraph routed learning agents and Chroma retrieval",
    lifespan=lifespan,
)

origins = [
    origin.strip()
    for origin in os.getenv("AI_SERVICE_CORS_ORIGINS", "http://localhost:4000").split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["POST", "GET"],
    allow_headers=["content-type", "x-service-key"],
)


class InvokeRequest(BaseModel):
    task: str = Field(min_length=1, max_length=80)
    user_id: str = Field(min_length=1, max_length=128)
    payload: dict = Field(default_factory=dict)
    conversation: list[dict] = Field(default_factory=list)


def _classify_agent_failure(errors: list[str]) -> tuple[int, str]:
    joined = " | ".join(errors)
    lowered = joined.lower()
    if "timed out" in lowered or "timeout" in lowered:
        return 504, f"LLM request timed out: {joined}"
    if (
        "connection" in lowered
        or "refused" in lowered
        or "not found" in lowered
        or "unavailable" in lowered
        or "model" in lowered
        or "embedding" in lowered
        or "placeholder" in lowered
    ):
        return 503, f"AI model or embedding provider unavailable: {joined}"
    return 502, f"Agent orchestration failed: {joined}"


@app.get("/health")
def health(
    checkModel: bool = Query(default=False),
    strict: bool = Query(default=False),
):
    validation = validate_ai_config()
    chat = validation["chat"]
    probe = probe_chat_model(chat) if checkModel else None
    retrieval_status = inspect_retrieval_status() if checkModel else {
        "collection": (os.getenv("CHROMA_COLLECTION") or "javascript_learning").strip() or "javascript_learning",
        "provider": validation["embedding"].provider,
        "model": validation["embedding"].model,
        "dimensions": validation["embedding"].dimensions,
        "compatible": validation["embedding"].config_error is None,
        "error": validation["embedding"].config_error,
    }

    if probe is not None:
        model_available = probe.get("modelAvailable")
        llm_status = "available" if model_available else "unavailable"
    elif chat.provider == "local_fallback":
        model_available = True
        llm_status = "local_fallback"
    elif chat.config_error:
        model_available = False
        llm_status = "invalid"
    else:
        model_available = None
        llm_status = "configured_unprobed"

    body = {
        "status": "ok",
        "serviceAvailable": True,
        "orchestrator": "langgraph",
        "configValid": bool(validation["valid"] and retrieval_status.get("compatible", False)),
        "configErrors": validation["errors"],
        "configWarnings": validation["warnings"],
        "llm": {
            "configured": chat.configured,
            "provider": chat.provider,
            "model": chat.model,
            "baseUrl": chat.base_url,
            "timeoutSeconds": chat.timeout_seconds,
            "maxTokens": chat.max_tokens,
            "status": llm_status,
            "modelAvailable": model_available,
            **(probe or {}),
        },
        "retrieval": retrieval_status,
    }

    if strict and (not body["configValid"] or model_available is False):
        raise HTTPException(status_code=503, detail=body)
    return body


@app.post("/invoke")
def invoke_agent(request: InvokeRequest, x_service_key: str = Header(default="")):
    secret = os.getenv("AI_SERVICE_SECRET", "")
    if not secret or x_service_key != secret:
        raise HTTPException(status_code=401, detail="Invalid service credentials")
    if request.task not in SUPPORTED_TASKS:
        raise HTTPException(status_code=400, detail=f"Unsupported AI task '{request.task}'")
    if len(str(request.payload)) > 100_000:
        raise HTTPException(status_code=413, detail="Request payload is too large")

    validation = validate_ai_config()
    if not validation["valid"]:
        raise HTTPException(status_code=503, detail="; ".join(validation["errors"]))

    try:
        result = invoke(request.task, request.payload, request.user_id, request.conversation)
    except HTTPException:
        raise
    except Exception as error:
        status_code, detail = _classify_agent_failure([str(error)])
        raise HTTPException(status_code=status_code, detail=detail) from error

    errors = result.get("errors") or []
    invoked = result.get("agents_invoked") or []
    if errors and (not invoked or any(str(e).startswith("retrieval:") for e in errors)):
        status_code, detail = _classify_agent_failure([str(e) for e in errors])
        raise HTTPException(status_code=status_code, detail=detail)
    return result
