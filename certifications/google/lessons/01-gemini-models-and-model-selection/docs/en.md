# Select the Right Google Foundation Model for the Workload

> Choosing a foundation model is a tradeoff across modality, context window, cost, latency, customization, and data governance, not a contest for the largest flagship model.

**Type:** Learn
**Languages:** Python
**Prerequisites:** [Separate Generative AI Capabilities from Foundation Model Limits](../../00-generative-ai-and-model-limits/)
**Time:** ~60 minutes

## Learning Objectives

- Match business use cases to Google's four foundation model families: Gemini, Gemma, Imagen, and Veo.
- Evaluate candidate foundation models across modality, context window, security, availability and reliability, cost, performance, fine-tuning, and customization.
- Explain how Model Garden on Gemini Enterprise Agent Platform supports Google Cloud's open approach across first-party, open, and partner models.
- Distinguish managed API consumption from self-hosted open-weight deployment for latency, residency, and control constraints.
- Translate legacy Vertex AI model-hosting names to their current Gemini Enterprise Agent Platform names without losing exam accuracy.
- Validate a model-selection matrix with dated official documentation and measured benchmark gates.

## The Problem

A media and e-commerce company wants to launch three AI features in the same quarter: a multimodal catalog assistant that reads product photos and long supplier PDFs, a studio tool that generates seasonal hero imagery and short social video clips, and an offline warehouse scanner classifier that must run inside a restricted regional environment with predictable cost.

The product team initially proposes calling a single flagship Gemini model for every feature. The design breaks down immediately: text-centered chat models do not replace dedicated high-resolution image and video generators for brand campaigns, and routing high-volume offline edge scans through a flagship hosted endpoint blows past both latency and cost targets.

Google Cloud's certification exams test whether you can match each workload to the right model family and hosting option using explicit criteria rather than brand familiarity.

## The Concept

### Google's four foundation model families

Section 1.4 of the Generative AI Leader exam guide highlights four first-party model families, each built for a distinct modality and operating envelope:

| Model family | Primary modality and role | Best fit |
|---|---|---|
| **Gemini** | Multimodal foundation model family (text, code, images, audio, video, long context) | Reasoning, document and video analysis, summarization, coding, agent orchestration, and enterprise chat |
| **Gemma** | Lightweight open-weight model family derived from Gemini research | Self-hosted, customizable, edge, or strictly isolated deployments where you control weights and hosting |
| **Imagen** | High-fidelity image generation and editing model family | Marketing visuals, product concept mockups, brand-consistent image editing, and studio assets |
| **Veo** | High-definition video generation model family | Short promotional clips, storyboards, visual effects prototyping, and creative media workflows |

Within the Gemini family, Google also provides distinct capability tiers (for example, Flash tiers optimized for high speed and low cost versus Pro tiers optimized for deeper reasoning and complex multimodal synthesis). Exact model numbers, pricing, and context limits evolve over time, so treat tier roles as durable architecture principles and verify specific model IDs against current official documentation.

### Eight criteria for choosing a foundation model

The exam guide names eight concrete factors for selecting a foundation model for a business use case:

1. **Modality:** Does the workload need text, code, images, audio, video, or multimodal reasoning across several formats at once?
2. **Context window:** How much source material (long contracts, codebases, hours of audio or video) must fit in a single request?
3. **Security:** What data residency, encryption, VPC controls, and zero-data-retention guarantees are required?
4. **Availability and reliability:** Does the workload require enterprise SLAs, multi-region failover, and provisioned throughput?
5. **Cost:** What is the per-request or per-token cost at expected production volume, including input caching or batching?
6. **Performance:** Does the model meet measured accuracy, reasoning quality, and latency targets on representative examples?
7. **Fine-tuning:** Does the task require supervised tuning on domain examples to achieve consistent style, format, or specialized terminology?
8. **Customization:** Does the team need open weights (such as Gemma) to modify, quantize, or host the model inside a custom runtime?

### Model Garden and Google Cloud's open approach

Enterprise teams rarely standardize on a single model forever. **Model Garden on Gemini Enterprise Agent Platform** (formerly Vertex AI Model Garden) provides a single discovery, evaluation, and deployment catalog spanning:

- **First-party Google models:** Gemini, Imagen, Veo, and specialized Google models.
- **Open models:** Gemma and community open-weight models that teams can tune and deploy on managed or self-managed infrastructure.
- **Partner third-party models:** Leading external models (such as Anthropic Claude) offered as managed APIs inside the customer's Google Cloud billing, IAM, and logging boundary.

```mermaid
flowchart LR
    W["Workload Requirements"] --> M{"Primary Modality?"}
    M -->|"Text / Code / Multimodal"| G{"Need Open Weights / Self-Hosting?"}
    M -->|"Image Generation / Editing"| I["Imagen"]
    M -->|"Video Generation"| V["Veo"]
    G -->|"Yes"| GM["Gemma via Model Garden"]
    G -->|"No"| GE{"Latency / Cost vs Complex Reasoning?"}
    GE -->|"High Volume / Fast"| GF["Gemini Flash Tier"]
    GE -->|"Deep Reasoning / Complex"| GP["Gemini Pro Tier"]
```

### Product name crosswalk (checked 2026-12-11)

