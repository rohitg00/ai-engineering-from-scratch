# AWS service names for MLA-C02

The [MLA-C02 guide](https://docs.aws.amazon.com/aws-certification/latest/machine-learning-engineer-associate-02/mla-02-service-mentions.html)
explains that some AWS services appear by short name. Read the short names
in context: a service's technical role matters more than its brand. See the
[official in-scope list](https://docs.aws.amazon.com/aws-certification/latest/machine-learning-engineer-associate-02/mla-02-in-scope-services.html)
for additional services. This table covers the main services used in this route.

| When you see | Read it as | Why the distinction matters |
|---|---|---|
| S3; S3 Glacier | Amazon Simple Storage Service; S3 archival storage classes or the archival service named in the guide | Preserve original objects separately from curated datasets and check retrieval requirements for archived records. |
| Kinesis; Data Firehose; Managed Service for Apache Flink | Kinesis streaming services; managed delivery; managed stateful stream processing | A durable replayable stream, a buffered destination delivery, and a stateful window calculation solve different problems. |
| Glue; Glue Data Quality; Athena; Lake Formation | Catalog and data integration; data quality rules; SQL queries; lake governance | Schema, validation, queries and access policies are separate responsibilities. |
| OpenSearch Service; RDS with pgvector | Amazon OpenSearch Service; a supported Amazon RDS for PostgreSQL deployment with the pgvector extension | Compare search and filtering with relational access patterns. Original objects still need authoritative storage. |
| SageMaker AI | Amazon SageMaker AI | Distinguish the ML development and hosting service from individual features such as Processing, Feature Store, Model Registry, Pipelines, and Model Monitor. |
| Bedrock | Amazon Bedrock | Managed FM access plus supported customization, Knowledge Bases, Guardrails, and Prompt Management; these features are not interchangeable. |
| AgentCore | Amazon Bedrock AgentCore | Runtime hosts execution, Gateway connects supported tools, and Memory serves configured state needs. Authorization is not granted by agent state. |
| EventBridge; Step Functions; MWAA | Amazon EventBridge; AWS Step Functions; Amazon Managed Workflows for Apache Airflow | Event routing and scheduling differ from executing a managed workflow and from running existing Airflow DAGs. |
| Lambda; ECR; ECS; EKS | AWS Lambda; Amazon Elastic Container Registry, Elastic Container Service, and Elastic Kubernetes Service | Functions, container registries, container orchestration, and managed Kubernetes are distinct roles. |
| CodeBuild; CodePipeline; CodeDeploy | AWS CodeBuild, AWS CodePipeline, and AWS CodeDeploy | Running a build, orchestrating a release, and deploying supported targets are different stages. |
| CloudWatch; CloudTrail; X-Ray | Amazon CloudWatch; AWS CloudTrail; AWS X-Ray | Operational telemetry, API audit history, and distributed tracing each answer different incident questions. |
| IAM; KMS; VPC | AWS Identity and Access Management; AWS Key Management Service; Amazon Virtual Private Cloud | Call authorization, key authorization, and the network route are independent access decisions. |
| Secrets Manager; Inspector; Macie | AWS Secrets Manager; Amazon Inspector; Amazon Macie | Protect credentials, detect supported workload vulnerabilities, and discover sensitive data in supported S3 sources, respectively. |
| Budgets; Cost Explorer | AWS Budgets; AWS Cost Explorer | Set budget monitoring or actions and analyze spend patterns; neither proves that scaling meets an inference deadline. |

Start with the [shared AWS glossary lesson](lessons/01-aws-service-glossary/docs/en.md)
for core terminology. The [MLA-C02 route](tracks/mla-c02.json) applies these
names to decisions and tests.
