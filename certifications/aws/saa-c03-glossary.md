# SAA-C03 service-name glossary

Exam guide edition SAA-C03, verified December 13, 2026. AWS may use shorter
service names in questions. Start with the [official service mentions](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/saa-service-mentions.html)
and the shared [exam guide version lesson](lessons/00-exam-guides-and-versions/docs/en.md)
before comparing newer or renamed credentials.

| Short name | Full name | Distinction to remember |
|---|---|---|
| IAM | AWS Identity and Access Management | Trust decides who can assume a role; permissions decide what it can do. |
| STS | AWS Security Token Service | Issues temporary credentials; it does not create permanent access keys. |
| Identity Center | AWS IAM Identity Center | Workforce access is separate from application runtime identity. |
| Organizations / SCP | AWS Organizations / service control policy | SCPs bound available permissions; they do not grant them. |
| KMS | AWS Key Management Service | Key authorization is separate from object authorization. |
| VPC | Amazon Virtual Private Cloud | A route is separate from firewall and service permissions. |
| PrivateLink | AWS PrivateLink | Private service connectivity without full VPC routing. |
| S3 | Amazon Simple Storage Service | Object storage, not a mounted POSIX filesystem. |
| EBS | Amazon Elastic Block Store | Zonal block storage for attached workloads. |
| EFS | Amazon Elastic File System | Shared file access for Linux workloads. |
| ALB / NLB | Application Load Balancer / Network Load Balancer | HTTP routing versus transport-layer use cases. |
| WAF / Shield | AWS WAF / AWS Shield | Request filtering and DDoS protection address different concerns. |
| CloudFront | Amazon CloudFront | Content delivery and edge caching, unlike Global Accelerator. |
| Route 53 | Amazon Route 53 | DNS responses can be cached after a routing change. |
| Global Accelerator | AWS Global Accelerator | Static entry addresses and routing, not content caching. |
| Transit Gateway | AWS Transit Gateway | Hub routing, unlike point-to-point, nontransitive VPC peering. |
| EC2 / Auto Scaling | Amazon Elastic Compute Cloud / Amazon EC2 Auto Scaling | Compute instances and the policies that change fleet capacity. |
| Lambda | AWS Lambda | Function execution; reserved concurrency is not provisioned concurrency. |
| ECS / Fargate | Amazon Elastic Container Service / AWS Fargate | ECS orchestrates tasks; Fargate supplies managed serverless compute capacity. |
| SQS / SNS | Amazon Simple Queue Service / Amazon Simple Notification Service | Work queue and publish/subscribe distribution. |
| EventBridge / Step Functions | Amazon EventBridge / AWS Step Functions | Event routing and stateful workflow coordination. |
| RDS / Aurora | Amazon Relational Database Service / Amazon Aurora | Confirm engine, writer, read replica, and failover topology. |
| RDS Proxy | Amazon RDS Proxy | Connection pooling, not query indexing. |
| DynamoDB / GSI | Amazon DynamoDB / global secondary index | Key-value access patterns; GSI reads are eventually consistent. |
| Kinesis Data Streams / Firehose | Amazon Kinesis Data Streams / Amazon Data Firehose | Replayable retained data versus buffered delivery. |
| Glue / Athena | AWS Glue / Amazon Athena | Data integration and query execution over supported data sources. |
| CloudWatch / CloudTrail | Amazon CloudWatch / AWS CloudTrail | Workload telemetry and AWS API activity, respectively. |
| Budgets | AWS Budgets | Cost notifications are not immediate workload enforcement. |

Also distinguish an **AZ** (Availability Zone), **RPO** (acceptable data-loss
window) and **RTO** (acceptable recovery time). For edition changes such as
SAP-C02 to C03, DVA-C02 to C03, MLA-C01 to C02, the updated CloudOps credential
name, and retirement of ML Specialty, see the [version ledger](research/source-verification-ledger.md).
