from functools import lru_cache
import json
from typing import Any

from langchain_core.messages import HumanMessage, SystemMessage
from .config import get_chat_config
from .prompts import SYSTEM_PROMPTS
from .schemas import AgentOutput


@lru_cache(maxsize=4)
def _cached_chat_model(
    api_key: str,
    model_name: str,
    base_url: str | None,
    timeout_seconds: float,
    max_tokens: int,
    max_retries: int,
    use_json_format: bool,
):
    from langchain_openai import ChatOpenAI

    kwargs: dict[str, Any] = {}
    if use_json_format:
        kwargs["model_kwargs"] = {"response_format": {"type": "json_object"}}
    return ChatOpenAI(
        model=model_name,
        temperature=0.2,
        api_key=api_key,
        base_url=base_url,
        timeout=timeout_seconds,
        max_tokens=max_tokens,
        max_retries=max_retries,
        **kwargs,
    )


def _active_model_name() -> str:
    return get_chat_config().model


def _connect_base_url(base_url: str | None) -> str | None:
    if not base_url:
        return None
    if "://localhost:" in base_url or base_url.endswith("://localhost"):
        return base_url.replace("://localhost", "://127.0.0.1", 1)
    return base_url


def _model():
    cfg = get_chat_config()
    if cfg.config_error:
        raise RuntimeError(cfg.config_error)
    if not cfg.configured or cfg.provider == "local_fallback" or not cfg.api_key:
        return None
    use_json_format = cfg.provider in {"ollama", "openai"}
    return _cached_chat_model(
        cfg.api_key,
        cfg.model,
        _connect_base_url(cfg.base_url),
        cfg.timeout_seconds,
        cfg.max_tokens,
        cfg.max_retries,
        use_json_format,
    )


def _context_text(context: list[dict[str, str]]) -> str:
    return "\n".join(f"[{item['source']}] {item['text'][:320]}" for item in context[:3])


def _normalize_confidence(value: Any) -> float:
    try:
        numeric = float(value)
    except (TypeError, ValueError):
        return 0.5
    if 1.0 < numeric <= 10.0:
        numeric /= 10.0
    elif 10.0 < numeric <= 100.0:
        numeric /= 100.0
    return max(0.0, min(1.0, numeric))


def _parse_json_object(answer: str) -> dict[str, Any]:
    candidate = answer.strip()
    if candidate.startswith("```"):
        parts = candidate.split("\n", 1)
        if len(parts) == 2:
            candidate = parts[1].rsplit("```", 1)[0].strip()
    try:
        parsed = json.loads(candidate) if candidate.startswith("{") else {}
        return parsed if isinstance(parsed, dict) else {}
    except json.JSONDecodeError:
        # Handle slight truncation near max_tokens by extracting JSON string fields if present
        start = candidate.find("{")
        end = candidate.rfind("}")
        if start != -1 and end > start:
            try:
                parsed = json.loads(candidate[start : end + 1])
                return parsed if isinstance(parsed, dict) else {}
            except json.JSONDecodeError:
                pass
        return {}


