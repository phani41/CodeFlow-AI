import hashlib
import json
import math
import os
from pathlib import Path
import re
import threading
from typing import Any
import urllib.error
import urllib.request

from .config import EmbeddingConfig, get_embedding_config

DIMENSIONS = 384
ROOT = Path(__file__).resolve().parents[1]
KNOWLEDGE = ROOT / "knowledge"
DEFAULT_COLLECTION = "javascript_learning"
_CHROMA_INIT_LOCK = threading.Lock()


class EmbeddingCompatibilityError(RuntimeError):
    """Raised when an existing Chroma collection conflicts with the configured embedder."""


def embed(text: str) -> list[float]:
    """Small deterministic feature-hash embedding for credential-free development retrieval."""
    values = [0.0] * DIMENSIONS
    tokens = re.findall(r"[a-zA-Z_$][\w$]*|\d+|[^\s]", text.lower())
    for token in tokens:
        digest = hashlib.blake2b(token.encode(), digest_size=8).digest()
        slot = int.from_bytes(digest[:4], "little") % DIMENSIONS
        sign = 1.0 if digest[4] % 2 == 0 else -1.0
        values[slot] += sign
    norm = math.sqrt(sum(value * value for value in values)) or 1.0
    return [value / norm for value in values]


def _chunks(text: str, size: int = 900, overlap: int = 100) -> list[str]:
    normalized = re.sub(r"\s+", " ", text).strip()
    if not normalized:
        return []
    parts: list[str] = []
    start = 0
    while start < len(normalized):
        end = min(start + size, len(normalized))
        if end < len(normalized):
            boundary = normalized.rfind(". ", start, end)
            if boundary > start + size // 2:
                end = boundary + 1
        parts.append(normalized[start:end])
        if end >= len(normalized):
            break
        start = max(end - overlap, start + 1)
    return parts


def _collection_name() -> str:
    return (os.getenv("CHROMA_COLLECTION") or DEFAULT_COLLECTION).strip() or DEFAULT_COLLECTION


def _chroma_client():
    os.environ.setdefault("ANONYMIZED_TELEMETRY", "False")
    with _CHROMA_INIT_LOCK:
        import chromadb

        path = os.getenv("CHROMA_PATH", str(ROOT / "chroma_data"))
        telemetry = "app.telemetry.NoOpProductTelemetry"
        settings = chromadb.config.Settings(
            anonymized_telemetry=False,
            chroma_product_telemetry_impl=telemetry,
            chroma_telemetry_impl=telemetry,
        )
        return chromadb.PersistentClient(path=path, settings=settings)


def _collection(create_if_missing: bool = True):
    client = _chroma_client()
    name = _collection_name()
    embed_cfg = get_embedding_config()
    metadata = {
        "hnsw:space": "cosine",
        "embedding_signature": embed_cfg.signature,
        "embedding_provider": embed_cfg.provider,
        "embedding_model": embed_cfg.model,
        "embedding_dimensions": embed_cfg.dimensions,
    }
    if create_if_missing:
        return client.get_or_create_collection(name, metadata=metadata)
    return client.get_collection(name)


