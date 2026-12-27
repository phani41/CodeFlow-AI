from __future__ import annotations

from dataclasses import dataclass
import json
import os
from typing import Any
from urllib.parse import urlparse
import urllib.error
import urllib.request

PLACEHOLDER_KEYS = {"", "ollama", "none", "null", "placeholder", "changeme"}


def is_placeholder_key(value: str) -> bool:
    normalized = value.strip().lower()
    return (
        normalized in PLACEHOLDER_KEYS
        or normalized.startswith("replace-with")
        or normalized.startswith("your-")
    )


def _int_env(name: str, default: int, minimum: int, maximum: int) -> int:
    raw = (os.getenv(name) or "").strip()
    if not raw:
        return default
    try:
        return max(minimum, min(maximum, int(raw)))
    except ValueError:
        return default


def _float_env(name: str, default: float, minimum: float, maximum: float) -> float:
    raw = (os.getenv(name) or "").strip()
    if not raw:
        return default
    try:
        return max(minimum, min(maximum, float(raw)))
    except ValueError:
        return default


@dataclass(frozen=True)
class ChatConfig:
    provider: str  # "ollama" | "openai" | "openai_compatible" | "local_fallback" | "invalid"
    configured: bool
    api_key: str | None
    base_url: str | None
    model: str
    timeout_seconds: float
    max_tokens: int
    max_retries: int
    config_error: str | None = None


@dataclass(frozen=True)
class EmbeddingConfig:
    provider: str  # "hash" | "openai" | "ollama" | "invalid"
    api_key: str | None
    base_url: str | None
    model: str
    dimensions: int
    config_error: str | None = None

    @property
    def signature(self) -> str:
        return f"{self.provider}:{self.model}:{self.dimensions}"


_DEFAULT_EMBEDDING_DIMS = {
    "text-embedding-3-small": 1536,
    "text-embedding-3-large": 3072,
    "text-embedding-ada-002": 1536,
    "nomic-embed-text": 768,
    "mxbai-embed-large": 1024,
    "all-minilm": 384,
}


def get_chat_config() -> ChatConfig:
    explicit_provider = (os.getenv("LLM_PROVIDER") or "").strip().lower()
    raw_key = (os.getenv("LLM_API_KEY") or os.getenv("OPENAI_API_KEY") or "").strip()
    raw_base_url = (os.getenv("LLM_BASE_URL") or os.getenv("OPENAI_BASE_URL") or "").strip()
    base_url = raw_base_url.rstrip("/") or None
    timeout_seconds = _float_env("LLM_TIMEOUT_SECONDS", 120.0, 5.0, 300.0)
    default_max_tok = 420
    max_tokens = _int_env("LLM_MAX_TOKENS", default_max_tok, 64, 4096)

    if explicit_provider == "local_fallback":
        return ChatConfig(
            provider="local_fallback",
            configured=False,
            api_key=None,
            base_url=None,
            model="local-deterministic-fallback",
            timeout_seconds=timeout_seconds,
            max_tokens=max_tokens,
            max_retries=0,
        )

    if base_url:
        parsed = urlparse(base_url)
        is_ollama = (
            explicit_provider == "ollama"
            or parsed.port == 11434
            or raw_key.lower() == "ollama"
            or "ollama" in (parsed.hostname or "").lower()
        )
        provider = "ollama" if is_ollama else (explicit_provider or "openai_compatible")
        default_model = "llama3.2:3b" if provider == "ollama" else "gpt-4o-mini"
        model = (os.getenv("LLM_MODEL") or os.getenv("OPENAI_MODEL") or "").strip() or default_model
        retries = _int_env("LLM_MAX_RETRIES", 0 if provider == "ollama" else 1, 0, 3)
        api_key = raw_key if raw_key else "ollama"
        if not (os.getenv("LLM_MAX_TOKENS") or "").strip():
            max_tokens = 420 if provider == "ollama" else 600
        return ChatConfig(
            provider=provider,
            configured=True,
            api_key=api_key,
            base_url=base_url,
            model=model,
            timeout_seconds=timeout_seconds,
            max_tokens=max_tokens,
            max_retries=retries,
        )

    if explicit_provider == "ollama":
        return ChatConfig(
            provider="invalid",
            configured=False,
            api_key=None,
            base_url=None,
            model=(os.getenv("LLM_MODEL") or os.getenv("OPENAI_MODEL") or "llama3.2:3b").strip(),
            timeout_seconds=timeout_seconds,
            max_tokens=max_tokens,
            max_retries=0,
            config_error="LLM_PROVIDER=ollama requires LLM_BASE_URL or OPENAI_BASE_URL (for example http://127.0.0.1:11434/v1).",
        )

    model = (os.getenv("LLM_MODEL") or os.getenv("OPENAI_MODEL") or "").strip() or "gpt-4o-mini"
    retries = _int_env("LLM_MAX_RETRIES", 1, 0, 3)
    if raw_key:
        if is_placeholder_key(raw_key):
            return ChatConfig(
                provider="invalid",
                configured=False,
                api_key=None,
                base_url=None,
                model=model,
                timeout_seconds=timeout_seconds,
                max_tokens=max_tokens,
                max_retries=retries,
                config_error="Chat API key is set to a placeholder (e.g. 'ollama') without LLM_BASE_URL/OPENAI_BASE_URL configured.",
            )
        return ChatConfig(
            provider="openai",
            configured=True,
            api_key=raw_key,
            base_url=None,
            model=model,
            timeout_seconds=timeout_seconds,
            max_tokens=max_tokens,
            max_retries=retries,
        )

    if explicit_provider == "openai":
        return ChatConfig(
            provider="invalid",
            configured=False,
            api_key=None,
            base_url=None,
            model=model,
            timeout_seconds=timeout_seconds,
            max_tokens=max_tokens,
            max_retries=retries,
            config_error="LLM_PROVIDER=openai requires LLM_API_KEY or OPENAI_API_KEY.",
        )

    return ChatConfig(
        provider="local_fallback",
        configured=False,
        api_key=None,
        base_url=None,
        model="local-deterministic-fallback",
        timeout_seconds=timeout_seconds,
        max_tokens=max_tokens,
        max_retries=0,
    )


