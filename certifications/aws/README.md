# AWS Certification Curriculum

Build AWS foundations before studying an exam blueprint. These ten shared core
lessons run locally with Python 3 and do not require an AWS account, credentials,
an SDK, or paid usage. The [AI Practitioner (AIF-C01)](#ai-practitioner),
[Generative AI Developer - Professional (AIP-C01)](#published-routes),
[Solutions Architect Associate (SAA-C03)](#solutions-architect-associate), and
[Security Specialty (SCS-C03)](#published-routes) routes
each include a diagnostic and full mock exams. Use the
[official exam guides](https://docs.aws.amazon.com/aws-certification/latest/examguides/Welcome.html)
for current scope.

This is an independent community curriculum. It is not affiliated with,
endorsed by, sponsored by, or authorized by AWS. It does not issue credentials
or guarantee a pass. Practice questions are original.

Start with [the learner guide](GETTING_STARTED.md) or use the
[AWS tutor skill](../../skills/aws-certification/SKILL.md). Exam and product
sources are recorded in the [verification ledger](research/source-verification-ledger.md).
This English-language program stays outside the EPUB/PDF and translation workflows.

## AI Practitioner

| Exam code | Track | Required route |
| --- | --- | --- |
| AIF-C01 | [AI Practitioner](tracks/aif-c01.json) | 15 lessons |

1. New to AWS? Read the optional [Cloud Practitioner bridge](CLOUD_PRACTITIONER_BRIDGE.md).
2. Take the [diagnostic](assessments/aif-c01/diagnostic.json) and start with [exam orientation](lessons/40-exam-orientation/docs/en.md).
3. Follow the required lessons in the [track manifest](tracks/aif-c01.json) and consult the [service glossary](SERVICE_GLOSSARY.md).
4. Complete the [pilot review capstone](lessons/54-ai-practitioner-capstone/docs/en.md) and take the [65-question full mock](assessments/aif-c01/mock-01.json).

The AIF-C01 guide is version 1.2, published October 29, 2026.
See the [track source ledger](research/aif-c01.md) for the December 13, 2026 check.
The 90-minute mock uses the curriculum's four-option assessment format and
scores all 65 items. The real exam includes 15 unidentified unscored items and
uses five or more options for multiple-response items. Raw practice percentages
are not AWS scaled scores and do not predict a pass.

All labs run offline. If you choose to repeat a decision live, first get sandbox
approval, choose a Region, estimate and approve total cost, and set spending
alerts. Alerts do not automatically cap spend. Use only non-sensitive fixtures,
name a teardown owner, and confirm that created resources, indexes, log storage,
and temporary access grants are removed when the work is done.

## Solutions Architect Associate

| Exam code | Route | Lessons |
|---|---|---|
| SAA-C03 | [Solutions Architect Associate](tracks/saa-c03.json) · [Interactive route](https://aiengineeringfromscratch.com/certification?id=aws-saa-c03) | 29 lessons |

The SAA-C03 route contains seven shared foundations and 22 architecture
lessons (100–121) that teach the exam objectives through model serving, RAG
ingestion and retrieval, and accelerator cost decisions. Take the [17-question diagnostic](assessments/saa-c03/diagnostic.json)
first. Use the [service-name glossary](saa-c03-glossary.md) as you review, then
deploy and remove the local [MCP retrieval service](lessons/121-mcp-service-capstone/docs/en.md)
and take the [65-question full mock](assessments/saa-c03/mock-01.json) in 130 minutes.
The mock uses 20 secure, 16 resilient, 16 high-performing, and 13 cost-optimized
questions, a whole-question approximation of the official weights. All mock
items count toward your raw practice score; the official exam includes 15
unscored items.
## Shared core

| Lesson | Focus |
|---|---|
| 00 | [Exam guides and versions](lessons/00-exam-guides-and-versions/docs/en.md) |
| 01 | [AWS service glossary](lessons/01-aws-service-glossary/docs/en.md) |
| 02 | [Accounts and Regions](lessons/02-accounts-and-regions/docs/en.md) |
| 03 | [IAM and temporary credentials](lessons/03-iam-and-temporary-credentials/docs/en.md) |
| 04 | [Cost guardrails](lessons/04-cost-guardrails/docs/en.md) |
| 05 | [Teardown and evidence](lessons/05-teardown-and-evidence/docs/en.md) |
| 06 | [Amazon Bedrock fundamentals](lessons/06-bedrock-fundamentals/docs/en.md) |
| 07 | [Model selection](lessons/07-model-selection/docs/en.md) |
| 08 | [Offline simulator harness](lessons/08-offline-simulator-harness/docs/en.md) |
| 09 | [Shared responsibility](lessons/09-shared-responsibility/docs/en.md) |

Follow the table in order on your first pass. The machine-readable prerequisites
are in [prerequisites.json](prerequisites.json).

## Published routes

| Exam | Credential | Assessments | Official guide | Route |
|---|---|---|---|---|
| AIP-C01 | AWS Certified Generative AI Developer - Professional | Diagnostic (20) + Full Mocks (2 x 75, 180 min) | [AIP-C01 exam guide](https://docs.aws.amazon.com/aws-certification/latest/ai-professional-01/ai-professional-01.html) | 40 lessons |
| SCS-C03 | AWS Certified Security - Specialty | Diagnostic (18) + Full Mock (65, 170 min) | [SCS-C03 exam guide](https://docs.aws.amazon.com/aws-certification/latest/security-specialty-03/security-specialty-03.html) | 23 lessons |

The AIP-C01 route is the shared core (00-09) followed by lessons 10-39. All labs
run offline against local fixtures. Optional live AWS exercises need your own
account, a cost ceiling from lesson 04, and a verified teardown from lesson 05.

| Lesson | Focus |
|---|---|
| 10 | [AIP-C01 blueprint and route](lessons/10-aip-exam-blueprint-and-route/docs/en.md) |
| 11 | [GenAI solution design](lessons/11-genai-solution-design/docs/en.md) |
| 12 | [Dynamic model routing and switching](lessons/12-dynamic-model-routing-and-switching/docs/en.md) |
| 13 | [Cross-Region resilience](lessons/13-cross-region-resilience/docs/en.md) |
| 14 | [Custom model lifecycle](lessons/14-custom-model-lifecycle/docs/en.md) |
| 15 | [Data validation and multimodal inputs](lessons/15-data-validation-and-multimodal-inputs/docs/en.md) |
| 16 | [Vector store design](lessons/16-vector-store-design/docs/en.md) |
| 17 | [Chunking, embeddings, and hybrid search](lessons/17-chunking-embeddings-and-hybrid-search/docs/en.md) |
| 18 | [Query handling and retrieval access](lessons/18-query-handling-and-retrieval-access/docs/en.md) |
| 19 | [Prompt management and governance](lessons/19-prompt-management-and-governance/docs/en.md) |
| 20 | [Strands Agents and Agent Squad](lessons/20-strands-agents-and-agent-squad/docs/en.md) |
| 21 | [Safeguarded agent workflows](lessons/21-safeguarded-agent-workflows/docs/en.md) |
| 22 | [MCP servers on Lambda and ECS](lessons/22-mcp-servers-on-lambda-and-ecs/docs/en.md) |
| 23 | [AgentCore Runtime, Gateway, and Memory](lessons/23-agentcore-runtime-gateway-memory/docs/en.md) |
| 24 | [FM API integration patterns](lessons/24-fm-api-integration-patterns/docs/en.md) |
| 25 | [Model deployment and capacity](lessons/25-model-deployment-and-capacity/docs/en.md) |
| 26 | [Enterprise integration architecture](lessons/26-enterprise-integration-architecture/docs/en.md) |
| 27 | [Amazon Bedrock Guardrails](lessons/27-bedrock-guardrails/docs/en.md) |
| 28 | [Prompt injection and output validation](lessons/28-prompt-injection-and-output-validation/docs/en.md) |
| 29 | [Data security and privacy](lessons/29-data-security-and-privacy/docs/en.md) |
| 30 | [AI governance and responsible AI](lessons/30-ai-governance-and-responsible-ai/docs/en.md) |
| 31 | [GenAI monitoring and observability](lessons/31-genai-monitoring-and-observability/docs/en.md) |
| 32 | [Token and cost optimization](lessons/32-token-and-cost-optimization/docs/en.md) |
| 33 | [Latency and throughput optimization](lessons/33-latency-and-throughput-optimization/docs/en.md) |
| 34 | [Retrieval and pipeline performance](lessons/34-retrieval-and-pipeline-performance/docs/en.md) |
| 35 | [GenAI evaluation systems](lessons/35-genai-evaluation-systems/docs/en.md) |
| 36 | [RAG and agent evaluation](lessons/36-rag-and-agent-evaluation/docs/en.md) |
| 37 | [Troubleshooting GenAI applications](lessons/37-troubleshooting-genai-applications/docs/en.md) |
| 38 | [AIP-C01 scenario strategy and review](lessons/38-aip-scenario-strategy-and-review/docs/en.md) |
| 39 | [Capstone: guarded Strands agent on AgentCore](lessons/39-agentcore-agent-capstone/docs/en.md) |

Take the [diagnostic](assessments/aip/diagnostic.json) before lesson 10, the
[first mock](assessments/aip/mock-01.json) after lesson 37, and the
[second mock](assessments/aip/mock-02.json) after the capstone. The route,
domain weights, and study plans are in [tracks/aip.json](tracks/aip.json).

The SCS-C03 route ([tracks/scs-c03.json](tracks/scs-c03.json), [interactive route](https://aiengineeringfromscratch.com/certification?id=aws-scs-c03)) contains six shared foundations and 17 security lessons
(240–256). Take the [18-question diagnostic](assessments/scs-c03/diagnostic.json)
first. Finish with the [evidence bundle capstone](lessons/256-security-specialty-capstone/docs/en.md)
and the [65-question full mock](assessments/scs-c03/mock-01.json) in 170 minutes.
The mock uses 10 detection, 9 incident response, 12 infrastructure security,
13 identity and access management, 12 data protection, and 9 governance
questions, a whole-question approximation of the official weights. All mock
items count toward your raw practice score; the official exam includes 15
unscored items. The official exam also uses ordering and matching items, which
this mock does not reproduce.
