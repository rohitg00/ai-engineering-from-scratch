# Google Cloud certification curriculum

Independent community preparation for Google Cloud certifications.
**Generative AI Leader (`GAI-L`)** is published with 11 lessons, a 12-question
diagnostic, a 50-question full mock, and a [Cloud Digital Leader bridge guide](CLOUD_DIGITAL_LEADER_BRIDGE.md).
**Associate Cloud Engineer (`ACE`)** is published with seven lessons, a
12-question diagnostic, a 50-question full mock, and a credential-free Cloud
Run MCP policy retrieval capstone for an AI agent.
**Professional Cloud Architect (`PCA`)** is published with seven lessons, a
12-question diagnostic, a 56-question full mock, and two [original cases](PCA_CASEBOOK.md).

**Professional Data Engineer (`PDE`)** is published with ten lessons, a
12-question diagnostic, a 50-question full mock, and an offline data platform
release rehearsal.
**Professional Machine Learning Engineer (`PMLE`)** is published with eight
lessons, a 12-question diagnostic, a 55-question full mock, and a credential-free
ML release capstone. The route follows the English guide dated June 1, 2026.

**Professional Cloud DevOps Engineer (`DEVOPS`)** is published with seven
lessons, a 12-question diagnostic, a 50-question full mock, and an offline
production release rehearsal.

**Professional Agentic Architect (`PAA`)** is published with 25 lessons, a
deployed ADK + MCP capstone, a 15-question diagnostic, and two 55-question full
mocks.

This is an independent community curriculum. It is not affiliated with, endorsed
by, sponsored by, or authorized by Google. It does not issue credentials or
guarantee a passing result.

## Published tracks

