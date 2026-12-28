import os
import unittest
from unittest.mock import patch
from fastapi import HTTPException
from app.main import InvokeRequest, health, invoke_agent


class AgentApiTests(unittest.TestCase):
    def test_health(self):
        body = health(checkModel=False, strict=False)
        self.assertEqual(body['status'], 'ok')
        self.assertEqual(body['orchestrator'], 'langgraph')

    @patch.dict(os.environ, {'AI_SERVICE_SECRET': 'test-secret'})
    def test_rejects_invalid_service_key(self):
        with self.assertRaises(HTTPException) as ctx:
            invoke_agent(
                InvokeRequest(task='tutor', user_id='student-1', payload={}),
                x_service_key='wrong',
            )
        self.assertEqual(ctx.exception.status_code, 401)

    @patch.dict(os.environ, {'AI_SERVICE_SECRET': 'test-secret', 'LLM_PROVIDER': 'local_fallback'})
    def test_preserves_language_context_across_generate_and_tutor_tasks(self):
        gen_body = invoke_agent(
            InvokeRequest(
                task='generate-code',
                user_id='student-1',
                payload={'language': 'Python', 'prompt': 'binary search', 'code': ''},
            ),
            x_service_key='test-secret',
        )
        self.assertEqual(gen_body['language'], 'Python')
        self.assertIn('def solve', gen_body['generated_code'])

        tutor_body = invoke_agent(
            InvokeRequest(
                task='debug',
                user_id='student-1',
                payload={'language': 'C++', 'code': 'int main(){}', 'compileOutput': 'missing semicolon'},
            ),
            x_service_key='test-secret',
        )
        self.assertEqual(tutor_body['language'], 'C++')
        self.assertFalse(tutor_body['retrieval_used'])


if __name__ == '__main__':
    unittest.main()
