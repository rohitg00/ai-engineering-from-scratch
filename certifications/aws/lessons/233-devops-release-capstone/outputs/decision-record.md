# Inference release packet

Use synthetic inputs. Do not include AWS credentials, customer information,
or production identifiers.

| Evidence | Learner record |
|---|---|
| Source, image digest, model, prompt and index revisions; evaluation dataset, grounding threshold and measured score |  |
| IaC change review, scope and audit evidence |  |
| Alarm measurements, event scope and owner |  |
| RTO and RPO drill results for a known document retrieval |  |
| Stable and candidate GPU counts, overlap duration, GPU-hours, estimated cost and approved ceiling |  |
| Quota headroom, overlap deadline and person authorized to stop or extend it |  |
| Rollback manifest, state compatibility and a repeat of the failing synthetic query |  |

| Case | Inputs | Expected decision and reason | Observed decision |
|---|---|---|---|
| Expected to proceed | | | |
| Edge case | | | |

- Verification command and result:
- A limitation or unresolved assumption:
- Next step and owner:
