# SAP-C03 service-name glossary

Use these short names when working through the [SAP-C03 case studies](../tracks/sap-c03.json).
For the authoritative and non-exhaustive scope, see the [AWS service list](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/sap-03-in-scope-services.html).
Start with the [shared AWS glossary lesson](../lessons/01-aws-service-glossary/docs/en.md)
for account, security, and cost terminology.

| Short name | AWS name or feature | Decision cue |
|---|---|---|
| SQS / SNS | Amazon Simple Queue Service / Amazon Simple Notification Service | Queue durable work for a consumer vs. fan out a notification to multiple subscribers. |
| Kinesis / EventBridge | Amazon Kinesis Data Streams / Amazon EventBridge | Retained stream and replay vs. rule-based event routing. |
| Lambda / Step Functions | AWS Lambda / AWS Step Functions | Execute code vs. coordinate durable workflows and approvals. |
| ECS / EKS / ECR | Amazon Elastic Container Service / Amazon Elastic Kubernetes Service / Amazon Elastic Container Registry | Run containers or Kubernetes vs. store and scan image artifacts. |
| ALB / NLB | Application Load Balancer / Network Load Balancer | Route HTTP requests vs. transport-layer connections. |
| VPC Lattice / Service Connect | Amazon VPC Lattice / Amazon ECS Service Connect | Application networking across compatible scopes vs. ECS service discovery and connectivity. |
| Bedrock / Knowledge Bases / Guardrails | Amazon Bedrock and its Knowledge Bases and Guardrails capabilities | Managed model inference, retrieval orchestration, and content screening are different controls. |
| AgentCore | Amazon Bedrock AgentCore | Runtime hosts agents; Gateway exposes tools; Identity supports credential and identity flows. |
| SageMaker AI | Amazon SageMaker AI | Train and host ML models; use a supported inference endpoint for a deployed predictive model. |
| IAM / STS / KMS | AWS Identity and Access Management / AWS Security Token Service / AWS Key Management Service | Authorize actions, issue temporary sessions, and control cryptographic operations separately. |
| Organizations / Control Tower | AWS Organizations / AWS Control Tower | Group accounts and apply organizational controls vs. govern a landing zone and enroll accounts. |
| SCP / RCP | Service control policy / resource control policy | Cap permissions for affected principals vs. supported resources; neither grants access. |
| CloudTrail / Config | AWS CloudTrail / AWS Config | Record API activity vs. track supported resource configuration and evaluate rules. |
| WAF / Verified Access / Verified Permissions | AWS WAF / AWS Verified Access / Amazon Verified Permissions | Filter HTTP traffic, evaluate application entry context, or authorize an application action. |
| Direct Connect / TGW / Cloud WAN / PrivateLink | AWS Direct Connect / AWS Transit Gateway / AWS Cloud WAN / AWS PrivateLink | Dedicated connectivity, regional transit, managed wide-area connectivity, or narrow private service exposure. |
| S3 / EBS / EFS | Amazon Simple Storage Service / Amazon Elastic Block Store / Amazon Elastic File System | Object, block, and shared file interfaces are not interchangeable. |
| Aurora / DynamoDB | Amazon Aurora / Amazon DynamoDB | Managed relational database vs. key-oriented access and conditional writes. |
| Glue / Athena / Lake Formation | AWS Glue / Amazon Athena / AWS Lake Formation | Catalog and transform, query data, or govern supported lake access. |
| DMS / DataSync / Transform MGN | AWS Database Migration Service / AWS DataSync / AWS Transform MGN | Migrate compatible databases, move files/objects, or rehost servers. Transform MGN was previously called AWS Application Migration Service. |
| DRS / ARC / FIS | AWS Elastic Disaster Recovery / Amazon Application Recovery Controller / AWS Fault Injection Service | Replicate supported servers, coordinate traffic recovery, or test failures under controlled conditions. |
| IaC / CDK / StackSets | Infrastructure as code / AWS Cloud Development Kit / AWS CloudFormation StackSets | Define desired resources, synthesize templates, or roll out stacks across accounts and Regions. |
| CloudWatch / X-Ray / Systems Manager | Amazon CloudWatch / AWS X-Ray / AWS Systems Manager | Observe signals, trace requests, or run controlled operational tasks. |

**Version note:** SAP-C02 was used through November 16, 2026. SAP-C03 started
November 17, 2026; see the [official comparison](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/sap-03-comparison.html).
