# AWS source verification ledger

Checked through Exa (`exa-67e1`) on **2026-12-13**. Recheck public guides and
booking details before publishing any track. USD fees below are listed US
prices, not an estimate for other currencies or taxes. We do not use candidate
recall, exam dumps, or private exam material.

| Verified | Source | Evidence used |
|---|---|---|
| 2026-12-13 | [AWS guide index](https://docs.aws.amazon.com/aws-certification/latest/examguides/Welcome.html), [exam policies](https://aws.amazon.com/certification/policies/before-testing/) | Guide editions are identified by exam code; guides and booking details serve different purposes. |
| 2026-12-13 | [AIF-C01 guide](https://docs.aws.amazon.com/aws-certification/latest/ai-practitioner-01/ai-practitioner-01.html), [credential page](https://aws.amazon.com/certification/certified-ai-practitioner/) | AI and ML 20%; GenAI 24%; foundation model applications 28%; responsible AI 14%; security, compliance, and governance 14%. Listed US fee $100; 90 minutes. |
| 2026-12-13 | [AIP-C01 guide](https://docs.aws.amazon.com/aws-certification/latest/ai-professional-01/ai-professional-01.html), [credential page](https://aws.amazon.com/certification/certified-generative-ai-developer-professional/) | FM integration, data management and compliance 31%; implementation and integration 26%; safety, security and governance 20%; operational efficiency 12%; testing, validation and troubleshooting 11%. Listed US fee $300; 180 minutes; 75 questions. |
| 2026-12-13 | [SAP comparison](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/sap-03-comparison.html), [DVA comparison](https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/dva-03-comparison.html) | SAP-C03 delivery began November 17, 2026; DVA-C03 delivery began December 1, 2026. |
| 2026-12-13 | [MLA-C02 guide](https://docs.aws.amazon.com/aws-certification/latest/machine-learning-engineer-associate-02/machine-learning-engineer-associate-02.html), [AWS September updates](https://aws.amazon.com/blogs/training-and-certification/september-2026-new-offerings/), [MLA booking page](https://aws.amazon.com/certification/certified-machine-learning-engineer-associate/) | MLA-C02 beta delivery began September 29, 2026. AWS announced January 14, 2027 for general availability and final MLA-C01 retirement. The booking table says “ME1-C02” in one cell; the public guide and announcements identify the edition as MLA-C02. Check your language and booking listing. |
| 2026-12-13 | [CloudOps credential](https://aws.amazon.com/certification/certified-cloudops-engineer-associate/), [ML Specialty credential](https://aws.amazon.com/certification/certified-machine-learning-specialty/) | CloudOps Engineer - Associate is the updated SOA-C03 name, not a retroactive renaming of previously earned SysOps credentials. ML Specialty exam delivery ended March 31, 2026. |
| 2026-12-13 | [IAM best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html), [shared responsibility](https://aws.amazon.com/compliance/shared-responsibility-model/) | Temporary credentials for people and workloads; customer controls depend on the service and configuration. |
| 2026-12-13 | [AWS Regions and Availability Zones](https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-regions.html), [AWS Billing](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/what-is-billing.html) | Region and zone terminology; billing reports complement but do not replace resource inspection. |
| 2026-12-13 | [AWS Budgets](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html) | Billing and notifications can lag usage; an alert by itself is not a hard cap. |
| 2026-12-13 | [Amazon Bedrock overview](https://docs.aws.amazon.com/bedrock/latest/userguide/what-is-bedrock.html) | Bedrock offers managed foundation model access through multiple inference interfaces. The core does not pin a model catalog or promise region coverage. |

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
