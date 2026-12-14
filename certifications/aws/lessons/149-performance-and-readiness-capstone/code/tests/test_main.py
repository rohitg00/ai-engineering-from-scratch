import sys
import unittest
from decimal import Decimal
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import cheaper_serving, monthly_gpu_cost, monthly_token_cost, Handler, concurrency, pick_memory, readiness, send_calls


class LessonTests(unittest.TestCase):
    def test_concurrency(self):
        self.assertEqual(concurrency(200, 0.3), 60)
        self.assertEqual(concurrency(1, 0.01), 1)

    def test_memory_choice(self):
        self.assertEqual(pick_memory({512: 820, 1024: 380, 1536: 300, 2048: 290}, 400), 1024)
        self.assertEqual(pick_memory({512: 300, 1024: 200}, 400), 512)

    def test_memory_none(self):
        self.assertIsNone(pick_memory({128: 900}, 400))

    def test_batching(self):
        self.assertEqual(send_calls(25), 3)
        with self.assertRaises(ValueError):
            send_calls(5, 11)

    def test_connection_reuse(self):
        handler = Handler(reuse=True)
        for _ in range(5):
            handler.invoke()
        self.assertEqual(handler.connections_opened, 1)

    def test_readiness(self):
        score, weak = readiness({"development": 80, "security": 60, "deployment": 70, "troubleshooting": 90})
        self.assertEqual(weak, ["security"])
        self.assertEqual(score, 74.8)


    def test_concurrency_decimal_boundary(self):
        self.assertEqual(concurrency(100, 0.07), 7)
        self.assertEqual(concurrency(100, 0.0700001), 8)

    def test_inference_cost_comparison(self):
        tokens = monthly_token_cost(2000, 1500, 300, "0.50", "1.50")
        self.assertEqual(tokens, Decimal("72"))
        self.assertEqual(monthly_gpu_cost("1.00", 1), Decimal("720"))
        self.assertEqual(cheaper_serving(tokens, monthly_gpu_cost("1.00", 1)), "on-demand tokens")
        busy = monthly_token_cost(100000, 1500, 300, "0.50", "1.50")
        self.assertEqual(cheaper_serving(busy, monthly_gpu_cost("1.00", 1)), "dedicated GPU")


if __name__ == "__main__":
    unittest.main()
