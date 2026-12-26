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

if __name__ == '__main__':
    unittest.main()
