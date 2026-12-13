import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import FLAWED, lifecycle_keep, rolling_bounds, validate_task_definition


class LessonTests(unittest.TestCase):
    def test_flawed_findings(self):
        self.assertEqual(len(validate_task_definition(FLAWED, repository_immutable=False)), 3)

    def test_fixed_definition(self):
        fixed = dict(FLAWED, network_mode="awsvpc", task_role="r", containers=[{"name": "api", "image": "orders:abc"}])
        self.assertEqual(validate_task_definition(fixed, repository_immutable=True), [])

    def test_digest_always_ok(self):
        task = dict(FLAWED, network_mode="awsvpc", task_role="r", containers=[{"name": "api", "image": "orders@sha256:0f"}])
        self.assertEqual(validate_task_definition(task, repository_immutable=False), [])

    def test_latest_rejected_even_if_immutable(self):
        task = dict(FLAWED, network_mode="awsvpc", task_role="r")
        self.assertEqual(len(validate_task_definition(task, repository_immutable=True)), 1)

    def test_rolling_bounds(self):
        self.assertEqual(rolling_bounds(4, 50, 200), (2, 8))
        self.assertEqual(rolling_bounds(4, 100, 150), (4, 6))
        with self.assertRaises(ValueError):
            rolling_bounds(4, 100, 100)
        with self.assertRaises(ValueError):
            rolling_bounds(1, 50, 150)
        self.assertEqual(rolling_bounds(1, 0, 100), (0, 1))

    def test_lifecycle(self):
        self.assertEqual(lifecycle_keep([(1, "a"), (2, None), (3, "b"), (4, "c")], 2), ["c", "b"])


    def test_untagged_image_means_latest(self):
        task = dict(FLAWED, network_mode="awsvpc", task_role="ordersTaskRole")
        for image in ("orders", "registry.example:5000/orders"):
            task["containers"] = [{"name": "api", "image": image}]
            self.assertEqual(validate_task_definition(task, repository_immutable=True), ["api: pin by digest or use an immutable tag"])
        task["containers"] = [{"name": "api", "image": "registry.example:5000/orders:3f2a91c"}]
        self.assertEqual(validate_task_definition(task, repository_immutable=True), [])


if __name__ == "__main__":
    unittest.main()
