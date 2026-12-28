import unittest
from app.graph import SUPPORTED_TASKS, _plan, _router
from app.retrieval import embed

class AgentRoutingTests(unittest.TestCase):
    def test_routes_only_relevant_agents(self):
        self.assertEqual(_plan("tests"), ["test_generation"])
        self.assertEqual(_plan("compare"), ["execution_analysis", "ai_tutor"])
        self.assertEqual(_plan("tutor"), ["ai_tutor"])
        self.assertEqual(_plan("find-bugs"), ["misconception", "code_analysis"])
        self.assertEqual(_plan("debug"), ["misconception", "code_analysis"])
        self.assertEqual(_plan("optimize"), ["code_analysis"])
        self.assertEqual(_plan("generate-code"), ["code_generation"])
        self.assertEqual(_plan("error-explain"), ["execution_analysis", "ai_tutor"])
        self.assertEqual(_plan("performance"), ["code_analysis"])
        self.assertIn("generate-code", SUPPORTED_TASKS)
        self.assertIn("debug", SUPPORTED_TASKS)
        self.assertIn("optimize", SUPPORTED_TASKS)

    def test_router_skips_js_retrieval_for_non_js_languages(self):
        py_state = _router({"task": "tutor", "payload": {"language": "Python", "code": "print(1)", "question": "Explain"}, "user_id": "u1"})
        self.assertEqual(py_state["context"], [])
        go_state = _router({"task": "debug", "payload": {"language": "Go", "code": "package main", "question": "Check"}, "user_id": "u1"})
        self.assertEqual(go_state["context"], [])

    def test_embedding_is_normalized_and_repeatable(self):
        self.assertEqual(embed("loop boundary"), embed("loop boundary"))
        self.assertAlmostEqual(sum(value * value for value in embed("loop boundary")), 1.0, places=5)

if __name__ == "__main__":
    unittest.main()
