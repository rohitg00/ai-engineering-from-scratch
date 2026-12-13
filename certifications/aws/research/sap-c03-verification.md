# SAP-C03 source verification

Verified December 13, 2026 against official AWS sources. Only the
public blueprint and documentation are used; the scenarios and questions
do not derive from confidential exam content.

| Source | What it verifies |
|---|---|
| [SAP-C03 guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03.html) | Target candidate: at least two years designing and implementing AWS solutions. 65 scored plus 10 unscored items, 750 minimum scaled score on the 100–1,000 scale. Multiple-choice items have four options; multiple-response items have at least five. |
| [Credential and booking](https://aws.amazon.com/certification/certified-solutions-architect-professional/) | 180 minutes, 75 items, 300 USD base fee, Pearson VUE test center or online proctored delivery; certification is valid for three years. |
| [Domain 1](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain1.html) | 25%; tasks 1.1–1.5. Cloud design, AI/ML integration, hybrid, networking, data/storage/database. |
| [Domain 2](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain2.html) | 25%; tasks 2.1–2.5. Identity, encryption/key management, multi-account governance, compliance, responsible AI controls. |
| [Domain 3](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain3.html) | 15%; tasks 3.1–3.4. Pricing, network, allocation, storage and database cost. |
| [Domain 4](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain4.html) | 15%; tasks 4.1–4.3. Migration, disaster recovery, continuity and resiliency. |
| [Domain 5](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain5.html) | 20%; tasks 5.1–5.4. Infrastructure as code, delivery pipelines, observability and automation. |
| [C02/C03 comparison](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/sap-03-comparison.html) | SAP-C03 effective November 17, 2026. Below are the 11 added AI/ML-related skills identified in the comparison. |
| [In-scope service list](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/sap-03-in-scope-services.html) | Official service names and non-exhaustive scope. |

## Added AI/ML skills in the route

| Task | Added skills | Lessons |
|---|---|---|
| 1.2 | Bedrock application and multi-account integration; agents with tools (AgentCore); ML inference (SageMaker AI); RAG ingestion and retrieval (Knowledge Bases and vector stores). | 152, 153 |
| 2.5 | Content filtering and compliance (Guardrails); generative and agentic access controls (AgentCore Identity); human oversight and approvals (Step Functions). | 153 |
| 3.1 | Service-tier selection, batching, and caching for AI/ML. | 159 |
| 3.2 | AI/ML transfer cost, including cross-Region inference routing. | 152, 160 |
| 5.2 | AI/ML application evaluation and output validation. | 166 |
| 5.3 | Model and agent performance, inference latency and drift monitoring. | 166 |

The track mock uses the repository's four-option assessment shape for
multiple-response items, not the live exam's five-or-more-option shape. All
practice questions are scored; raw practice percentages do not map to the AWS
scaled score.

## Product references

- [Bedrock Knowledge Bases](https://docs.aws.amazon.com/bedrock/latest/userguide/knowledge-base.html),
  [Bedrock Guardrails](https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails.html),
  [AgentCore](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/what-is-bedrock-agentcore.html),
  and [Bedrock evaluations](https://docs.aws.amazon.com/bedrock/latest/userguide/evaluation.html)
- [Transit Gateway concepts](https://docs.aws.amazon.com/vpc/latest/tgw/what-is-transit-gateway.html),
  [cross-account KMS access](https://docs.aws.amazon.com/kms/latest/developerguide/key-policy-modifying-external-accounts.html),
  and [SCP scope](https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html)
- [Disaster recovery options](https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html),
  [FIS stop conditions](https://docs.aws.amazon.com/fis/latest/userguide/stop-conditions.html),
  and [CloudFormation StackSets](https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/what-is-cfnstacksets.html)
