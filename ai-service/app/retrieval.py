from functools import lru_cache
import hashlib
import json
import math
import os
import re
from pathlib import Path
from typing import Any

DIMENSIONS = 384
ROOT = Path(__file__).resolve().parents[1]
KNOWLEDGE = ROOT / "knowledge"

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

def _collection():
    os.environ.setdefault("ANONYMIZED_TELEMETRY", "False")
    import chromadb
    path = os.getenv("CHROMA_PATH", str(ROOT / "chroma_data"))
    telemetry = "app.telemetry.NoOpProductTelemetry"
    settings = chromadb.config.Settings(
        anonymized_telemetry=False,
        chroma_product_telemetry_impl=telemetry,
        chroma_telemetry_impl=telemetry,
    )
    client = chromadb.PersistentClient(path=path, settings=settings)
    return client.get_or_create_collection("javascript_learning", metadata={"hnsw:space": "cosine"})

@lru_cache(maxsize=2)
def _openai_embeddings(api_key: str, model_name: str):
    from langchain_openai import OpenAIEmbeddings
    return OpenAIEmbeddings(model=model_name, api_key=api_key)

def _embed_documents_or_query(items: list[str] | str, key: str) -> list[list[float]] | list[float]:
    client = _openai_embeddings(key, os.getenv("OPENAI_EMBEDDING_MODEL", "text-embedding-3-small"))
    return client.embed_documents(items) if isinstance(items, list) else client.embed_query(items)

def ingest_documents() -> int:
    collection = _collection()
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
        key = os.getenv("OPENAI_API_KEY")
        if key:
            embeddings = _embed_documents_or_query(documents, key)
        else:
            embeddings = [embed(item) for item in documents]
        collection.upsert(ids=ids, documents=documents, metadatas=metadatas, embeddings=embeddings)
    return len(documents)

def retrieve(query: str, count: int = 4) -> list[dict[str, str]]:
    if not query.strip():
        return []
    try:
        collection = _collection()
        if collection.count() == 0:
            ingest_documents()
        key = os.getenv("OPENAI_API_KEY")
        if key:
            vector = _embed_documents_or_query(query, key)
        else:
            vector = embed(query)
        candidate_count = min(max(count * 8, count), collection.count())
        result: dict[str, Any] = collection.query(query_embeddings=[vector], n_results=candidate_count, include=["documents", "metadatas", "distances"])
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
    except Exception:
        # A clear empty retrieval is safer than inventing source references when Chroma is unavailable.
        return []