def run_agent(
    name: str,
    payload: dict[str, Any],
    context: list[dict[str, str]],
    conversation: list[dict[str, Any]],
) -> AgentOutput:
    prompt = SYSTEM_PROMPTS[name]
    request = {
        "student_input": payload,
        "recent_conversation": conversation[-6:],
        "retrieved_knowledge": _context_text(context),
    }
    model = _model()
    if model:
        cfg = get_chat_config()
        messages = [
            SystemMessage(content=prompt),
            HumanMessage(content=json.dumps(request, ensure_ascii=False, default=str)),
        ]
        result = model.invoke(messages)
        answer = result.content if isinstance(result.content, str) else json.dumps(result.content, ensure_ascii=False)
        parsed = _parse_json_object(answer)
        evidence = (
            parsed.get("evidence")
            if isinstance(parsed.get("evidence"), list)
            else [str(item.get("kind", "trace event")) for item in payload.get("trace", [])[:8]]
        )
        confidence = _normalize_confidence(parsed.get("confidence", 0.65))
        return {
            "mode": "llm",
            "model_used": cfg.model,
            "explanation": str(parsed.get("explanation") or answer),
            "confidence": confidence,
            "evidence": [str(item)[:240] for item in evidence[:12]],
            "sources": [{"source": item["source"], "topic": item.get("topic", "")} for item in context],
            "suggestions": parsed.get("suggestions", []) if isinstance(parsed.get("suggestions"), list) else [],
            "tests": parsed.get("tests", []) if isinstance(parsed.get("tests"), list) else [],
            "concepts": parsed.get("concepts", []) if isinstance(parsed.get("concepts"), list) else [],
            "raw": answer,
        }

    sources = [{"source": item["source"], "topic": item.get("topic", "")} for item in context]
    code = str(payload.get("code", ""))
    language = str(payload.get("language") or "the active language")
    trace = payload.get("trace", [])
    if name == "test_generation":
        tests = [
            {"category": "normal", "label": "Nominal input", "input": [], "expected": "Review expected output against your program", "expectedVerified": False},
            {"category": "boundary", "label": "Boundary value", "input": [0], "expected": "Review expected output against your program", "expectedVerified": False},
            {"category": "edge", "label": "Empty or null input", "input": [None], "expected": "Review expected output against your program", "expectedVerified": False},
            {"category": "invalid", "label": "Invalid type input", "input": [""], "expected": "Review expected output against your program", "expectedVerified": False},
        ]
        return {
            "mode": "local_retrieval",
            "explanation": f"Created starter {language} test inputs. Expected outputs remain unverified until executed.",
            "tests": tests,
            "confidence": 0.42,
            "evidence": ["test categories requested"],
            "sources": sources,
        }
    if name == "execution_analysis":
        lines = [f"Step {item.get('step')}: {item.get('kind')} at line {item.get('line', '?')}" for item in trace[:12]]
        explanation = "The trace contains no instrumented events yet." if not lines else "Observed execution events:\n" + "\n".join(lines)
        return {
            "mode": "local_retrieval",
            "explanation": explanation,
            "confidence": 0.9 if trace else 0.2,
            "evidence": lines[:8],
            "sources": sources,
            "suggestions": ["Step through the trace and watch the values that change."],
        }
    if name == "misconception":
        history = payload.get("history", [])
        attempts: dict[str, int] = {}
        for item in history if isinstance(history, list) else []:
            if not isinstance(item, dict) or item.get("correct") is not False:
                continue
            concepts = item.get("concepts", [])
            for concept in concepts if isinstance(concepts, list) else []:
                label = str(concept)[:80]
                attempts[label] = attempts.get(label, 0) + 1
        repeated = [(concept, count) for concept, count in attempts.items() if count >= 2]
        if repeated:
            concept, count = max(repeated, key=lambda item: item[1])
            return {
                "mode": "local_retrieval",
                "explanation": f"Repeated incorrect predictions suggest {concept} may need more practice. This is a learning signal, not a diagnosis.",
                "confidence": min(0.8, 0.4 + count * 0.08),
                "evidence": [f"{count} incorrect prediction records included the {concept} concept."],
                "suggestions": [f"Work through a short {concept} example and predict each intermediate value."],
                "sources": sources,
            }
        signals = ["inclusive loop boundary may be worth checking"] if any("<=" in line for line in code.splitlines()) else []
        incorrect = sum(1 for item in history if isinstance(item, dict) and item.get("correct") is False) if isinstance(history, list) else 0
        if incorrect == 1:
            signals.append("one incorrect prediction is recorded; there is not enough evidence to identify a recurring misconception")
        return {
            "mode": "local_retrieval",
            "explanation": "Possible signals are hypotheses and need repeated evidence.",
            "confidence": 0.3 if signals else 0.15,
            "evidence": signals or ["No repeated pattern is established by the supplied data."],
            "suggestions": ["Try a short boundary-value exercise and compare each loop condition."],
            "sources": sources,
        }
    if name == "learning_recommendation":
        evidence = payload.get("history", [])
        if not isinstance(evidence, list):
            evidence = []
        attempts: dict[str, list[bool]] = {}
        for item in evidence:
            if not isinstance(item, dict) or not isinstance(item.get("concepts"), list):
                continue
            for concept in item["concepts"]:
                attempts.setdefault(str(concept)[:80], []).append(bool(item.get("correct")))
        ranked = sorted(attempts.items(), key=lambda pair: (sum(pair[1]) / len(pair[1]), -len(pair[1])))
        if ranked:
            concept, results = ranked[0]
            accuracy = round(100 * sum(results) / len(results))
            verb = "strengthen" if accuracy < 70 else "extend"
            return {
                "mode": "local_retrieval",
                "explanation": f"This suggestion uses {len(results)} recorded prediction attempt(s) for {concept}, with {accuracy}% correct.",
                "confidence": min(0.85, 0.45 + len(results) * 0.05),
                "evidence": [f"{concept}: {sum(results)}/{len(results)} correct predictions"],
                "suggestions": [f"{verb.capitalize()} {concept} by predicting a new example, then explain each intermediate value before running it."],
                "concepts": [concept],
                "sources": sources,
            }
        return {
            "mode": "local_retrieval",
            "explanation": "No concept-level prediction history is available yet, so this diagnostic exercise will gather the first learning signal.",
            "confidence": 0.25,
            "evidence": [f"{len(evidence)} history records supplied; none contain concept prediction evidence"],
            "suggestions": ["Trace a loop with zero, one, and two iterations, then predict its final counter value."],
            "sources": sources,
        }
    if name == "code_analysis":
        return {
            "mode": "local_retrieval",
            "explanation": f"The {language} snippet has {len(code.splitlines())} lines. Trace control flow from the entry point and verify boundary/type assumptions (configure an LLM key or Ollama endpoint for full multi-language static/semantic analysis).",
            "confidence": 0.35,
            "evidence": [f"{language} source supplied"],
            "concepts": [item.get("topic", language) for item in context] or [language],
            "suggestions": ["Run the workspace inside its container runtime or ask AI Tutor with a configured model for deep diagnostics."],
            "sources": sources,
        }
    question = str(payload.get("question", ""))
    retrieved = context[0]["text"] if context else "No matching knowledge excerpt was retrieved."
    answer = f"{question}\n\nHere is a useful starting point from the provided context: {retrieved[:700]}" if question else f"I can help explain the code you share. {retrieved[:700]}"
    return {
        "mode": "local_retrieval",
        "explanation": answer,
        "confidence": 0.45 if context else 0.2,
        "evidence": ["learner question", *(["retrieved knowledge excerpt"] if context else [])],
        "sources": sources,
        "suggestions": ["Share the smallest code example that shows the behavior."],
    }
