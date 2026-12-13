import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import service


class LabTests(unittest.TestCase):
    def test_document_fields(self):
        self.assertEqual(service("extract document fields"), "Textract")

    def test_speech_to_text(self):
        self.assertEqual(service("transcribe audio"), "Transcribe")

    def test_sentiment(self):
        self.assertEqual(service("analyze sentiment"), "Comprehend")

    def test_managed_foundation_models(self):
        self.assertEqual(service("custom FM app"), "Bedrock")

    def test_custom_training(self):
        self.assertEqual(service("train custom ML"), "SageMaker AI")

    def test_managed_workspace(self):
        self.assertEqual(service("managed AI workspace"), "Quick")


if __name__ == "__main__":
    unittest.main()
