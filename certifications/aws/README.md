# AWS Certification Curriculum

Build AWS foundations or choose a published exam route. These ten shared core
lessons run locally with Python 3 and do not require an AWS account, credentials,
an SDK, or paid usage. The [AI Practitioner route](#ai-practitioner),
[Solutions Architect Associate route](#solutions-architect-associate), and
other [published routes](#published-routes) each include a diagnostic
and at least one full mock. Use the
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

## Machine Learning Engineer - Associate (MLA-C02)

After ten shared foundations, the 25 dedicated lessons (55-79) cover data
preparation, model development, deployment and orchestration, and operations
and security. Finish by validating the release and rollback evidence for an
existing SageMaker AI and Bedrock workflow. Keep the [service-name glossary](mla-c02-service-glossary.md)
alongside the [official guide](https://docs.aws.amazon.com/aws-certification/latest/machine-learning-engineer-associate-02/machine-learning-engineer-associate-02.html).

The English beta is **85 questions, 170 minutes, US$75**. The public guide
uses **MLA-C02**; the AWS beta booking table displays **ME1-C02**. The
[AWS September update](https://aws.amazon.com/blogs/training-and-certification/september-2026-new-offerings/)
announces **January 14, 2027** for general availability; the
[booking page](https://aws.amazon.com/certification/certified-machine-learning-engineer-associate/)
still listed GA as TBD when checked. Confirm your language, date and format
before booking. AWS lists **US$150** as standard Associate pricing.

Take the **24-question diagnostic** before studying and the **two 85-question,
170-minute mocks** after the capstone. The mocks match the beta length, not a
promise about the GA exam. AEFS multiple-response items have **four options**;
AWS uses **five or more**. Scores are raw practice percentages, not AWS scaled
scores. [See verified sources and scope](research/source-verification-ledger.md#machine-learning-engineer--associate-mla-c02).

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
| MLA-C02 | [Machine Learning Engineer - Associate](tracks/mla-c02.json) · [Study on the site](https://aiengineeringfromscratch.com/certification?id=aws-mla-c02) | [Diagnostic (24)](assessments/mla-c02/diagnostic.json) + Full Mocks ([1](assessments/mla-c02/mock-01.json), [2](assessments/mla-c02/mock-02.json); 85 questions, 170 min each) | [MLA-C02 exam guide](https://docs.aws.amazon.com/aws-certification/latest/machine-learning-engineer-associate-02/machine-learning-engineer-associate-02.html) | 35 lessons |
| AIP-C01 | AWS Certified Generative AI Developer - Professional | Diagnostic (20) + Full Mocks (2 x 75, 180 min) | [AIP-C01 exam guide](https://docs.aws.amazon.com/aws-certification/latest/ai-professional-01/ai-professional-01.html) | 40 lessons |
| SCS-C03 | AWS Certified Security - Specialty | Diagnostic (18) + Full Mock (65, 170 min) | [SCS-C03 exam guide](https://docs.aws.amazon.com/aws-certification/latest/security-specialty-03/security-specialty-03.html) | 23 lessons |
| AIB-C01 | AWS Certified AI Business Strategist | Diagnostic (13) + Beta Mock (85, 170 min) | [AIB-C01 exam guide](https://docs.aws.amazon.com/aws-certification/latest/ai-business-strategist-01/ai-business-strategist-01.html) | 10 lessons |
| SAA-C03 | [Solutions Architect - Associate](https://aiengineeringfromscratch.com/certification?id=aws-saa-c03) | Diagnostic (17) + Full Mock (65, 130 min) | [SAA-C03 exam guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03.html) | 29 lessons |
| DVA-C03 | [Developer - Associate](https://aiengineeringfromscratch.com/certification?id=aws-dva-c03) | Diagnostic (12) + Full Mock (65, 130 min) | [DVA-C03 exam guide](https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html) | 26 lessons |
| SAP-C03 | [Solutions Architect - Professional](https://aiengineeringfromscratch.com/certification?id=aws-sap-c03) | Diagnostic (15) + Full Mock (75, 180 min) | [SAP-C03 exam guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03.html) | 28 lessons |
| DEA-C01 | [Data Engineer - Associate](https://aiengineeringfromscratch.com/certification?id=aws-dea-c01) | [Diagnostic](https://aiengineeringfromscratch.com/assessment?id=aws-dea-c01-diagnostic) + [Full Mock (65, 130 min)](https://aiengineeringfromscratch.com/assessment?id=aws-dea-c01-mock-01) | [DEA-C01 exam guide](https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01.html) | 16 lessons |
| SOA-C03 | [CloudOps Engineer - Associate](https://aiengineeringfromscratch.com/certification?id=aws-soa-c03) | Diagnostic (15) + Full Mock (65, 130 min) | [SOA-C03 exam guide](https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03.html) | 12 lessons |
| DOP-C02 | [DevOps Engineer - Professional](https://aiengineeringfromscratch.com/certification?id=aws-dop-c02) | [Diagnostic (20)](assessments/dop-c02/diagnostic.json) + [Full Mock (75, 180 min)](assessments/dop-c02/mock-01.json) | [DOP-C02 exam guide](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02.html) | 21 lessons |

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

The AIB-C01 route ([tracks/aib-c01.json](tracks/aib-c01.json), [interactive route](https://aiengineeringfromscratch.com/certification?id=aws-aib-c01)) starts with [lesson 80](lessons/80-aib-exam-and-decision-brief/docs/en.md) and includes a 13-question diagnostic, an original 85-question beta mock, and a strategy memo capstone. No AWS core lessons or service setup are required for this business-focused route. See the [AIB-C01 source ledger](research/aib-c01-source-verification.md) for the distinction between beta and general exam facts.

### Solutions Architect Associate

The [SAA-C03 route](tracks/saa-c03.json) contains seven shared foundations and
22 architecture lessons (100–121) on model serving, RAG ingestion and retrieval,
and accelerator cost decisions. Take the [diagnostic](assessments/saa-c03/diagnostic.json),
consult the [service glossary](saa-c03-glossary.md), deploy and remove the local
[MCP retrieval service](lessons/121-mcp-service-capstone/docs/en.md), and take the
[full mock](assessments/saa-c03/mock-01.json). The mock uses 20 secure, 16 resilient,
16 high-performing, and 13 cost-optimized questions to approximate the official
weights. All mock items count toward the raw practice score; the official exam
includes 15 unscored items.

### Solutions Architect Professional

The [SAP-C03 route](tracks/sap-c03.json) adds 18 AI workload case studies
(150–167) to the shared core. Take the [diagnostic](assessments/sap-c03/diagnostic.json),
build the [RAG and agent architecture packet](lessons/167-solution-architecture-packet/docs/en.md),
and take the [full mock](assessments/sap-c03/mock-01.json). Use the
[service glossary](research/sap-c03-service-glossary.md) alongside the route.

### Data Engineer Associate

The [DEA-C01 route](tracks/dea-c01.json) teaches exam objectives through AI
data pipelines: capture corpus changes, prepare model features and evaluation
logs, reconcile accelerator-serving costs, and publish a governed RAG corpus.
Start with [lesson 175](lessons/175-dea-exam-blueprint/docs/en.md) and finish with
the [offline RAG capstone](lessons/199-rag-data-pipeline-capstone/docs/en.md).

### CloudOps Engineer Associate

For SOA-C03, [start CloudOps here](lessons/200-cloudops-operator-workflow/docs/en.md)
and use the [blueprint](tracks/soa-c03.json) and [service glossary](tracks/soa-c03-service-glossary.md).

### DevOps Engineer Professional

The [DOP-C02 route](tracks/dop-c02.json) includes seven shared foundations
and 14 lessons (220–233) that follow a RAG workload through release and operations.
Start with the [service glossary](lessons/220-dop-orientation-and-glossary/docs/en.md#dop-c02-service-name-glossary)
and finish by rehearsing an inference rollout and recovery.

### Developer Associate (DVA-C03)

The route starts with shared core lessons 00-03, 06, and 08, then follows the
exam-specific lessons below in order. Each lab simulates AWS behavior locally.

- [130 — Map the DVA-C03 Developer Blueprint](lessons/130-dva-c03-exam-map/)
- [131 — Decouple Components with Queues, Topics, and Events](lessons/131-decoupling-and-event-patterns/)
- [132 — Retry SDK Calls Safely with Backoff and Idempotency](lessons/132-sdk-retries-and-idempotency/)
- [133 — Validate, Transform, and Stage APIs with API Gateway](lessons/133-api-gateway-validation-and-stages/)
- [134 — Process Ordered Streams with Kinesis Data Streams](lessons/134-streaming-data-with-kinesis/)
- [135 — Configure Lambda Functions and Reach Private Resources](lessons/135-lambda-configuration-and-vpc/)
- [136 — Handle Lambda Invocation Failures by Event Source](lessons/136-lambda-event-sources-and-failures/)
- [137 — Choose Data Stores and Query DynamoDB by Its Keys](lessons/137-dynamodb-keys-and-access-patterns/)
- [138 — Cache Reads and Expire Data on Purpose](lessons/138-caching-and-data-lifecycle/)
- [139 — Authenticate Users and Authorize Calls to AWS](lessons/139-application-auth-and-federation/)
- [140 — Encrypt Data and Keep Secrets and PII Out of Reach](lessons/140-encryption-and-sensitive-data/)
- [141 — Secure Applications That Call Managed AI Services](lessons/141-securing-ai-service-integrations/)
- [142 — Package Functions and Keep Configuration per Environment](lessons/142-packaging-and-environment-config/)
- [143 — Test with Events, Mocks, and AI-Assisted Tools](lessons/143-tests-events-and-ai-assisted-development/)
- [144 — Build Container Images and Deploy Them to ECS and EKS](lessons/144-container-images-and-orchestration/)
- [145 — Release Through Infrastructure as Code and CodePipeline](lessons/145-iac-and-pipelines/)
- [146 — Shift Traffic Safely and Roll Back Automatically](lessons/146-deployment-strategies-and-rollback/)
- [147 — Find Root Causes in Logs, Traces, and Deployment Output](lessons/147-root-cause-analysis/)
- [148 — Instrument Logs, Metrics, Traces, and Health Checks](lessons/148-observability-and-alerts/)
- [149 — Tune Concurrency and Performance, Then Prove Readiness](lessons/149-performance-and-readiness-capstone/)
