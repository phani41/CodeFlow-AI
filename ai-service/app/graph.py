from typing import Any
from langgraph.graph import END, START, StateGraph
from .agents import run_agent
from .retrieval import EmbeddingCompatibilityError, retrieve
from .schemas import SharedState

AGENT_NAMES = {
    "code_analysis",
    "execution_analysis",
    "misconception",
    "ai_tutor",
    "test_generation",
    "learning_recommendation",
}

SUPPORTED_TASKS = {
    "explain",
    "explain-selection",
    "code-analysis",
    "concepts",
    "concept",
    "improve",
    "suggestions",
    "suggest-improvements",
    "performance",
    "execution",
    "trace-explanation",
    "error-explain",
    "explain-error",
    "misconceptions",
    "misconception",
    "bugs",
    "find-bugs",
    "tutor",
    "chat",
    "tests",
    "test-generation",
    "recommendations",
    "learning",
    "compare",
    "simulator",
    "bug-replay",
}


def _plan(task: str) -> list[str]:
    if task in {
        "explain",
        "explain-selection",
        "code-analysis",
        "concepts",
        "concept",
        "improve",
        "suggestions",
        "suggest-improvements",
        "performance",
    }:
        return ["code_analysis"]
    if task in {"execution", "trace-explanation"}:
        return ["execution_analysis"]
    if task in {"error-explain", "explain-error"}:
        return ["execution_analysis", "ai_tutor"]
    if task in {"misconceptions", "misconception"}:
        return ["misconception"]
    if task in {"bugs", "find-bugs"}:
        return ["misconception", "code_analysis"]
    if task in {"tutor", "chat"}:
        return ["ai_tutor"]
    if task in {"tests", "test-generation"}:
        return ["test_generation"]
    if task in {"recommendations", "learning"}:
        return ["learning_recommendation"]
    if task in {"compare", "simulator", "bug-replay"}:
        return ["execution_analysis", "ai_tutor"]
    return ["ai_tutor"]


def _router(state: SharedState) -> dict[str, Any]:
    payload = state.get("payload", {})
    text = " ".join(str(payload.get(key, "")) for key in ("question", "code", "topic", "error"))
    errors: list[str] = []
    try:
        context = retrieve(text, count=4)
    except EmbeddingCompatibilityError as err:
        context = []
        errors.append(f"retrieval: {str(err)[:240]}")
    return {
        "plan": _plan(state.get("task", "tutor")),
        "cursor": 0,
        "context": context,
        "outputs": {},
        "errors": errors,
    }


def _agent_node(name: str):
    def run(state: SharedState) -> dict[str, Any]:
        try:
            result = run_agent(name, state.get("payload", {}), state.get("context", []), state.get("conversation", []))
            outputs = dict(state.get("outputs", {}))
            outputs[name] = result
            return {"outputs": outputs, "cursor": state.get("cursor", 0) + 1}
        except Exception as error:
            return {"errors": [*state.get("errors", []), f"{name}: {str(error)[:240]}"], "cursor": state.get("cursor", 0) + 1}
    return run


def _next(state: SharedState) -> str:
    plan = state.get("plan", [])
    cursor = state.get("cursor", 0)
    return plan[cursor] if cursor < len(plan) else "finalize"


def _finalize(state: SharedState) -> dict[str, Any]:
    outputs = state.get("outputs", {})
    primary = next(iter(outputs.values()), {})
    merged = dict(primary)
    if len(outputs) > 1:
        merged["agent_outputs"] = outputs
        merged["explanation"] = "\n\n".join(item.get("explanation", "") for item in outputs.values() if item.get("explanation"))
        merged["sources"] = list({item.get("source"): item for output in outputs.values() for item in output.get("sources", [])}.values())
    merged["agents_invoked"] = list(outputs)
    merged["retrieval_used"] = bool(state.get("context"))
    merged["errors"] = state.get("errors", [])
    merged["generated_suggestions"] = primary.get("suggestions", [])
    merged["retrieved_sources"] = merged.get("sources", [])
    return {"response": merged}


def create_graph():
    builder = StateGraph(SharedState)
    builder.add_node("route", _router)
    for name in AGENT_NAMES:
        builder.add_node(name, _agent_node(name))
    builder.add_node("finalize", _finalize)
    builder.add_edge(START, "route")
    destinations = {name: name for name in AGENT_NAMES} | {"finalize": "finalize"}
    builder.add_conditional_edges("route", _next, destinations)
    for name in AGENT_NAMES:
        builder.add_conditional_edges(name, _next, destinations)
    builder.add_edge("finalize", END)
    return builder.compile()


workflow = create_graph()


def invoke(task: str, payload: dict[str, Any], user_id: str, conversation: list[dict[str, Any]] | None = None) -> dict[str, Any]:
    state: SharedState = {"task": task, "payload": payload, "user_id": user_id, "conversation": conversation or []}
    return workflow.invoke(state)["response"]
