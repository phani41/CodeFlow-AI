import os
import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient
from app.main import app

class AgentApiTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_health(self):
        response = self.client.get('/health')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['orchestrator'], 'langgraph')

    @patch.dict(os.environ, {'AI_SERVICE_SECRET': 'test-secret'})
    def test_rejects_invalid_service_key(self):
        response = self.client.post('/invoke', headers={'x-service-key': 'wrong'}, json={'task': 'tutor', 'user_id': 'student-1', 'payload': {}})
        self.assertEqual(response.status_code, 401)

    @patch.dict(os.environ, {'AI_SERVICE_SECRET': 'test-secret', 'AI_PROVIDER': 'local_fallback'})
    def test_preserves_language_context_across_generate_and_tutor_tasks(self):
        gen_resp = self.client.post(
            '/invoke',
            headers={'x-service-key': 'test-secret'},
            json={
                'task': 'generate-code',
                'user_id': 'student-1',
                'payload': {'language': 'Python', 'prompt': 'binary search', 'code': ''},
            },
        )
        self.assertEqual(gen_resp.status_code, 200)
        body = gen_resp.json()
        self.assertEqual(body['language'], 'Python')
        self.assertIn('def solve', body['generated_code'])

        tutor_resp = self.client.post(
            '/invoke',
            headers={'x-service-key': 'test-secret'},
            json={
                'task': 'debug',
                'user_id': 'student-1',
                'payload': {'language': 'C++', 'code': 'int main(){}', 'compileOutput': 'missing semicolon'},
            },
        )
        self.assertEqual(tutor_resp.status_code, 200)
        self.assertEqual(tutor_resp.json()['language'], 'C++')
        self.assertFalse(tutor_resp.json()['retrieval_used'])

if __name__ == '__main__':
    unittest.main()
