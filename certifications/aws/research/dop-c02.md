# Source verification: AWS Certified DevOps Engineer - Professional

Verified December 13, 2026 via Exa against AWS's official guide and exam listing.
The web guide is titled **DOP-C02**; the matching AWS PDF has **Version 1.6**
in its footer. AWS also hosts an older v1.0 PDF; this track uses the current
web guide for scope and the v1.6 PDF for the revision number.

| Official source | Verified evidence |
|---|---|
| [DOP-C02 web guide](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02.html) | Exam code, blueprint weights, 65 scored plus 10 unidentified unscored questions, 750 minimum on a 100-1,000 scale, and the recommended experience (two or more years in AWS operations plus SDLC and scripting). |
| [DOP-C02 PDF exam guide](https://d1.awsstatic.com/training-and-certification/docs-devops-pro/AWS-Certified-DevOps-Engineer-Professional_Exam-Guide.pdf) | Footer identifies version 1.6 and DOP-C02. |
| [AWS credential and booking page](https://aws.amazon.com/certification/certified-devops-engineer-professional/) | 75 questions, 180 minutes, USD 300 listed fee, Pearson VUE test-center or online delivery, three-year validity, and the exam's short-name glossary. |
| [Domain 1: SDLC Automation](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain1.html) | 22%; tasks 1.1-1.4: pipelines, automated tests, artifacts, and deployment strategies. |
| [Domain 2: Configuration Management and IaC](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain2.html) | 17%; tasks 2.1-2.3: infrastructure lifecycle, account onboarding and governance, and automation at scale. |
| [Domain 3: Resilient Cloud Solutions](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain3.html) | 15%; tasks 3.1-3.3: high availability, scalable solutions, and automated RTO/RPO recovery. |
| [Domain 4: Monitoring and Logging](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain4.html) | 15%; tasks 4.1-4.3: collection and retention, log and metric analysis, and monitoring automation. |
| [Domain 5: Incident and Event Response](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain5.html) | 14%; tasks 5.1-5.3: event sources and routing, event-driven changes, and troubleshooting. |
| [Domain 6: Security and Compliance](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain6.html) | 17%; tasks 6.1-6.3: IAM at scale, automated security controls and data protection, and security monitoring and audit. |
| [In-scope AWS services](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/dop-02-in-scope-services.html) | AWS scope reference for the track's service glossary. The study glossary is selective; use the official list and exam Help for exact naming. |

Workload examples checked against AWS documentation via Exa on December 13,
2026. The examples are operational contexts, not additional DOP-C02 objectives.

| Official source | Scenario detail verified |
|---|---|
| [SageMaker AI deployment guardrails](https://docs.aws.amazon.com/sagemaker/latest/dg/deployment-guardrails.html) | Blue/green canary and linear traffic shifting on eligible inference endpoints. |
| [Bedrock Knowledge Bases](https://docs.aws.amazon.com/bedrock/latest/userguide/knowledge-base.html) | OpenSearch Serverless is a vector-store option for a customer-managed Knowledge Base. |
| [EC2 Auto Scaling based on SQS](https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-using-sqs-queue.html) | Target tracking can use backlog per instance rather than raw queue depth. |
| [Bedrock CloudWatch metrics](https://docs.aws.amazon.com/bedrock/latest/userguide/monitoring-cw.html) and [SageMaker AI CloudWatch metrics](https://docs.aws.amazon.com/sagemaker/latest/dg/monitoring-cloudwatch.html) | Bedrock reports token counts; SageMaker AI reports GPU utilization on GPU-backed endpoints. |

The manifest retains the guide's public task statements as objectives. The mock
allocates 17, 13, 11, 11, 10 and 13 original items to domains 1-6 respectively,
approximating AWS's scored-content weights over 75 practice items. Every practice
item is scored; an AEFS practice percentage is not an AWS scaled score. Practice
multiple-response items use AEFS's four-option format; AWS's guide describes five
or more options for official multiple-response items.
