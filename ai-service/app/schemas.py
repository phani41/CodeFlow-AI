from typing import Any, TypedDict

class AgentOutput(TypedDict, total=False):
    mode: str
    model_used: str
    language: str
    explanation: str
    generated_code: str
    code: str
    confidence: float
    evidence: list[str]
    sources: list[dict[str, str]]
    suggestions: list[str]
    tests: list[dict[str, Any]]
    concepts: list[str]
    raw: str

class SharedState(TypedDict, total=False):
    task: str
    payload: dict[str, Any]
    conversation: list[dict[str, Any]]
    user_id: str
    context: list[dict[str, str]]
    plan: list[str]
    cursor: int
    outputs: dict[str, AgentOutput]
    errors: list[str]
    response: dict[str, Any]
