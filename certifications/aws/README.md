# AWS Certification Curriculum

Build AWS foundations before studying an exam blueprint. These ten shared core
lessons run locally with Python 3 and do not require an AWS account, credentials,
an SDK, or paid usage. The AWS Certified Generative AI Developer - Professional
(AIP-C01), Security Specialty (SCS-C03) and Developer Associate (DVA-C03) routes
are published with diagnostics and full mocks; other exam routes are planned. Use the [official exam guides](https://docs.aws.amazon.com/aws-certification/latest/examguides/Welcome.html) for current scope.

This is an independent community curriculum. It is not affiliated with,
endorsed by, sponsored by, or authorized by AWS. It does not issue credentials
or guarantee a pass. Practice questions are original.

Start with [the learner guide](GETTING_STARTED.md) or use the
[AWS tutor skill](../../skills/aws-certification/SKILL.md). Exam and product
sources are recorded in the [verification ledger](research/source-verification-ledger.md).
This English-language program stays outside the EPUB/PDF and translation workflows.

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
| DVA-C03 | AWS Certified Developer - Associate | Diagnostic (12) + Full Mock (65, 130 min) | [DVA-C03 guide](https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html) | 26 lessons |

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
