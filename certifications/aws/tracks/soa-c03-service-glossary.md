# SOA-C03 service-name glossary

The [SOA-C03 in-scope AWS services list](https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/soa-03-in-scope-services.html)
was checked on December 13, 2026. This is a study aid, not a complete list of
services AWS might test. Start with the problem the operator has to solve.

| Short name | Official name | Operational decision |
|---|---|---|
| CloudWatch | Amazon CloudWatch | Measure workload signals, investigate logs, and evaluate thresholds and alarm state. |
| CloudTrail | AWS CloudTrail | Identify the time, principal, and resource of a supported API action. |
| EventBridge | Amazon EventBridge | Filter events and route them to a remediation or approval workflow. |
| SSM | AWS Systems Manager | Run a command on managed nodes, stage patches, or orchestrate a runbook. |
| EC2 | Amazon Elastic Compute Cloud | Operate instances; distinguish per-instance limits from attached volume limits. |
| EBS | Amazon Elastic Block Store | Measure volume latency, IOPS, and throughput; manage snapshots and restore. |
| Auto Scaling | Amazon EC2 Auto Scaling (for EC2 instance groups) | Match desired capacity to work while checking warmup, limits, and placement. |
| ELB | Elastic Load Balancing | Route traffic to healthy targets; confirm protocol and readiness semantics. |
| RDS | Amazon Relational Database Service | Distinguish failover, read scaling, and point-in-time recovery; evaluate RDS Proxy for appropriate connection workloads. |
| Backup | AWS Backup | Schedule protection and retain copies; test restores in the intended account and Region. |
| CloudFormation | AWS CloudFormation | Preview resource actions, detect supported drift, and review deletion or replacement policy. |
| ECS / EKS / ECR | Amazon Elastic Container Service / Amazon Elastic Kubernetes Service / Amazon Elastic Container Registry | Separate deployment and readiness failures from registry access or image issues. |
| Config | AWS Config | Compare supported recorded configuration against rules. |
| IAM Access Analyzer | AWS Identity and Access Management Access Analyzer | Review analyzed access relative to a zone of trust. |
| GuardDuty / Inspector / Macie | Amazon GuardDuty / Amazon Inspector / Amazon Macie | Distinguish threat findings, workload vulnerability assessment, and sensitive data discovery in S3. |
| KMS | AWS Key Management Service | Verify key state and authorization for the intended cryptographic operation. |
| ACM | AWS Certificate Manager | Manage eligible certificates and verify which endpoint terminates TLS. |
| S3 | Amazon Simple Storage Service | Manage objects and protect access to buckets and their data. |
| VPC | Amazon Virtual Private Cloud | Inspect subnet routes, stateful security groups, and stateless network ACLs. |
| PrivateLink | AWS PrivateLink | Connect privately to supported services through appropriate endpoints. |
| Route 53 | Amazon Route 53 | Inspect DNS authority, hosted zone scope, health evaluation, and cached answers. |
| CloudFront | Amazon CloudFront | Compare edge and origin behavior, cache identity, and origin authorization. |

SOA-C03 is the CloudOps Engineer - Associate edition, formerly SysOps
Administrator - Associate. Use the booking page and guide for SOA-C03 rather
than assuming a SOA-C02 service list is current.
