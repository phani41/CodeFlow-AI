import unittest
from app.graph import _plan
from app.retrieval import embed

class AgentRoutingTests(unittest.TestCase):
    def test_routes_only_relevant_agents(self):
        self.assertEqual(_plan("tests"), ["test_generation"])
        self.assertEqual(_plan("compare"), ["execution_analysis", "ai_tutor"])
        self.assertEqual(_plan("tutor"), ["ai_tutor"])
        self.assertEqual(_plan("find-bugs"), ["misconception", "code_analysis"])
        self.assertEqual(_plan("error-explain"), ["execution_analysis", "ai_tutor"])
        self.assertEqual(_plan("performance"), ["code_analysis"])

    def test_embedding_is_normalized_and_repeatable(self):
        self.assertEqual(embed("loop boundary"), embed("loop boundary"))
        self.assertAlmostEqual(sum(value * value for value in embed("loop boundary")), 1.0, places=5)

if __name__ == "__main__":
    unittest.main()
