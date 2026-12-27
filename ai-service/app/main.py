import os
from pathlib import Path
from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
load_dotenv(Path(__file__).resolve().parents[2] / ".env")
load_dotenv(Path(__file__).resolve().parents[1] / ".env", override=False)
from .graph import invoke

app = FastAPI(title="CodeFlow AI Agent Service", version="1.0.0", description="LangGraph routed learning agents and Chroma retrieval")
origins = [
    origin.strip()
    for origin in os.getenv("AI_SERVICE_CORS_ORIGINS", "http://localhost:4000").split(",")
    if origin.strip()
]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_credentials=False, allow_methods=["POST", "GET"], allow_headers=["content-type", "x-service-key"])

class InvokeRequest(BaseModel):
    task: str = Field(min_length=1, max_length=80)
    user_id: str = Field(min_length=1, max_length=128)
    payload: dict = Field(default_factory=dict)
    conversation: list[dict] = Field(default_factory=list)

@app.get("/health")
def health():
    return {"status": "ok", "orchestrator": "langgraph"}

@app.post("/invoke")
def invoke_agent(request: InvokeRequest, x_service_key: str = Header(default="")):
    secret = os.getenv("AI_SERVICE_SECRET", "")
    if not secret or x_service_key != secret:
        raise HTTPException(status_code=401, detail="Invalid service credentials")
    if len(str(request.payload)) > 100_000:
        raise HTTPException(status_code=413, detail="Request payload is too large")
    try:
        return invoke(request.task, request.payload, request.user_id, request.conversation)
    except Exception as error:
        raise HTTPException(status_code=500, detail="Agent orchestration failed") from error