Google renamed several Vertex AI surfaces under **Gemini Enterprise Agent Platform** (often shortened to **Agent Platform** in the exam guide). Keep both names mapped so you recognize legacy references and current documentation:

- Vertex AI Platform -> **Gemini Enterprise Agent Platform** (Agent Platform)
- Vertex AI Model Garden -> **Gemini Enterprise Agent Platform Model Garden**
- Vertex AI MaaS -> **Model as a Service on Gemini Enterprise Agent Platform**
- Vertex AI Studio -> **Agent Studio on Gemini Enterprise Agent Platform**

## Build It

Build a model-selection decision matrix for a multi-workload enterprise portfolio. For each workload:

1. Declare required modalities, minimum context window, latency ceiling, budget ceiling, and whether open weights are required.
2. Score at least two candidate models from Google's catalog (Gemini, Gemma, Imagen, Veo, or a partner model in Model Garden).
3. Enforce hard gates first (modality match, security/open-weight requirement, latency and cost limits), then pick the lowest-cost model that clears the quality threshold.
4. Record a verification date and official documentation URL for every changeable model capability claim.

## Interactive Lab

Adjust modality demand and customization or latency pressure to compare Gemini, Gemma, Imagen, and Veo fit across workloads.

```figure
google-01-gemini-model-fit
```

## Practice Lab

Run the local model-selection validator against the shipped e-commerce catalog portfolio, then test failure modes: pick Gemini for a dedicated video-generation task when Veo passes, choose a model whose context window is smaller than the workload requirement, or omit open-weight constraints for an isolated edge workload.

## Shipped Artifact

`outputs/model-selection-matrix.json` contains a dated selection record for three workloads (multimodal catalog analysis, seasonal image and video studio, and isolated warehouse edge classification), scoring candidate models against all eight exam criteria.

## Verify It

Run the deterministic validator and test suite:

```bash
cd certifications/google/lessons/01-gemini-models-and-model-selection/code
python3 main.py
python3 -m unittest discover tests -v
```

The validator rejects modality mismatches, context-window shortfalls, open-weight violations, missing official evidence, and selections that pick a more expensive model when a cheaper candidate clears every quality and latency gate.

## Capstone Connection

In Generative AI Leader, model selection directly drives product fit and unit economics in your capstone rollout proposal. In Professional Agentic Architect, choosing between fast routing models and deeper reasoning models inside ADK agents determines both latency budgets and agent cost controls.

## Use It

Apply this compact checklist before locking a model into any design:

```text
Workload:
Required modalities:
Minimum context window (tokens):
Open-weight or self-hosted required (yes/no):
Latency SLA (ms) and quality gate (%):
Candidate models evaluated:
Selected model and why cheaper/smaller models failed:
Official documentation verified on:
```

## Exam Decision Patterns

- Questions asking for text, code, audio, image, or video understanding in one workflow point to **Gemini** multimodal models.
- Questions requiring lightweight, customizable, open-weight, or on-device / self-hosted execution point to **Gemma**.
- Questions focused on creating or editing photorealistic marketing images point to **Imagen**.
- Questions focused on generating video clips or storyboards from text or image prompts point to **Veo**.
- Questions asking how Google Cloud supports multi-model choice without leaving IAM and billing boundaries point to **Model Garden on Gemini Enterprise Agent Platform**.

## Common Traps

- Picking a flagship reasoning model for high-volume classification when a faster, lower-cost tier meets the quality bar.
- Confusing Gemma (open-weight model family) with Gemini (Google's proprietary flagship multimodal family).
- Assuming Model Garden only hosts Google first-party models; it also hosts open and third-party partner models.
- Hardcoding specific model prices or preview version numbers instead of verifying current docs before launch.

## Exercises

1. Map four real workflows in your team to Gemini, Gemma, Imagen, or Veo and state which of the eight selection criteria drove each choice.
2. Identify one scenario where a third-party partner model in Model Garden is preferable to a first-party model, and explain the governance benefit of consuming it inside Google Cloud.
3. Compare a fast Gemini tier against a higher-reasoning tier on ten representative prompts and record the accuracy and cost difference.
4. Translate five legacy Vertex AI feature names from an older architecture doc into their current Gemini Enterprise Agent Platform names.

## Key Terms

| Term | Meaning |
|---|---|
| Gemini | Google's flagship multimodal foundation model family for reasoning across text, code, images, audio, and video |
| Gemma | Google's family of lightweight, open-weight models built from Gemini research for customizable and self-hosted deployments |
| Imagen | Google's text-to-image generation and editing model family |
| Veo | Google's high-definition video generation model family |
| Model Garden | The catalog on Gemini Enterprise Agent Platform for discovering, tuning, and deploying first-party, open, and partner models |
| Context window | The maximum number of input tokens a model can process in a single request |
| Fine-tuning | Adapting a pre-trained foundation model's weights on domain-specific labeled examples |

## Further Reading

- [Google Cloud Generative AI Leader exam guide](https://services.google.com/fh/files/misc/generative_ai_leader_exam_guide_english.pdf)
- [Model Garden on Gemini Enterprise Agent Platform](https://cloud.google.com/model-garden)
- [Vertex AI to Gemini Enterprise Agent Platform name changes](https://docs.cloud.google.com/gemini-enterprise-agent-platform/vertex-ai-name-changes)
- [Gemini models documentation](https://ai.google.dev/gemini-api/docs/models)