def get_embedding_config() -> EmbeddingConfig:
    """
    Resolve embedding configuration completely independently of chat LLM credentials
    so placeholder keys like OPENAI_API_KEY=ollama are never sent to OpenAI embeddings.
    """
    explicit = (os.getenv("EMBEDDING_PROVIDER") or "auto").strip().lower()
    embed_key = (os.getenv("EMBEDDING_API_KEY") or "").strip()
    embed_base = (os.getenv("EMBEDDING_BASE_URL") or "").strip().rstrip("/") or None
    embed_model = (os.getenv("EMBEDDING_MODEL") or os.getenv("OPENAI_EMBEDDING_MODEL") or "").strip()

    if explicit == "auto":
        if embed_base:
            explicit = "ollama"
        elif embed_key and not is_placeholder_key(embed_key):
            explicit = "openai"
        else:
            explicit = "hash"

    if explicit == "hash":
        return EmbeddingConfig(
            provider="hash",
            api_key=None,
            base_url=None,
            model="deterministic-hash-384",
            dimensions=384,
        )

    if explicit == "ollama":
        if not embed_base:
            return EmbeddingConfig(
                provider="invalid",
                api_key=None,
                base_url=None,
                model=embed_model or "nomic-embed-text",
                dimensions=0,
                config_error="EMBEDDING_PROVIDER=ollama requires EMBEDDING_BASE_URL (for example http://127.0.0.1:11434/v1).",
            )
        model_name = embed_model or "nomic-embed-text"
        default_dim = _DEFAULT_EMBEDDING_DIMS.get(model_name.split(":")[0], 768)
        dims = _int_env("EMBEDDING_DIMENSIONS", default_dim, 64, 4096)
        return EmbeddingConfig(
            provider="ollama",
            api_key=embed_key or "ollama",
            base_url=embed_base,
            model=model_name,
            dimensions=dims,
        )

    if explicit == "openai":
        cloud_candidate = embed_key
        if not cloud_candidate:
            raw_openai = (os.getenv("OPENAI_API_KEY") or "").strip()
            has_chat_base_url = bool((os.getenv("OPENAI_BASE_URL") or os.getenv("LLM_BASE_URL") or "").strip())
            if raw_openai and not is_placeholder_key(raw_openai) and not has_chat_base_url:
                cloud_candidate = raw_openai
        if not cloud_candidate or is_placeholder_key(cloud_candidate):
            return EmbeddingConfig(
                provider="invalid",
                api_key=None,
                base_url=None,
                model=embed_model or "text-embedding-3-small",
                dimensions=0,
                config_error="EMBEDDING_PROVIDER=openai requires a valid non-placeholder EMBEDDING_API_KEY (placeholder keys like 'ollama' are rejected).",
            )
        model_name = embed_model or "text-embedding-3-small"
        default_dim = _DEFAULT_EMBEDDING_DIMS.get(model_name, 1536)
        dims = _int_env("EMBEDDING_DIMENSIONS", default_dim, 64, 4096)
        return EmbeddingConfig(
            provider="openai",
            api_key=cloud_candidate,
            base_url=embed_base,
            model=model_name,
            dimensions=dims,
        )

    return EmbeddingConfig(
        provider="invalid",
        api_key=None,
        base_url=None,
        model=embed_model or "unknown",
        dimensions=0,
        config_error=f"Unsupported EMBEDDING_PROVIDER '{explicit}'. Use auto, hash, ollama, or openai.",
    )