def _validate_collection_compatibility(collection: Any, embed_cfg: EmbeddingConfig) -> None:
    if embed_cfg.config_error:
        raise EmbeddingCompatibilityError(embed_cfg.config_error)

    count = collection.count()
    if count == 0:
        return

    metadata = dict(collection.metadata or {})
    existing_sig = metadata.get("embedding_signature")
    peek = collection.peek(limit=1)
    embeddings = peek.get("embeddings")
    stored_dim: int | None = None
    if embeddings is not None and len(embeddings) > 0:
        stored_dim = len(embeddings[0])

    if existing_sig:
        if existing_sig != embed_cfg.signature:
            raise EmbeddingCompatibilityError(
                f"Existing ChromaDB collection '{collection.name}' uses embedding '{existing_sig}', "
                f"which does not match active embedding '{embed_cfg.signature}'. "
                "Refusing to silently mix embedding spaces; run `python ai-service/ingest.py --reset` or change CHROMA_COLLECTION."
            )
    else:
        # Legacy collection without signature tag: only allow compatible hash vectors of identical dimension.
        if stored_dim is not None and stored_dim != embed_cfg.dimensions:
            raise EmbeddingCompatibilityError(
                f"Existing ChromaDB collection '{collection.name}' has {stored_dim}-dim vectors, "
                f"incompatible with '{embed_cfg.signature}' ({embed_cfg.dimensions}-dim). "
                "Run `python ai-service/ingest.py --reset`."
            )
        if embed_cfg.provider != "hash":
            raise EmbeddingCompatibilityError(
                f"Existing ChromaDB collection '{collection.name}' has untagged {stored_dim}-dim vectors. "
                f"Refusing to silently switch to '{embed_cfg.signature}'; run `python ai-service/ingest.py --reset`."
            )
        writable_meta = {
            k: v
            for k, v in metadata.items()
            if not str(k).startswith("hnsw:")
        }
        collection.modify(
            metadata={
                **writable_meta,
                "embedding_signature": embed_cfg.signature,
                "embedding_provider": embed_cfg.provider,
                "embedding_model": embed_cfg.model,
                "embedding_dimensions": embed_cfg.dimensions,
            }
        )
        return

    if stored_dim is not None and stored_dim != embed_cfg.dimensions:
        raise EmbeddingCompatibilityError(
            f"Existing ChromaDB collection '{collection.name}' stored {stored_dim}-dim vectors, "
            f"expected {embed_cfg.dimensions} for '{embed_cfg.signature}'."
        )


def _embed_remote(texts: list[str], embed_cfg: EmbeddingConfig) -> list[list[float]]:
    if not texts:
        return []
    base = (embed_cfg.base_url or "https://api.openai.com/v1").rstrip("/")
    url = f"{base}/embeddings"
    payload = {"model": embed_cfg.model, "input": texts}
    headers = {"content-type": "application/json"}
    if embed_cfg.api_key:
        headers["authorization"] = f"Bearer {embed_cfg.api_key}"
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers=headers,
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            body = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        detail = err.read().decode("utf-8", errors="ignore")[:240]
        raise EmbeddingCompatibilityError(
            f"Embedding request to '{embed_cfg.provider}' failed with HTTP {err.code}: {detail}"
        ) from err
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, OSError) as err:
        raise EmbeddingCompatibilityError(
            f"Embedding provider '{embed_cfg.provider}' unreachable at {url}: {err}"
        ) from err

    items = sorted(body.get("data", []), key=lambda item: item.get("index", 0))
    vectors = [item["embedding"] for item in items if isinstance(item, dict) and isinstance(item.get("embedding"), list)]
    if len(vectors) != len(texts):
        raise EmbeddingCompatibilityError(
            f"Embedding provider returned {len(vectors)} vectors for {len(texts)} inputs."
        )
    actual_dim = len(vectors[0])
    if actual_dim != embed_cfg.dimensions:
        raise EmbeddingCompatibilityError(
            f"Embedding model '{embed_cfg.model}' returned {actual_dim}-dim vectors, expected {embed_cfg.dimensions} (set EMBEDDING_DIMENSIONS={actual_dim})."
        )
    return vectors


def embed_texts(texts: list[str], embed_cfg: EmbeddingConfig | None = None) -> list[list[float]]:
    cfg = embed_cfg or get_embedding_config()
    if cfg.config_error:
        raise EmbeddingCompatibilityError(cfg.config_error)
    if cfg.provider == "hash":
        return [embed(item) for item in texts]
    return _embed_remote(texts, cfg)


def warmup_retrieval() -> dict[str, Any]:
    """Import ChromaDB cleanly once during server startup so the first user request stays fast."""
    return inspect_retrieval_status()


def inspect_retrieval_status() -> dict[str, Any]:
    embed_cfg = get_embedding_config()
    status: dict[str, Any] = {
        "collection": _collection_name(),
        "path": os.getenv("CHROMA_PATH", str(ROOT / "chroma_data")),
        "provider": embed_cfg.provider,
        "model": embed_cfg.model,
        "dimensions": embed_cfg.dimensions,
        "signature": embed_cfg.signature,
        "compatible": False,
        "documentCount": 0,
        "error": embed_cfg.config_error,
    }
    if embed_cfg.config_error:
        return status
    try:
        collection = _collection(create_if_missing=True)
        status["documentCount"] = collection.count()
        _validate_collection_compatibility(collection, embed_cfg)
        status["compatible"] = True
        status["error"] = None
    except Exception as err:
        status["compatible"] = False
        status["error"] = str(err)
    return status


