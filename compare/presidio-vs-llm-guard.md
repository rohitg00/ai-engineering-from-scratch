---
slug: presidio-vs-llm-guard
type: comparison
group: concepts
title: "Presidio vs LLM Guard for Prompt Redaction"
description: "Compare an explicit PII replacement operator with a prompt scanner that keeps reversible placeholders."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/12-guardrails
  - phases/17-infrastructure-and-production/28-self-hosted-serving-selection
sources:
  - https://github.com/data-privacy-stack/presidio/blob/main/docs/anonymizer/index.md
  - https://github.com/data-privacy-stack/presidio/blob/main/CHANGELOG.md
  - https://github.com/protectai/llm-guard/blob/main/llm_guard/input_scanners/anonymize.py
  - https://github.com/protectai/llm-guard/releases
faq:
  - q: "Does removing one email prove a prompt is free of PII?"
    a: "No. Test detection and replacement on the formats and languages your application receives."
---

Choose Presidio if you already detect sensitive spans and want explicit replacement rules. Choose LLM Guard if you want a prompt scanner that records replacements in a vault. Switching probably is not worth it if your current redaction tests and data handling policy are already satisfied.

## Do the same job: redact a synthetic email

Use `Contact sam@example.com for the receipt.` Expect output that preserves surrounding text without the original email. The Presidio example uses known offsets and ran locally. The LLM Guard example also performs detection and is documented only.

**Presidio:** Install `presidio-anonymizer`. Pass the known email span to a replace operator.

```python
from presidio_anonymizer import AnonymizerEngine
from presidio_anonymizer.entities import OperatorConfig, RecognizerResult

text = "Contact sam@example.com for the receipt."
email = "sam@example.com"
start = text.index(email)
span = RecognizerResult("EMAIL_ADDRESS", start, start + len(email), 1.0)
result = AnonymizerEngine().anonymize(
    text=text, analyzer_results=[span],
    operators={"EMAIL_ADDRESS": OperatorConfig("replace", {"new_value": "[EMAIL]"})},
)
assert result.text == "Contact [EMAIL] for the receipt."
print(result.text)
```

**LLM Guard:** Install `llm-guard` and allow its recognizer model to download for local inference. Create a vault for one request.

```python
from llm_guard.input_scanners import Anonymize
from llm_guard.vault import Vault

text = "Contact sam@example.com for the receipt."
scanner = Anonymize(Vault(), entity_types=["EMAIL_ADDRESS"], use_faker=False)
redacted, _, _ = scanner.scan(text)
assert "sam@example.com" not in redacted
assert redacted.startswith("Contact ") and redacted.endswith(" for the receipt.")
print(redacted)
```

Expect a placeholder in place of the email. Do not log the vault. A successful check on this example does not measure detection recall.

## What changes the decision?

| Decision | Presidio | LLM Guard |
| --- | --- | --- |
| Detection boundary | The [anonymizer](https://github.com/data-privacy-stack/presidio/blob/main/docs/anonymizer/index.md) consumes spans. Supply a detector separately. | [Anonymize](https://github.com/protectai/llm-guard/blob/main/llm_guard/input_scanners/anonymize.py) detects supported entities and rewrites the prompt in one scan. |
| Replacement | Configure the replacement by entity. This fixture retains no reverse mapping. | The scanner stores original values in a vault. Restrict its scope and lifetime. |
| Output | The anonymizer returns transformed text and operator metadata. | The scanner returns transformed text, validity and risk score. |

## Price for the same workload

**One operator, 30 days and 50,000 short prompts.**

Assume both paths, including a local span detector for Presidio, fit the same $24 VM and $2 disk. Budget **$26 each** without a paid model API or support. The assumed allocation is not a measured resource requirement.

## What switching involves

Keep the entity policy, synthetic fixtures and expected replacements. Rebuild detection if moving from an integrated scanner to a standalone anonymizer. Reconnect the caller's failure and audit paths. Test non-matches, overlapping spans and any reverse mapping rules. Keep original sensitive values out of logs on both paths.

## Research and verification

Prepared by the AI Engineering from Scratch team. Checked December 18, 2026. Recheck recognizer behavior after a model or package upgrade.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Span input and replacement rules | [Presidio](https://github.com/data-privacy-stack/presidio/blob/main/docs/anonymizer/index.md) | presidio-anonymizer 2.2.366 | 2026-12-18 | Firsthand fixture |
| Scan return and vault handling | [LLM Guard](https://github.com/protectai/llm-guard/blob/main/llm_guard/input_scanners/anonymize.py) | Anonymize scanner | 2026-12-18 | Documented only |

{{faq}}
