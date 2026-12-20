# Cloud Practitioner bridge for AI Practitioner

Read this optional bridge if you are new to AWS. AWS Certified Cloud
Practitioner (CLF-C02) covers broad cloud literacy. AWS Certified AI
Practitioner (AIF-C01) covers AI, ML, and generative AI judgment on AWS.
Passing CLF-C02 is not a prerequisite for AIF-C01, and this bridge is not
a separate certification track or a CLF-C02 study plan.

| Foundation | What to know for AIF-C01 |
| --- | --- |
| Regions and Availability Zones | A Region is a geographic area with multiple isolated Availability Zones. Check service and model availability and applicable location requirements before choosing a Region. |
| Storage, compute, and managed services | S3 stores objects such as approved source documents, EC2 provides virtual machines, and Lambda runs code in response to events. Bedrock provides managed access to supported foundation models; SageMaker AI supports custom ML workflows. |
| Identity and access | IAM policies specify permitted actions and resources. Prefer an appropriately scoped role and temporary credentials over a long-lived shared key. |
| Shared responsibility | AWS secures the underlying cloud infrastructure. Customers remain accountable for the parts they configure and for how they manage their data and identities; the exact division varies by service. |
| Billing and teardown | Work out the pricing units for a real use case, then include supporting storage, retrieval, telemetry, and network charges. AWS Budgets alerts help detect changes but are not a universal hard cap. |

## Check your footing

An internal assistant needs current handbook sections. Where could the approved
documents live? Which policy restricts its service role to reading them? If the
model endpoint is managed, who still decides whether the documents may enter
the prompt? Which charges can continue when requests stop? A sound answer
separates object storage, authorization, the team's data decision, and recurring
charges such as retained objects or a provisioned index.

If one of those ideas is unfamiliar, AWS recommends Cloud Practitioner
Essentials or Technical Essentials to newcomers. See the [CLF-C02 guide](https://docs.aws.amazon.com/aws-certification/latest/cloud-practitioner-02/cloud-practitioner-02.html)
and [official Cloud Practitioner page](https://aws.amazon.com/certification/certified-cloud-practitioner/).
Return to [AIF-C01 orientation](lessons/40-exam-orientation/docs/en.md)
and keep the [service-name glossary](SERVICE_GLOSSARY.md) handy.

This independent community curriculum is not affiliated with, endorsed by,
sponsored by, or authorized by Amazon Web Services.
