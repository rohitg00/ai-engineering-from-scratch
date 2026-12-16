# Google Cloud source verification ledger

Recheck the exam page and linked guide for each track. Record the version or
effective date if Google supplies one; otherwise cite the exact guide and the
date checked. Agentic Architect and Generative AI Leader guide links were
checked 2026-12-11.

| Credential | Official page | Linked English guide |
|---|---|---|
| Professional Agentic Architect | [Exam page](https://cloud.google.com/learn/certification/agentic-architect) | [professional_agentic_architect_exam_guide_english.pdf](https://services.google.com/fh/files/misc/professional_agentic_architect_exam_guide_english.pdf) |
| Generative AI Leader | [Exam page](https://cloud.google.com/learn/certification/generative-ai-leader) | [generative_ai_leader_exam_guide_english.pdf](https://services.google.com/fh/files/misc/generative_ai_leader_exam_guide_english.pdf) |
| Associate Cloud Engineer | [Exam page](https://cloud.google.com/learn/certification/cloud-engineer) | [Standard English exam guide PDF](https://services.google.com/fh/files/misc/associate_cloud_engineer_exam_guide_english.pdf) |
| Professional Cloud Architect | [Exam page](https://cloud.google.com/learn/certification/cloud-architect) | [professional_cloud_architect_exam_guide_english.pdf](https://services.google.com/fh/files/misc/professional_cloud_architect_exam_guide_english.pdf) |
| Professional Machine Learning Engineer | [Exam page](https://cloud.google.com/learn/certification/machine-learning-engineer) | [June 1, 2026 exam guide PDF](https://services.google.com/fh/files/misc/professional_machine_learning_engineer_exam_guide_english_new.pdf) |
| Professional Data Engineer | [Exam page](https://cloud.google.com/learn/certification/data-engineer) | [Standard English exam guide v4.2](https://services.google.com/fh/files/misc/professional_data_engineer_exam_guide_english.pdf) |

## Associate Cloud Engineer standard exam

Checked December 13, 2026 against the official exam page and the English PDF
linked from its **Standard Exam Guide**. The PDF does not give a revision
number, publication date, or effective date. Its four sections are:

| Section | Approximate weight |
|---|---:|
| Setting up a cloud solution environment | 20% |
| Planning and implementing a cloud solution | 30% |
| Ensuring the successful operation of a cloud solution | 30% |
| Configuring access and security | 20% |

The standard exam is 2 hours, has 50–60 multiple-choice and multiple-select
questions, and costs US$125 plus applicable tax. The credential is valid
for three years. Google recommends six months or more of hands-on experience;
it lists no formal prerequisite. Renewal is outside this track.

The separate [HTML guide](https://cloud.google.com/learn/certification/guides/cloud-engineer)
still showed a five-section blueprint when checked; the route follows the
linked standard PDF, which covers Agent Runtime on Gemini Enterprise Agent
Platform (formerly Vertex AI Agent Engine). The AEFS mock uses 50 items,
the lower end of the official range.

## Professional Cloud Architect standard exam (verified 2026-12-13)

- Use the English **Standard Exam Guide PDF linked from the certification
  page**. No version or effective date is printed in the verified PDF. The
  older HTML guide lists different weights and cases, and the renewal exam
  uses a different guide; neither is the blueprint for this route.
- Standard format: 120 minutes, $200 before applicable taxes, 50–60 multiple
  choice/multiple select questions, two-year validity, no formal prerequisite.
- Approximate domain weights: design and planning 25%, provisioning 17.5%,
  security and compliance 17.5%, process optimization 15%, implementation
  12.5%, and operations excellence 12.5%.
- Google lists Altostrat Media, Cymbal Retail, EHR Healthcare and KnightMotives
  Automotive for the standard exam. Two appear on each exam, accounting for
  20–30% of its questions. AEFS uses two different original cases: 14 questions
  out of the 56-question mock (25%).
- [Well-Architected Framework](https://docs.cloud.google.com/architecture/framework)
  (reviewed by Google 2026-10-13; checked 2026-12-13) frames the design,
  reliability, security, cost and operational trade-offs taught in the route.

## Professional Machine Learning Engineer standard exam

Checked December 13, 2026 via Exa against Google's official exam page and the
English PDF it links. The PDF identifies its blueprint as of June 1, 2026,
and uses the Gemini Enterprise Agent Platform names.

| Section | Approximate weight |
|---|---:|
| Architecting low-code AI solutions | 13% |
| Collaborating within and across teams to manage data and models | 16% |
| Scaling prototypes into ML models | 21% |
| Serving and scaling models | 20% |
| Automating and orchestrating ML pipelines | 18% |
| Monitoring AI solutions | 13% |

The guide's approximate weights total 101%; the track preserves them as
published. The 55-question AEFS mock distributes items as 7, 9, 11, 11, 10,
and 7, respectively. AEFS items are original; the mock is not a reproduction
of the live exam.

Google lists the standard exam as 2 hours, 50–60 multiple-choice questions,
US$200 plus applicable tax, in English and Japanese, online- or onsite-proctored.
The credential is valid for two years. There are no formal prerequisites;
Google recommends three or more years of industry experience including at least
one year designing and managing solutions with Google Cloud. The exam does not
directly assess coding, but basic Python and SQL help with snippets. Renewal is
outside the scope of this track.

## Professional Cloud DevOps Engineer standard exam

Verified December 13, 2026 against the [official exam page](https://cloud.google.com/learn/certification/cloud-devops-engineer)
and the [English guide effective November 23, 2026](https://services.google.com/fh/files/misc/112326_professional_cloud_devops_engineer_exam_guide_english.pdf)
(the PDF filename begins with `112326`). The exam page also links an older guide;
the new English guide supplies this track's objectives and approximate weights.

| Section | Guide weight | AEFS mock items |
|---|---:|---:|
| Foundational infrastructure and organizational governance | 18% | 9 |
| CI/CD and continuous testing for application, infrastructure, and ML workloads | 30% | 15 |
| Site reliability engineering practices | 18% | 9 |
| Observability practices and troubleshooting | 22% | 11 |
| Performance and cost optimization | 12% | 6 |

Google lists 2 hours, 50–60 multiple-choice questions, US$200 plus applicable
tax, English and Japanese, online or test-center proctoring, and two-year
validity for the standard exam. It lists no prerequisites and recommends at
least three years of industry experience, including at least one year designing
and managing production systems on Google Cloud. This track follows the new
English blueprint; it does not infer the timing of any Japanese refresh.
The independent mock uses 50 items and raw practice scores.

### AI workload examples

Verified December 13, 2026 against Google Cloud documentation:

| Scenario | Official source and verified behavior |
|---|---|
| Canary a model-serving container | [Cloud Run revision rollouts](https://cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration) documents splitting traffic between revisions and routing it back to an earlier revision. |
| Scale a GKE inference workload | [Horizontal Pod autoscaling](https://cloud.google.com/kubernetes-engine/docs/concepts/horizontalpodautoscaler) changes the number of Pods; [cluster autoscaling](https://cloud.google.com/kubernetes-engine/docs/concepts/cluster-autoscaler) adds nodes when unschedulable Pods need capacity. |
| Compare CPU and GPU inference capacity | [Cloud Run GPU configuration](https://cloud.google.com/run/docs/configuring/services/gpu) documents attaching GPUs to serving containers. |
| Checkpoint a restartable embedding backfill | [Compute Engine Spot VMs](https://cloud.google.com/compute/docs/instances/spot) documents discounted pricing and possible preemption at any time. |

The lab's RAG quality thresholds, sample sizes, and unit costs are illustrative
release policy, not Google Cloud defaults or prices.

## Professional Data Engineer standard exam

Verified December 13, 2026 via Exa against Google's official exam page and
its English v4.2 standard exam guide. The guide lists approximate weights:

| Section | Approximate weight |
|---|---:|
| Designing data processing systems | 22% |
| Ingesting and processing the data | 25% |
| Storing the data | 20% |
| Preparing and using data for analysis | 15% |
| Maintaining and automating data workloads | 18% |

The standard exam lasts 120 minutes, costs US$200 plus applicable tax, and has
40–50 multiple-choice and multiple-select questions. It is offered in English
and Japanese, online or onsite with proctoring. The certification is valid for
two years. There are no formal prerequisites; Google recommends at least three
years of industry experience, including at least one year designing and managing
solutions on Google Cloud. The AEFS mock uses 50 original items at the upper end
of the official range. Renewal exams and Google Skills renewal are out of scope.

## Product name glossary

- **Vertex AI → Gemini Enterprise Agent Platform.** Use [Google's name-change
  crosswalk](https://docs.cloud.google.com/gemini-enterprise-agent-platform/vertex-ai-name-changes)
  to verify which agent and model features were renamed. Retain the exact
  wording of the linked exam guide when mapping its objectives. Do not assume
  every product name, API identifier, or guide changed at the same time.
