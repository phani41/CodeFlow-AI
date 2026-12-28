from functools import lru_cache
import json
import re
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
        start = candidate.find("{")
        end = candidate.rfind("}")
        if start != -1 and end > start:
            try:
                parsed = json.loads(candidate[start : end + 1])
                return parsed if isinstance(parsed, dict) else {}
            except json.JSONDecodeError:
                pass
        return {}


def _extract_fenced_code(text: str) -> str:
    match = re.search(r"```[a-zA-Z0-9_+#-]*\n([\s\S]*?)```", text)
    return match.group(1).strip() if match else ""


def _fallback_generated_code(language: str, prompt: str) -> str:
    lang = language.strip().lower()
    comment = prompt.strip() or "Sample program"
    if lang == "python":
        return f'# {comment}\ndef solve() -> None:\n    print("Generated Python solution ready for: {comment}")\n\nif __name__ == "__main__":\n    solve()\n'
    if lang == "typescript":
        return f'// {comment}\nexport function solve(label: string): string {{\n  return `Result: ${{label}}`;\n}}\nconsole.log(solve({json.dumps(comment)}));\n'
    if lang == "java":
        return f'// {comment}\npublic class Main {{\n    public static void main(String[] args) {{\n        System.out.println("Generated Java solution ready.");\n    }}\n}}\n'
    if lang == "c":
        return f'/* {comment} */\n#include <stdio.h>\nint main(void) {{\n    printf("Generated C solution ready.\\n");\n    return 0;\n}}\n'
    if lang in {"cpp", "c++"}:
        return f'// {comment}\n#include <iostream>\nint main() {{\n    std::cout << "Generated C++ solution ready.\\n";\n    return 0;\n}}\n'
    if lang == "go":
        return f'// {comment}\npackage main\nimport "fmt"\nfunc main() {{\n\tfmt.Println("Generated Go solution ready.")\n}}\n'
    if lang == "sql":
        return f'-- {comment}\nCREATE TABLE items (id INTEGER PRIMARY KEY, name TEXT);\nINSERT INTO items (name) VALUES (\'Sample\');\nSELECT * FROM items;\n'
    if lang == "html":
        return f'<!-- {comment} -->\n<main style="font-family: system-ui; padding: 24px;">\n  <h1>Generated Preview</h1>\n  <p>{comment}</p>\n</main>\n'
    if lang == "css":
        return f'/* {comment} */\nbody {{ font-family: system-ui, sans-serif; padding: 24px; background: #0f172a; color: #f8fafc; }}\n'
    return f'// {comment}\nconsole.log("Generated {language or "JavaScript"} starter ready.");\n'


def run_agent(
    name: str,
    payload: dict[str, Any],
    context: list[dict[str, str]],
    conversation: list[dict[str, Any]],
) -> AgentOutput:
    prompt = SYSTEM_PROMPTS[name]
    target_language = str(payload.get("language") or payload.get("languageId") or "unspecified").strip() or "unspecified"
    request = {
        "target_language": target_language,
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
        generated_code = str(parsed.get("generated_code") or parsed.get("code") or "").strip()
        if name == "code_generation" and not generated_code:
            generated_code = _extract_fenced_code(answer)
        output: AgentOutput = {
            "mode": "llm",
            "model_used": cfg.model,
            "language": target_language,
            "explanation": str(parsed.get("explanation") or answer),
            "confidence": confidence,
            "evidence": [str(item)[:240] for item in evidence[:12]],
            "sources": [{"source": item["source"], "topic": item.get("topic", "")} for item in context],
            "suggestions": parsed.get("suggestions", []) if isinstance(parsed.get("suggestions"), list) else [],
            "tests": parsed.get("tests", []) if isinstance(parsed.get("tests"), list) else [],
            "concepts": parsed.get("concepts", []) if isinstance(parsed.get("concepts"), list) else [],
            "raw": answer,
        }
        if generated_code:
            output["generated_code"] = generated_code
            output["code"] = generated_code
        return output

    sources = [{"source": item["source"], "topic": item.get("topic", "")} for item in context]
    code = str(payload.get("code", ""))
    language = str(payload.get("language") or payload.get("languageId") or "the active language")
    trace = payload.get("trace", [])
    if name == "code_generation":
        prompt_text = str(payload.get("prompt") or payload.get("question") or payload.get("topic") or "Starter template")
        generated = _fallback_generated_code(language, prompt_text)
        return {
            "mode": "local_retrieval",
            "language": language,
            "generated_code": generated,
            "code": generated,
            "explanation": f"Generated a starter {language} snippet for: {prompt_text}. (Configure an LLM key or Ollama model for full custom generation.)",
            "confidence": 0.45,
            "evidence": [f"Target language: {language}"],
            "suggestions": ["Click Apply to Editor and run it against stdin to verify behavior."],
            "sources": sources,
        }
    if name == "test_generation":
        tests = [
            {"category": "normal", "label": "Nominal input", "input": [], "expected": "Review expected output against your program", "expectedVerified": False},
            {"category": "boundary", "label": "Boundary value", "input": [0], "expected": "Review expected output against your program", "expectedVerified": False},
            {"category": "edge", "label": "Empty or null input", "input": [None], "expected": "Review expected output against your program", "expectedVerified": False},
            {"category": "invalid", "label": "Invalid type input", "input": [""], "expected": "Review expected output against your program", "expectedVerified": False},
        ]
        return {
            "mode": "local_retrieval",
            "language": language,
            "explanation": f"Created starter {language} test inputs. Expected outputs remain unverified until executed.",
            "tests": tests,
            "confidence": 0.42,
            "evidence": [f"test categories requested for {language}"],
            "sources": sources,
        }
    if name == "execution_analysis":
        compile_err = str(payload.get("compileOutput") or "").strip()
        runtime_err = str(payload.get("runtimeError") or payload.get("error") or "").strip()
        stdout = str(payload.get("stdout") or "").strip()
        lines = [f"Step {item.get('step')}: {item.get('kind')} at line {item.get('line', '?')}" for item in trace[:12]]
        if compile_err:
            explanation = f"{language} compilation error reported:\n{compile_err[:500]}"
            evidence = [compile_err.splitlines()[0][:200]]
        elif runtime_err:
            explanation = f"{language} runtime error reported:\n{runtime_err[:500]}"
            evidence = [runtime_err.splitlines()[0][:200]]
        elif lines:
            explanation = f"Observed {language} execution events:\n" + "\n".join(lines)
            evidence = lines[:8]
        elif stdout:
            explanation = f"{language} produced stdout:\n{stdout[:400]}"
            evidence = [f"{language} stdout observed"]
        else:
            explanation = f"No compiler error, runtime error, or trace events were provided for this {language} run yet."
            evidence = [f"language={language}"]
        return {
            "mode": "local_retrieval",
            "language": language,
            "explanation": explanation,
            "confidence": 0.85 if (trace or compile_err or runtime_err) else 0.25,
            "evidence": evidence,
            "sources": sources,
            "suggestions": [f"Verify {language} inputs, boundary values, and compiler/runtime diagnostics."],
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
                "language": language,
                "explanation": f"Repeated incorrect predictions in {language} suggest {concept} may need more practice. This is a learning signal, not a diagnosis.",
                "confidence": min(0.8, 0.4 + count * 0.08),
                "evidence": [f"{count} incorrect prediction records included the {concept} concept."],
                "suggestions": [f"Work through a short {concept} example in {language} and predict each intermediate value."],
                "sources": sources,
            }
        signals = [f"inclusive loop boundary in {language} may be worth checking"] if any("<=" in line for line in code.splitlines()) else []
        if payload.get("compileOutput") or payload.get("runtimeError"):
            signals.append(f"compiler/runtime error observed in {language}")
        incorrect = sum(1 for item in history if isinstance(item, dict) and item.get("correct") is False) if isinstance(history, list) else 0
        if incorrect == 1:
            signals.append("one incorrect prediction is recorded; there is not enough evidence to identify a recurring misconception")
        return {
            "mode": "local_retrieval",
            "language": language,
            "explanation": f"Inspecting {language} code conservatively: possible signals are hypotheses and need execution or repeated evidence.",
            "confidence": 0.3 if signals else 0.15,
            "evidence": signals or [f"No repeated pattern is established by the supplied {language} data."],
            "suggestions": [f"Run the {language} snippet with small edge-case stdin values and compare actual output."],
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
                "language": language,
                "explanation": f"This {language} suggestion uses {len(results)} recorded prediction attempt(s) for {concept}, with {accuracy}% correct.",
                "confidence": min(0.85, 0.45 + len(results) * 0.05),
                "evidence": [f"{concept}: {sum(results)}/{len(results)} correct predictions"],
                "suggestions": [f"{verb.capitalize()} {concept} in {language} by predicting a new example before running it."],
                "concepts": [concept],
                "sources": sources,
            }
        return {
            "mode": "local_retrieval",
            "language": language,
            "explanation": f"No concept-level prediction history is available yet for {language}.",
            "confidence": 0.25,
            "evidence": [f"{len(evidence)} history records supplied; none contain concept prediction evidence"],
            "suggestions": [f"Trace a short {language} loop with zero, one, and two iterations and check output."],
            "sources": sources,
        }
    if name == "code_analysis":
        return {
            "mode": "local_retrieval",
            "language": language,
            "explanation": f"The {language} source has {len(code.splitlines())} lines. Trace control flow from the entry point and verify types, boundaries, and resource cleanup (configure an LLM key or Ollama endpoint for full semantic analysis).",
            "confidence": 0.35,
            "evidence": [f"{language} source supplied"],
            "concepts": [item.get("topic", language) for item in context] or [language],
            "suggestions": [f"Run the {language} workspace in Playground and inspect compiler/runtime telemetry."],
            "sources": sources,
        }
    question = str(payload.get("question", ""))
    retrieved = context[0]["text"] if context else ""
    if question and retrieved:
        answer = f"[{language}] {question}\n\nUseful context: {retrieved[:700]}"
    elif question:
        answer = f"[{language}] I inspected your {language} question and code ({len(code.splitlines())} lines). Configure an LLM provider in AI Service for interactive explanations, or share compiler/runtime errors here."
    else:
        answer = f"I can help analyze, debug, or optimize your {language} code."
    return {
        "mode": "local_retrieval",
        "language": language,
        "explanation": answer,
        "confidence": 0.45 if context else 0.25,
        "evidence": [f"language={language}", *(["retrieved knowledge excerpt"] if context else [])],
        "sources": sources,
        "suggestions": [f"Include your {language} snippet and any compiler/runtime errors for targeted guidance."],
    }