def _base_ollama_root(base_url: str) -> str:
    stripped = base_url.rstrip("/")
    return stripped[:-3] if stripped.endswith("/v1") else stripped


def probe_chat_model(chat: ChatConfig, timeout: float = 2.5) -> dict[str, Any]:
    """Verify whether the configured chat endpoint and target model are actually available."""
    if chat.provider == "local_fallback":
        return {
            "reachable": True,
            "modelAvailable": True,
            "mode": "local_fallback",
            "note": "No remote LLM configured; deterministic fallback active.",
        }
    if chat.provider == "invalid" or chat.config_error:
        return {
            "reachable": False,
            "modelAvailable": False,
            "error": chat.config_error or "Invalid LLM configuration.",
        }

    if chat.provider == "ollama" and chat.base_url:
        tags_url = f"{_base_ollama_root(chat.base_url)}/api/tags"
        try:
            req = urllib.request.Request(tags_url, method="GET")
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                body = json.loads(resp.read().decode("utf-8"))
            names = [
                str(item.get("name") or item.get("model") or "")
                for item in body.get("models", [])
                if isinstance(item, dict)
            ]
            target = chat.model
            matched = target in names or any(name.split(":")[0] == target and ":" not in target for name in names)
            return {
                "reachable": True,
                "modelAvailable": matched,
                "availableModels": names[:20],
                "error": None if matched else f"Model '{target}' is not installed in Ollama ({', '.join(names) or 'no models found'}).",
            }
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, OSError) as err:
            return {
                "reachable": False,
                "modelAvailable": False,
                "error": f"Ollama endpoint unreachable at {tags_url}: {err}",
            }

    models_url = f"{(chat.base_url or 'https://api.openai.com/v1').rstrip('/')}/models"
    headers = {"accept": "application/json"}
    if chat.api_key:
        headers["authorization"] = f"Bearer {chat.api_key}"
    try:
        req = urllib.request.Request(models_url, headers=headers, method="GET")
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            body = json.loads(resp.read().decode("utf-8"))
        ids = [
            str(item.get("id") or "")
            for item in body.get("data", [])
            if isinstance(item, dict)
        ]
        matched = not ids or chat.model in ids
        return {
            "reachable": True,
            "modelAvailable": matched,
            "availableModels": ids[:20],
            "error": None if matched else f"Model '{chat.model}' not listed at {models_url}.",
        }
    except urllib.error.HTTPError as err:
        return {
            "reachable": True,
            "modelAvailable": False,
            "error": f"Model catalog check returned HTTP {err.code}.",
        }
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, OSError) as err:
        return {
            "reachable": False,
            "modelAvailable": False,
            "error": f"Model endpoint unreachable: {err}",
        }


def validate_ai_config() -> dict[str, Any]:
    chat = get_chat_config()
    embed_cfg = get_embedding_config()
    errors: list[str] = []
    warnings: list[str] = []

    if chat.config_error:
        errors.append(chat.config_error)
    if embed_cfg.config_error:
        errors.append(embed_cfg.config_error)

    app_env = (os.getenv("APP_ENV") or os.getenv("NODE_ENV") or "development").strip().lower()
    if app_env == "production":
        if not (os.getenv("AI_SERVICE_SECRET") or "").strip():
            errors.append("AI_SERVICE_SECRET must be set in production.")
        if chat.base_url and ("localhost" in chat.base_url or "127.0.0.1" in chat.base_url):
            warnings.append("LLM base URL points to localhost/127.0.0.1 while running in production mode.")
        cors_raw = os.getenv("AI_SERVICE_CORS_ORIGINS", "")
        if "localhost" in cors_raw or "127.0.0.1" in cors_raw:
            warnings.append("AI_SERVICE_CORS_ORIGINS contains localhost/127.0.0.1 in production mode.")
    elif chat.base_url and "://localhost:" in chat.base_url:
        warnings.append("Using localhost instead of 127.0.0.1 in LLM base URL can add IPv6 resolution latency on Windows.")

    return {
        "valid": len(errors) == 0,
        "errors": errors,
        "warnings": warnings,
        "chat": chat,
        "embedding": embed_cfg,
    }
