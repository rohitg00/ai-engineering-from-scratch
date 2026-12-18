---
slug: guidance-vs-outlines
type: comparison
group: concepts
title: "Guidance vs Outlines"
description: "Compare Guidance and Outlines on the same job: generate one label from a closed vocabulary. Review setup, costs, tradeoffs and switching."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/17-agent-framework-tradeoffs
  - phases/11-llm-engineering/03-structured-outputs
sources:
  - https://guidance.readthedocs.io/en/stable/generated/guidance.models.Transformers.html
  - https://guidance.readthedocs.io/en/stable/generated/guidance.select.html
  - https://dottxt-ai.github.io/outlines/latest/features/models/transformers/
  - https://dottxt-ai.github.io/outlines/latest/features/core/inputs/
  - https://dottxt-ai.github.io/outlines/latest/features/core/output_types/
  - https://huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct
faq:
  - q: "Do these constraints guarantee the correct classification?"
    a: "No. They restrict the result shape on a supported backend. Use labeled examples to measure correctness."
---

Choose Guidance if constraints need to sit inside a prompt program with named choices and multiple generation segments. Choose Outlines if a model wrapper should accept an output type and return constrained text. Switching probably isn't worth it if your current backend already enforces the schema and the migration adds no model support.

## Do the same job: generate one label from a closed vocabulary

Prepend the shared input to either recipe:

```python
model_id = "HuggingFaceTB/SmolLM2-135M-Instruct"
prompt = "Classify: I was charged twice. Choose billing or technical."
```

### Guidance

Install `guidance`, `transformers` and `torch`. The first run downloads the public model weights.

```python
from guidance import assistant, models, select, user

lm = models.Transformers(model_id, echo=False)
with user():
    lm += prompt
with assistant():
    lm += select(["billing", "technical"], name="route")
print(lm["route"])
```

### Outlines

Install `outlines`, `transformers` and `torch`. Use the same public weights.
Pass a `Chat` object so Outlines applies the model's chat template once.

```python
from typing import Literal
import outlines
from outlines.inputs import Chat
from transformers import AutoModelForCausalLM, AutoTokenizer

tokenizer = AutoTokenizer.from_pretrained(model_id)
model = AutoModelForCausalLM.from_pretrained(model_id)
local = outlines.from_transformers(model, tokenizer)
chat_prompt = Chat([{"role": "user", "content": prompt}])
print(local(chat_prompt, Literal["billing", "technical"], max_new_tokens=12))
```

Expect exactly one of the two labels when generation succeeds. `billing` is the desired label, not a measured accuracy claim. Both use local weights and a chat-style input; neither guarantees semantic correctness.

## What changes the decision?

| Decision | Guidance | Outlines |
| --- | --- | --- |
| Constraint interface | Use a named select inside the prompt and read the resulting variable. | Pass a Python Literal as the output type to the model wrapper. |
| Backend choice | Check Guidance backend support before depending on token-level control. | Check Outlines backend and output-type compatibility for the serving stack. |
| Validation boundary | Test the chosen label as well as the constraint. | Test the chosen label as well as the constraint. |

## Price for the same monthly workload

One team, 10,000 executions a month, on the same existing host. Both examples make **$0 in paid inference API calls** because they run locally. Compare compute separately: for example, at an assumed $0.10 per host-hour, 10 measured host-hours would cost $1 for either path. Measure each independently before pricing a rollout; the hours and rate are scenario inputs, not vendor quotes.

## What switching involves

Keep the allowed values and the test set. Move constraints from program segments to output types or the reverse. Replay tokenization, truncation and unsupported-schema cases on the exact production backend.

## Research and verification

Prepared by AI Engineering From Scratch. The examples use the documented interfaces; live performance was not measured.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Transformers backend and chat setup | [Official reference](https://guidance.readthedocs.io/en/stable/generated/guidance.models.Transformers.html) | Guidance | 2026-12-18 | Documented only |
| Named select | [Official reference](https://guidance.readthedocs.io/en/stable/generated/guidance.select.html) | Guidance | 2026-12-18 | Documented only |
| Local Transformers adapter | [Official reference](https://dottxt-ai.github.io/outlines/latest/features/models/transformers/) | Outlines | 2026-12-18 | Documented only |
| Structured chat input | [Official reference](https://dottxt-ai.github.io/outlines/latest/features/core/inputs/) | Outlines | 2026-12-18 | Documented only |
| Literal output type | [Official reference](https://dottxt-ai.github.io/outlines/latest/features/core/output_types/) | Outlines | 2026-12-18 | Documented only |
| Shared local model and tokenizer | [Official reference](https://huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct) | SmolLM2 135M Instruct | 2026-12-18 | Documented only |

{{faq}}
