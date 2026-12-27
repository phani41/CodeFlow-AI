import os
import tempfile
import unittest
from unittest.mock import MagicMock, patch
from fastapi.testclient import TestClient

from app import agents, retrieval
from app.config import get_chat_config, get_embedding_config, validate_ai_config
from app.graph import _plan
from app.main import app


class ConfigSeparationTests(unittest.TestCase):
    def setUp(self):
        agents._cached_chat_model.cache_clear()

    def tearDown(self):
        agents._cached_chat_model.cache_clear()

    @patch.dict(
        os.environ,
        {
            "OPENAI_API_KEY": "ollama",
            "OPENAI_BASE_URL": "http://127.0.0.1:11434/v1",
            "OPENAI_MODEL": "llama3.2:3b",
            "EMBEDDING_PROVIDER": "auto",
            "EMBEDDING_API_KEY": "",
            "EMBEDDING_BASE_URL": "",
        },
        clear=False,
    )
    def test_ollama_chat_key_never_becomes_openai_embedding_key(self):
        chat = get_chat_config()
        embed_cfg = get_embedding_config()
        self.assertEqual(chat.provider, "ollama")
        self.assertTrue(chat.configured)
        self.assertEqual(chat.model, "llama3.2:3b")
        self.assertEqual(embed_cfg.provider, "hash")
        self.assertEqual(embed_cfg.dimensions, 384)
        self.assertIsNone(embed_cfg.config_error)

    @patch.dict(
        os.environ,
        {
            "OPENAI_API_KEY": "ollama",
            "OPENAI_BASE_URL": "",
            "LLM_BASE_URL": "",
            "LLM_API_KEY": "",
        },
        clear=False,
    )
    def test_rejects_placeholder_ollama_key_without_base_url(self):
        validation = validate_ai_config()
        self.assertFalse(validation["valid"])
        self.assertTrue(any("placeholder" in msg.lower() for msg in validation["errors"]))

    @patch.dict(
        os.environ,
        {
            "EMBEDDING_PROVIDER": "openai",
            "EMBEDDING_API_KEY": "",
            "OPENAI_API_KEY": "ollama",
            "OPENAI_BASE_URL": "",
        },
        clear=False,
    )
    def test_rejects_ollama_key_for_explicit_openai_embeddings(self):
        embed_cfg = get_embedding_config()
        self.assertEqual(embed_cfg.provider, "invalid")
        self.assertIn("non-placeholder", embed_cfg.config_error or "")

    def test_suggest_improvements_routes_to_code_analysis(self):
        self.assertEqual(_plan("suggest-improvements"), ["code_analysis"])


class ChromaCompatibilityTests(unittest.TestCase):
    def test_blocks_silent_embedding_provider_switch_on_existing_collection(self):
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmpdir:
            with patch.dict(
                os.environ,
                {
                    "CHROMA_PATH": tmpdir,
                    "CHROMA_COLLECTION": "test_compat_col",
                    "EMBEDDING_PROVIDER": "hash",
                    "EMBEDDING_API_KEY": "",
                    "EMBEDDING_BASE_URL": "",
                },
                clear=False,
            ):
                count = retrieval.ingest_documents(reset=True)
                self.assertGreater(count, 0)
                docs = retrieval.retrieve("recursion base case", count=2)
                self.assertGreater(len(docs), 0)

            with patch.dict(
                os.environ,
                {
                    "CHROMA_PATH": tmpdir,
                    "CHROMA_COLLECTION": "test_compat_col",
                    "EMBEDDING_PROVIDER": "ollama",
                    "EMBEDDING_BASE_URL": "http://127.0.0.1:11434/v1",
                    "EMBEDDING_MODEL": "nomic-embed-text",
                },
                clear=False,
            ):
                status = retrieval.inspect_retrieval_status()
                self.assertFalse(status["compatible"])
                self.assertIn("Refusing to silently mix", status["error"])
                with self.assertRaises(retrieval.EmbeddingCompatibilityError):
                    retrieval.retrieve("recursion base case", count=2)


class ApiHealthAndErrorTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    @patch("app.main.inspect_retrieval_status")
    @patch("app.main.probe_chat_model")
    @patch.dict(
        os.environ,
        {
            "OPENAI_API_KEY": "ollama",
            "OPENAI_BASE_URL": "http://127.0.0.1:11434/v1",
            "OPENAI_MODEL": "llama3.2:3b",
            "AI_SERVICE_SECRET": "test-secret",
        },
        clear=False,
    )
    def test_health_distinguishes_service_from_unavailable_model(self, mock_probe, mock_retrieval):
        mock_probe.return_value = {
            "reachable": False,
            "modelAvailable": False,
            "error": "Ollama endpoint unreachable",
        }
        mock_retrieval.return_value = {
            "collection": "javascript_learning",
            "provider": "hash",
            "model": "deterministic-hash-384",
            "dimensions": 384,
            "compatible": True,
            "documentCount": 14,
            "error": None,
        }
        resp = self.client.get("/health?checkModel=true")
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertTrue(body["serviceAvailable"])
        self.assertEqual(body["llm"]["status"], "unavailable")
        self.assertFalse(body["llm"]["modelAvailable"])

        strict_resp = self.client.get("/health?checkModel=true&strict=true")
        self.assertEqual(strict_resp.status_code, 503)

    @patch.dict(os.environ, {"AI_SERVICE_SECRET": "test-secret"}, clear=False)
    def test_invoke_rejects_unknown_task(self):
        resp = self.client.post(
            "/invoke",
            headers={"x-service-key": "test-secret"},
            json={"task": "nonexistent-task", "user_id": "u1", "payload": {}},
        )
        self.assertEqual(resp.status_code, 400)

    @patch("langchain_openai.ChatOpenAI")
    @patch("app.graph.retrieve", return_value=[])
    @patch.dict(
        os.environ,
        {
            "OPENAI_API_KEY": "ollama",
            "OPENAI_BASE_URL": "http://127.0.0.1:11434/v1",
            "OPENAI_MODEL": "llama3.2:3b",
            "AI_SERVICE_SECRET": "test-secret",
        },
        clear=False,
    )
    def test_invoke_returns_504_on_llm_timeout_and_503_on_model_unavailable(self, _mock_ret, mock_chat):
        agents._cached_chat_model.cache_clear()
        instance = MagicMock()
        instance.invoke.side_effect = TimeoutError("Request timed out")
        mock_chat.return_value = instance

        timeout_resp = self.client.post(
            "/invoke",
            headers={"x-service-key": "test-secret"},
            json={"task": "code-analysis", "user_id": "u1", "payload": {"code": "print(1)", "language": "Python"}},
        )
        self.assertEqual(timeout_resp.status_code, 504)

        instance.invoke.side_effect = ConnectionError("Connection refused to model server")
        unavail_resp = self.client.post(
            "/invoke",
            headers={"x-service-key": "test-secret"},
            json={"task": "code-analysis", "user_id": "u1", "payload": {"code": "print(1)", "language": "Python"}},
        )
        self.assertEqual(unavail_resp.status_code, 503)


if __name__ == "__main__":
    unittest.main()
