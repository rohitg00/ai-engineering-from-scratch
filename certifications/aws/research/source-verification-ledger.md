# AWS source verification ledger

Checked through Exa (`exa-67e1`) on **2026-12-13**. Recheck public guides and
booking details before publishing any track. USD fees below are listed US
prices, not an estimate for other currencies or taxes. We do not use candidate
recall, exam dumps, or private exam material.

Track-specific verification: [AI Practitioner (AIF-C01)](aif-c01.md).

See the [SAP-C03 track verification](sap-c03-verification.md) for the source
of each domain's tasks, exam logistics, and the added AI/ML skill mapping.

| Verified | Source | Evidence used |
|---|---|---|
| 2026-12-13 | [EC2 purchasing options](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/instance-purchasing-options.html), [EC2 On-Demand Capacity Reservations](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-capacity-reservations.html) | For the SAA accelerator scenarios: Savings Plans discount eligible usage in exchange for an hourly spend commitment, not reserved capacity; Spot is interruptible; an On-Demand Capacity Reservation covers matching supported EC2 instance attributes in one Availability Zone. GPU usage and checkpoint costs in the fixture are synthetic, not AWS prices. |
| 2026-12-13 | [AWS guide index](https://docs.aws.amazon.com/aws-certification/latest/examguides/Welcome.html), [exam policies](https://aws.amazon.com/certification/policies/before-testing/) | Guide editions are identified by exam code; guides and booking details serve different purposes. |
| 2026-12-13 | [AIF-C01 guide](https://docs.aws.amazon.com/aws-certification/latest/ai-practitioner-01/ai-practitioner-01.html), [credential page](https://aws.amazon.com/certification/certified-ai-practitioner/) | AI and ML 20%; GenAI 24%; foundation model applications 28%; responsible AI 14%; security, compliance, and governance 14%. Listed US fee $100; 90 minutes. |
| 2026-12-13 | [AIP-C01 guide](https://docs.aws.amazon.com/aws-certification/latest/ai-professional-01/ai-professional-01.html), [credential page](https://aws.amazon.com/certification/certified-generative-ai-developer-professional/) | FM integration, data management and compliance 31%; implementation and integration 26%; safety, security and governance 20%; operational efficiency 12%; testing, validation and troubleshooting 11%. Listed US fee $300; 180 minutes; 75 questions. |
| 2026-12-13 | [SAP comparison](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/sap-03-comparison.html), [DVA comparison](https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/dva-03-comparison.html) | SAP-C03 delivery began November 17, 2026; DVA-C03 delivery began December 1, 2026. |
| 2026-12-13 | [MLA-C02 guide](https://docs.aws.amazon.com/aws-certification/latest/machine-learning-engineer-associate-02/machine-learning-engineer-associate-02.html), [AWS September updates](https://aws.amazon.com/blogs/training-and-certification/september-2026-new-offerings/), [MLA booking page](https://aws.amazon.com/certification/certified-machine-learning-engineer-associate/) | MLA-C02 beta delivery began September 29, 2026. AWS announced January 14, 2027 for general availability and final MLA-C01 retirement. The booking table says “ME1-C02” in one cell; the public guide and announcements identify the edition as MLA-C02. Check your language and booking listing. |
| 2026-12-13 | [CloudOps credential](https://aws.amazon.com/certification/certified-cloudops-engineer-associate/), [ML Specialty credential](https://aws.amazon.com/certification/certified-machine-learning-specialty/) | CloudOps Engineer - Associate is the updated SOA-C03 name, not a retroactive renaming of previously earned SysOps credentials. ML Specialty exam delivery ended March 31, 2026. |
| 2026-12-13 | [SCS-C03 guide](https://docs.aws.amazon.com/aws-certification/latest/security-specialty-03/security-specialty-03.html), [credential page](https://aws.amazon.com/certification/certified-security-specialty/) | Detection 16%; incident response 14%; infrastructure security 18%; identity and access management 20%; data protection 18%; security foundations and governance 14%. 65 questions (50 scored, 15 unscored); 170 minutes; passing scaled score 750 on 100-1,000; compensatory scoring; multiple choice, multiple response, ordering, and matching. Listed US fee $300; valid three years. SCS-C02 was in use through December 1, 2025 and SCS-C03 from December 2, 2025. |
| 2026-12-13 | [IAM best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html), [shared responsibility](https://aws.amazon.com/compliance/shared-responsibility-model/) | Temporary credentials for people and workloads; customer controls depend on the service and configuration. |
| 2026-12-13 | [SAA-C03 exam guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03.html), [credential page](https://aws.amazon.com/certification/certified-solutions-architect-associate/) | 150 USD, 130 minutes, 65 questions (50 scored, 15 unscored), multiple choice and multiple response, passing 720 on a 100–1,000 scale, valid for three years, delivered by Pearson VUE. |
| 2026-12-13 | [SAA-C03 secure domain](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03-domain1.html) | 30%. Tasks 1.1 secure access to resources; 1.2 secure workloads and applications; 1.3 data security controls. |
| 2026-12-13 | [SAA-C03 resilient domain](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03-domain2.html) | 26%. Tasks 2.1 scalable and loosely coupled architectures; 2.2 highly available and/or fault-tolerant architectures. |
| 2026-12-13 | [SAA-C03 high-performing domain](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03-domain3.html) | 24%. Tasks 3.1 storage; 3.2 elastic compute; 3.3 databases; 3.4 networking; 3.5 data ingestion and transformation. |
| 2026-12-13 | [SAA-C03 cost-optimized domain](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03-domain4.html) | 20%. Tasks 4.1 storage; 4.2 compute; 4.3 databases; 4.4 networking. |
| 2026-12-13 | [Lambda function URL authorization](https://docs.aws.amazon.com/lambda/latest/dg/urls-auth.html) | New AWS_IAM function URLs require both invocation permissions; use the function URL condition to restrict invocation paths. |
| 2026-12-13 | [AWS Regions and Availability Zones](https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-regions.html), [AWS Billing](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/what-is-billing.html) | Region and zone terminology; billing reports complement but do not replace resource inspection. |
| 2026-12-13 | [AWS Budgets](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html) | Billing and notifications can lag usage; an alert by itself is not a hard cap. |
| 2026-12-13 | [Amazon Bedrock overview](https://docs.aws.amazon.com/bedrock/latest/userguide/what-is-bedrock.html) | Bedrock offers managed foundation model access through multiple inference interfaces. The core does not pin a model catalog or promise region coverage. |
| 2026-12-13 | [AIP-C01 credential page](https://aws.amazon.com/certification/certified-generative-ai-developer-professional/), [AWS certification announcement](https://aws.amazon.com/blogs/training-and-certification/big-news-aws-expands-ai-certification-portfolio-and-updates-security-certification/) | 65 scored and 10 unscored items; multiple choice and multiple response; passing scaled score 750 of 100-1000; valid three years. The standard exam added Amazon Bedrock AgentCore in March 2026 after beta testing ended March 31, 2026. |
| 2026-12-13 | [AgentCore overview](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/what-is-bedrock-agentcore.html), [AgentCore Evaluations](https://aws.amazon.com/blogs/machine-learning/build-reliable-ai-agents-with-amazon-bedrock-agentcore-evaluations/) | Runtime sessions in isolated microVMs with a 15-minute default idle timeout and 8-hour maximum lifetime; Gateway targets and inbound/outbound auth; Memory strategies scoped by actor and session; evaluators at session, trace, and tool levels. |
| 2026-12-13 | [Guardrails components](https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails-components.html), [Bedrock API error codes](https://docs.aws.amazon.com/bedrock/latest/userguide/troubleshooting-api-error-codes.html) | Content filters, prompt attacks, denied topics, word filters, PII block or mask, contextual grounding; 429 throttling versus 503 capacity errors and retry guidance. |
| 2026-12-13 | [Bedrock pricing](https://aws.amazon.com/bedrock/pricing/), [Strands multi-agent patterns](https://strandsagents.com/docs/user-guide/sdk/multi-agent/multi-agent-patterns/) | Standard, Flex, Priority, Reserved, Batch, and Provisioned Throughput options; prompt caching; Strands agents-as-tools, workflow, graph, and swarm patterns. Lessons use synthetic prices, not current rates. |

## CloudOps Engineer - Associate (SOA-C03)

| Verified | Source | Evidence used |
|---|---|---|
| 2026-12-13 | [SOA-C03 exam guide](https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03.html), [AWS credential and booking page](https://aws.amazon.com/certification/certified-cloudops-engineer-associate/) | SOA-C03 is the updated CloudOps Engineer - Associate edition; 65 questions (50 scored, 15 unidentified unscored), 130 minutes, passing scaled score 720 (scale 100–1,000), US list fee $150, and three years of validity. |
| 2026-12-13 | [Domain 1](https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03-domain1.html), [Domain 2](https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03-domain2.html), [Domain 3](https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03-domain3.html), [Domain 4](https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03-domain4.html), [Domain 5](https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03-domain5.html) | Monitoring 22%, reliability 22%, deployment 22%, security 16%, networking 18%; the track maps assessments to the guide's public task statements. These weights apply to scored content. |
| 2026-12-13 | [Official in-scope AWS services](https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/soa-03-in-scope-services.html), [SOA-C02 / SOA-C03 comparison](https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03-comparison.html) | The scope list is non-exhaustive. Use the current exam-code edition and the track glossary for service names, not a SysOps SOA-C02 question bank. |

## Data Engineer - Associate (DEA-C01)

Verified December 13, 2026 directly against AWS public pages. The DEA-C01
lookup used direct official-source retrieval because the Exa MCP integration
was unavailable in this session.

| Source | Evidence used |
|---|---|
| [Certification and booking details](https://aws.amazon.com/certification/certified-data-engineer-associate/) | Associate level; 65 questions; 130 minutes; listed US fee $150; validity three years. Pearson VUE test center or online proctored. |
| [DEA-C01 guide](https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01.html), [revisions](https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/dea-01-revisions.html) | English guide revision 1.2 published November 26, 2026. Publication date is not a delivery cutover. 50 scored and 15 unscored items; AWS minimum passing scaled score 720 on a 100–1,000 scale. The local mock scores all items and has no scaled score. |
| [Domain 1](https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01-domain1.html): Data Ingestion and Transformation (34%) | 1.1 Perform data ingestion; 1.2 Transform and process data; 1.3 Orchestrate data pipelines; 1.4 Apply programming concepts. |
| [Domain 2](https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01-domain2.html): Data Store Management (26%) | 2.1 Choose a data store; 2.2 Understand data cataloging systems; 2.3 Manage the lifecycle of data; 2.4 Design data models and schema evolution. |
| [Domain 3](https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01-domain3.html): Data Operations and Support (22%) | 3.1 Automate data processing by using AWS services; 3.2 Analyze data by using AWS services; 3.3 Maintain and monitor data pipelines; 3.4 Ensure data quality. |
| [Domain 4](https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01-domain4.html): Data Security and Governance (18%) | 4.1 Apply authentication mechanisms; 4.2 Apply authorization mechanisms; 4.3 Ensure data encryption and masking; 4.4 Prepare logs for audit; 4.5 Understand data privacy and governance. |
| [In-scope services](https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/dea-01-in-scope-services.html) | Non-exhaustive. Includes S3 and S3 Tables, Glue and Lake Formation, Athena, EMR, Redshift, Aurora and DynamoDB, Kinesis Data Streams, managed delivery (Firehose), MSK, DMS, MWAA, Step Functions, EventBridge, CloudWatch, CloudTrail, KMS, Macie and Bedrock. Domain 4 also explicitly names IAM. |

Track-specific verification: [DevOps Engineer - Professional (DOP-C02)](dop-c02.md).

## Developer Associate (DVA-C03)

| Verified | Source | Evidence used |
|---|---|---|
| 2026-12-13 | [DVA-C03 guide](https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html), [credential page](https://aws.amazon.com/certification/certified-developer-associate/) | Development with AWS Services 30%; Security 26%; Testing and Deployment 22%; Troubleshooting and Optimization 22%. 65 questions (50 scored, 15 unscored); 130 minutes; listed US fee $150; scaled passing score 720; valid three years. DVA-C02 delivery ends November 30, 2026. Out of scope includes architecture design, CI/CD pipeline design, foundation model selection, prompt engineering, and RAG architecture design. |
| 2026-12-13 | [Lambda with SQS](https://docs.aws.amazon.com/lambda/latest/dg/services-sqs-configure.html), [Lambda quotas](https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html), [Kinesis quotas](https://docs.aws.amazon.com/streams/latest/dev/service-sizes-and-limits.html), [CodeDeploy configurations](https://docs.aws.amazon.com/codedeploy/latest/userguide/deployment-configurations.html), [Bedrock data protection](https://docs.aws.amazon.com/bedrock/latest/userguide/data-protection.html) | DVA-C03 lessons 130-149: queue visibility timeout at least six times the function timeout; 10,240 MB memory, 1,800-second timeout, five layers, and 4 KB environment variables; 1 MB/s or 1,000 records/s writes per provisioned shard; predefined canary, linear, and all-at-once configurations; Bedrock does not use prompts and completions to train models. |

## Machine Learning Engineer - Associate (MLA-C02)

Checked 2026-12-13 through Exa. No separate guide revision number is shown;
use the **MLA-C02** edition of the [public guide](https://docs.aws.amazon.com/aws-certification/latest/machine-learning-engineer-associate-02/machine-learning-engineer-associate-02.html)
and [PDF](https://docs.aws.amazon.com/pdfs/aws-certification/latest/machine-learning-engineer-associate-02/machine-learning-engineer-associate-02.pdf).
The [comparison](https://docs.aws.amazon.com/aws-certification/latest/machine-learning-engineer-associate-02/mla-02-comparison.html)
supplies the twelve task statements used in the track. Scope and naming follow
the [in-scope services](https://docs.aws.amazon.com/aws-certification/latest/machine-learning-engineer-associate-02/mla-02-in-scope-services.html)
and [service mentions](https://docs.aws.amazon.com/aws-certification/latest/machine-learning-engineer-associate-02/mla-02-service-mentions.html).

| Official content domain | Scored weight |
|---|---:|
| Data Preparation for ML and AI | 28% |
| ML Model and Foundation Model (FM) Development | 24% |
| Deployment and Orchestration of ML and AI Workflows | 24% |
| Operating, Monitoring, and Securing ML and AI Solutions | 24% |

The English beta opened for registration September 1, 2026 and for delivery
September 29. September 28 was the last day for MLA-C01 in English. The
[booking overview](https://aws.amazon.com/certification/certified-machine-learning-engineer-associate/)
shows **ME1-C02**, 85 questions, 170 minutes, US$75, Pearson VUE test center
or online proctoring, and three-year credential validity. The AWS [September
training update](https://aws.amazon.com/blogs/training-and-certification/september-2026-new-offerings/)
announces January 14, 2027 for GA delivery and the retirement of MLA-C01 in
Japanese, Korean, and Simplified Chinese. The booking page still said GA was
TBD; the [launch announcement](https://aws.amazon.com/blogs/training-and-certification/updates-to-aws-certified-machine-learning-engineer-associate-mla-c02/)
said early 2027. Verify live scheduling and language before booking.

AWS [exam policies](https://aws.amazon.com/certification/policies/before-testing/)
list US$150 standard Associate pricing. The guide describes 50 scored and 15
unscored questions and a 720 passing score on a 100–1,000 scale; do not use
those figures to infer the beta's scored-item split or infer a GA duration
from the beta. AEFS mocks explicitly match the beta length. Their
multiple-response items use four options because the AEFS schema requires
four; the AWS guide specifies five or more. Practice results are raw scores.

Each lesson links to official product documentation for its decision. Labs
use synthetic measurements, not claims about service quotas, availability,
or current prices. Check the selected model, Region, deployment mode, and
permission requirements in the linked docs before using live resources.