| Code | Credential | Assessments | Official guide | Route |
|---|---|---|---|---|
| GAI-L | [Google Cloud Generative AI Leader](tracks/gai-l.json) | Diagnostic (12) + Full Mock (50, 90 min) | [Exam guide PDF](https://services.google.com/fh/files/misc/generative_ai_leader_exam_guide_english.pdf) | 11 lessons |
| ACE | [Google Cloud Associate Cloud Engineer](tracks/ace.json) | Diagnostic (12) + Full Mock (50, 120 min) | [Standard exam guide PDF](https://services.google.com/fh/files/misc/associate_cloud_engineer_exam_guide_english.pdf) | 7 lessons |
| PCA | [Google Cloud Professional Cloud Architect](tracks/pca.json) | Diagnostic (12) + Full Mock (56, 120 min) | [Standard exam guide PDF](https://services.google.com/fh/files/misc/professional_cloud_architect_exam_guide_english.pdf) | 7 lessons |
| PDE | [Google Cloud Professional Data Engineer](tracks/pde.json) | Diagnostic (12) + Full Mock (50, 120 min) | [Standard exam guide v4.2](https://services.google.com/fh/files/misc/professional_data_engineer_exam_guide_english.pdf) | 10 lessons |
| PMLE | [Google Cloud Professional Machine Learning Engineer](tracks/pmle.json) | Diagnostic (12) + Full Mock (55, 120 min) | [June 1, 2026 exam guide PDF](https://services.google.com/fh/files/misc/professional_machine_learning_engineer_exam_guide_english_new.pdf) | 8 lessons |
| DEVOPS | [Google Cloud Professional Cloud DevOps Engineer](tracks/devops.json) | Diagnostic (12) + Full Mock (50, 120 min) | [November 23, 2026 English guide PDF](https://services.google.com/fh/files/misc/112326_professional_cloud_devops_engineer_exam_guide_english.pdf) | 7 lessons |
| PAA | [Professional Agentic Architect](tracks/google-paa.json) | Diagnostic (15) + 2 Full Mocks (55 each, 120 min) | [Exam guide PDF](https://services.google.com/fh/files/misc/professional_agentic_architect_exam_guide_english.pdf) | 25 lessons |

## Lesson index

### Shared Wave 1 foundations (`00`-`05`)
- [00 - Separate Generative AI Capabilities from Foundation Model Limits](lessons/00-generative-ai-and-model-limits/)
- [01 - Select the Right Google Foundation Model for the Workload](lessons/01-gemini-models-and-model-selection/)
- [02 - Control Model Behavior with Prompt Design, Context, and Sampling](lessons/02-prompts-and-context/)
- [03 - Anchor Outputs in Verified Evidence with Grounding and RAG](lessons/03-grounding-and-retrieval/)
- [04 - Evaluate Model Outputs and Design Human-in-the-Loop Controls](lessons/04-output-evaluation-and-human-review/)
- [05 - Govern AI Systems with Responsible AI, Privacy Controls, and SAIF](lessons/05-responsible-ai-and-data-governance/)

### Generative AI Leader (`30`-`34`)
- [30 - Choose the Right Google Cloud Generative AI Product Tier](lessons/30-google-cloud-product-selection/)
- [31 - Prioritize High-Value Generative AI Use Cases and Workflows](lessons/31-use-case-and-workflow-prioritization/)
- [32 - Drive Generative AI Adoption and Change Management](lessons/32-adoption-and-change-management/)
- [33 - Measure Generative AI Business Value, Cost Drivers, and ROI](lessons/33-business-value-and-success-metrics/)
- [34 - Design an Executive Generative AI Rollout Strategy Capstone](lessons/34-leader-rollout-strategy-capstone/)

### Professional Agentic Architect (`20`-`38`)
- [20 - Agent Patterns and Orchestration](lessons/20-agent-patterns-and-orchestration/)
- [21 - Low-Code Agent Design](lessons/21-low-code-agent-design/)
- [22 - Enterprise Data and Workflow Integrations](lessons/22-enterprise-data-and-workflow-integrations/)
- [23 - Coding Agents on Google Cloud](lessons/23-coding-agents-on-google-cloud/)
- [24 - Repository Instructions and Reusable Skills](lessons/24-repository-instructions-and-reusable-skills/)
- [25 - MCP Tool Contracts](lessons/25-mcp-tool-contracts/)
- [26 - ADK Agent Development](lessons/26-adk-agent-development/)
- [27 - State and Sessions](lessons/27-state-and-sessions/)
- [28 - Multimodal and Structured Agent Inputs](lessons/28-multimodal-and-structured-agent-inputs/)
- [29 - A2A Delegation](lessons/29-a2a-delegation/)
- [30 - Agent Runtime Deployment](lessons/30-agent-runtime-deployment/)
- [31 - Cloud Run Deployment](lessons/31-cloud-run-deployment/)
- [32 - Agent Evaluation Datasets and Rubrics](lessons/32-agent-evaluation-datasets-and-rubrics/)
- [33 - Regression Testing and Trace Debugging](lessons/33-regression-testing-and-trace-debugging/)
- [34 - Latency, Cost, and Rollout Controls](lessons/34-latency-cost-and-rollout-controls/)
- [35 - Agent Identity and Policy Boundaries](lessons/35-agent-identity-and-policy-boundaries/)
- [36 - Secrets, Prompt Injection, and Data Boundaries](lessons/36-secrets-prompt-injection-and-data-boundaries/)
- [37 - Human Approval, Auditability, and Governance](lessons/37-human-approval-auditability-and-governance/)
- [38 - Architect Capstone: Deployed ADK and MCP Agent](lessons/38-architect-capstone-deployed-adk-mcp/)

### Associate Cloud Engineer (`40`–`46`)
- [40 — Set Up Projects, Billing, and Quotas](lessons/40-projects-billing-and-quotas/)
- [41 — Choose and Deploy Google Cloud Compute](lessons/41-compute-and-deployment/)
- [42 — Plan and Deploy Storage and Data Services](lessons/42-storage-and-data-solutions/)
- [43 — Implement Networking and Review Infrastructure as Code](lessons/43-networking-and-infrastructure-as-code/)
- [44 — Operate and Troubleshoot Google Cloud Services](lessons/44-operating-cloud-solutions/)
- [45 — Manage IAM and Keyless Workload Identity](lessons/45-iam-and-workload-identity/)
- [46 — Ship an Authenticated MCP Service on Cloud Run](lessons/46-cloud-run-mcp-service-capstone/)

### Professional Machine Learning Engineer (`80`–`87`)
- [80 — Plan a Production ML Project](lessons/80-ml-lifecycle-and-exam-orientation/)
- [81 — Choose Low-Code Models and AI APIs](lessons/81-low-code-model-and-api-selection/)
- [82 — Prepare ML Data and Track Experiments](lessons/82-data-features-and-experiments/)
- [83 — Scale Training and Tune Models](lessons/83-training-systems-and-tuning/)
- [84 — Serve, Scale, and Roll Back Models](lessons/84-inference-scaling-and-rollout/)
- [85 — Orchestrate ML Pipelines and Retraining](lessons/85-ml-pipelines-and-retraining/)
- [86 — Monitor and Protect AI Solutions](lessons/86-model-monitoring-and-responsible-ai/)
- [87 — Capstone: Release a Monitored ML Model](lessons/87-ml-release-capstone/)

The route reuses the shared [Agent Runtime](lessons/30-agent-runtime-deployment/),
[Cloud Run](lessons/31-cloud-run-deployment/), [MCP contract](lessons/25-mcp-tool-contracts/),
and [responsible AI](lessons/05-responsible-ai-and-data-governance/) lessons as optional
deep dives. The required route does not assume prior agent engineering experience.

### Professional Cloud Architect (`60`–`66`)
- [60 — Turn Cloud Requirements into Architecture Decisions](lessons/60-architecture-requirements-and-tradeoffs/)
- [61 — Provision Hybrid Infrastructure and AI Workloads](lessons/61-hybrid-infrastructure-and-ai-workloads/)
- [62 — Design Cloud Trust Boundaries and Prove Compliance](lessons/62-cloud-trust-boundaries-and-compliance/)
- [63 — Optimize Cloud Processes and Unit Economics](lessons/63-process-optimization-and-cost/)
- [64 — Ship a Cloud Migration with Evidence Gates](lessons/64-migration-and-implementation-gates/)
- [65 — Operate Cloud Services with SLOs and Recovery Drills](lessons/65-reliability-and-operations/)
- [66 — Defend a Cloud Architecture Packet](lessons/66-cloud-architecture-packet-capstone/)

### Professional Cloud DevOps Engineer (`100`–`105`, `119`)
- [100 — Govern DevOps Environments](lessons/100-govern-devops-environments/)
- [101 — Build and Secure Delivery Pipelines](lessons/101-build-and-secure-delivery/)
- [102 — Release Applications, Infrastructure, and Models](lessons/102-release-apps-infrastructure-and-models/)
- [103 — Manage Service Reliability and Incidents](lessons/103-manage-service-reliability/)
- [104 — Observe and Troubleshoot Workloads](lessons/104-observe-and-troubleshoot-workloads/)
- [105 — Optimize Performance and Cost](lessons/105-optimize-performance-and-cost/)
- [119 — Rehearse a Production DevOps Release](lessons/119-devops-release-capstone/)

### Professional Data Engineer (`120`–`128`, `139`)

- [120 — Design a Governed Data Platform](lessons/120-data-system-design/)
- [121 — Validate a Data Migration and Cutover](lessons/121-data-migration-validation/)
- [122 — Build a Replayable Batch Pipeline](lessons/122-batch-data-pipelines/)
- [123 — Process Late and Duplicate Events](lessons/123-streaming-data-pipelines/)
- [124 — Choose Storage from Access Patterns](lessons/124-data-storage-selection/)
- [125 — Design a Warehouse and Governed Data Lake](lessons/125-warehouse-and-lake-design/)
- [126 — Serve and Share Analytics Safely](lessons/126-analytics-and-data-sharing/)
- [127 — Prepare Point-in-Time Features and RAG Documents](lessons/127-data-for-ml-and-rag/)
- [128 — Operate and Recover Data Workloads](lessons/128-data-workload-operations/)
- [139 — Verify a Data Platform Release](lessons/139-data-platform-capstone/)

## Onboarding and authoring

- Start with [GETTING_STARTED.md](GETTING_STARTED.md) or the [Google certification tutor skill](../../skills/google-certification/SKILL.md).
- Compare overlap with Cloud Digital Leader in [CLOUD_DIGITAL_LEADER_BRIDGE.md](CLOUD_DIGITAL_LEADER_BRIDGE.md).
- Check the [source verification ledger](research/source-verification-ledger.md) for verified exam guide URLs and Vertex AI -> Gemini Enterprise Agent Platform naming notes.
- This program ships on GitHub and the website, outside the EPUB/PDF book workflow and machine-translation pipelines.