def ingest_documents(reset: bool = False) -> int:
    embed_cfg = get_embedding_config()
    if embed_cfg.config_error:
        raise EmbeddingCompatibilityError(embed_cfg.config_error)

    client = _chroma_client()
    name = _collection_name()
    if reset:
        try:
            client.delete_collection(name)
        except Exception:
            pass

    collection = _collection(create_if_missing=True)
    if not reset:
        _validate_collection_compatibility(collection, embed_cfg)

    documents: list[str] = []
    ids: list[str] = []
    metadatas: list[dict[str, str]] = []
    shared_path = ROOT.parent / "knowledge" / "resources.json"
    if shared_path.exists():
        for item in json.loads(shared_path.read_text(encoding="utf-8")):
            text = f"{item['title']}\n{item['summary']}\n{item['detail']}\nExample: {item['example']}\nCommon mistake: {item['mistake']}"
            for index, chunk in enumerate(_chunks(text)):
                ids.append(f"shared-{item['id']}-{index}")
                documents.append(chunk)
                metadatas.append({"source": "knowledge/resources.json", "topic": item["topic"], "resource_id": item["id"]})
    for path in sorted(KNOWLEDGE.glob("*.md")):
        for index, chunk in enumerate(_chunks(path.read_text(encoding="utf-8"))):
            ids.append(f"{path.stem}-{index}")
            documents.append(chunk)
            metadatas.append({"source": path.name, "topic": path.stem})
    if documents:
        embeddings = embed_texts(documents, embed_cfg)
        collection.upsert(ids=ids, documents=documents, metadatas=metadatas, embeddings=embeddings)
        existing_meta = {
            k: v
            for k, v in (collection.metadata or {}).items()
            if not str(k).startswith("hnsw:")
        }
        collection.modify(
            metadata={
                **existing_meta,
                "embedding_signature": embed_cfg.signature,
                "embedding_provider": embed_cfg.provider,
                "embedding_model": embed_cfg.model,
                "embedding_dimensions": embed_cfg.dimensions,
            }
        )
    return len(documents)


def retrieve(query: str, count: int = 4) -> list[dict[str, str]]:
    if not query.strip():
        return []
    embed_cfg = get_embedding_config()
    if embed_cfg.config_error:
        raise EmbeddingCompatibilityError(embed_cfg.config_error)

    try:
        collection = _collection(create_if_missing=True)
        if collection.count() == 0:
            ingest_documents(reset=False)
        else:
            _validate_collection_compatibility(collection, embed_cfg)
        vector = embed_texts([query], embed_cfg)[0]
        candidate_count = min(max(count * 8, count), collection.count())
        if candidate_count <= 0:
            return []
        result: dict[str, Any] = collection.query(
            query_embeddings=[vector],
            n_results=candidate_count,
            include=["documents", "metadatas", "distances"],
        )
        docs = (result.get("documents") or [[]])[0]
        metadata = (result.get("metadatas") or [[]])[0]
        distances = (result.get("distances") or [[]])[0]
        query_tokens = {token for token in re.findall(r"[a-zA-Z_$][\w$]*", query.lower()) if len(token) > 2}
        ranked = []
        for text, meta, distance in zip(docs, metadata, distances):
            text_value = str(text)
            overlap = len(query_tokens.intersection(re.findall(r"[a-zA-Z_$][\w$]*", text_value.lower()))) / max(len(query_tokens), 1)
            vector_score = max(0.0, 1 - float(distance))
            ranked.append((0.7 * overlap + 0.3 * vector_score, text_value, meta or {}))
        ranked.sort(key=lambda item: item[0], reverse=True)
        selected = []
        seen = set()
        for score, text, meta in ranked:
            identity = (str(meta.get("source", "unknown")), str(meta.get("topic", "")))
            if identity in seen:
                continue
            seen.add(identity)
            selected.append({"text": text, "source": identity[0], "topic": identity[1], "score": f"{score:.2f}"})
            if len(selected) >= count:
                break
        return selected
    except EmbeddingCompatibilityError:
        raise
    except Exception:
        # A clear empty retrieval is safer than inventing source references when Chroma storage fails unexpectedly.
        return []
