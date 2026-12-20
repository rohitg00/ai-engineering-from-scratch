# Govern GenAI Systems and Apply Responsible AI

> Governance turns good intentions into records: who approved the model, what it is for, how it was tested, and who answers for it.

**Type:** Build
**Languages:** Python
**Prerequisites:** [14](../../14-custom-model-lifecycle/docs/en.md), [19](../../19-prompt-management-and-governance/docs/en.md), [27](../../27-bedrock-guardrails/docs/en.md)
**Time:** ~60 minutes

## Learning Objectives

- Document intended use, limits, and evaluation results with model cards and AI service cards
- Track lineage from data and prompts to model versions and deployments
- Audit GenAI changes and usage with CloudTrail, AWS Config, and invocation logs
- Apply responsible AI dimensions such as fairness, explainability, and transparency
- Validate a governance record before a release is approved

## The Concept

Tasks 3.3 and 3.4 cover AI governance, compliance, and responsible AI principles. Professional scenarios ask how an organization proves its GenAI system is fit for purpose and controlled: documentation, approvals, audit trails, and evidence that the system behaves fairly and transparently. The answer is rarely one service; it is a record that links them.

## Documentation

AWS publishes AI Service Cards for its own AI services, describing intended use cases, limitations, and responsible AI design choices. Read them when you select a service. For models you customize or host, SageMaker Model Cards record intended use, risk rating, training details, evaluation results, and ownership, and SageMaker Model Registry tracks versions and approval status. For a Bedrock application, keep an equivalent record: the model and version, prompts and guardrail versions, data sources, evaluation results, known limitations, and the accountable owner.

## Lineage

Lineage answers "what produced this answer?" Record the dataset version and the training or customization job for custom models, as in [lesson 14](../../14-custom-model-lifecycle/docs/en.md). Record prompt and guardrail versions per request, as in [lesson 19](../../19-prompt-management-and-governance/docs/en.md). Tag resources with owner, data classification, and application so cost, access reviews, and incidents trace back to a team. SageMaker ML Lineage Tracking captures relationships among datasets, jobs, and models in SageMaker workflows.

## Audit and compliance

AWS CloudTrail records API activity: who created a guardrail version, changed a knowledge base, or granted model access. AWS Config records resource configuration over time and evaluates rules, for example that every knowledge base uses a customer managed key or that invocation logging is enabled. Invocation logs record usage. AWS Audit Manager can collect evidence against frameworks. Map each regulatory requirement to the control and the evidence that proves it.

## Responsible AI

AWS describes responsible AI across dimensions including fairness, explainability, privacy and security, safety, controllability, veracity and robustness, governance, and transparency. Make them testable:

- **Fairness.** Evaluate outcomes across relevant groups. If an assistant summarizes claims, check whether summary quality or recommended actions differ by customer segment. SageMaker Clarify can measure bias in data and models.
- **Explainability and transparency.** Show sources and citations for grounded answers, tell users they are interacting with AI, and explain limitations in plain language.
- **Veracity.** Measure hallucination with grounding checks and evaluations.
- **Controllability.** Give people a way to correct, appeal, or escalate a decision, and humans the final say on high-impact outcomes.

## Release approval

Bundle the governance record with the release. A reviewer approves when the record shows intended use, passing evaluation thresholds including fairness slices, current guardrail and prompt versions, a named owner, and a rollback plan. A missing item blocks the release.

## Common traps

- Documentation written once at launch and never updated with new versions.
- Fairness tested only on aggregate scores, hiding a poor result for one group.
- Audit trails that log changes but not who approved them.

## Interactive Lab

```figure
aws-30-ai-governance-and-responsible-ai
```

The Governance record figure is a scenario selector. Pick each release option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

Lower one fairness slice in the reference record below the allowed floor, which is the threshold minus the maximum gap (0.85 - 0.05 = 0.80), for example to 0.79, and run the checker. Then remove the AI disclosure and read the result. Finally, add a Config rule of your own that enforces a control from lesson 29.

## Shipped Artifact

Start from [`outputs/governance-record.json`](../outputs/governance-record.json). It holds intended use, lineage, evaluation and fairness results, audit controls, and the approval for one release. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/30-ai-governance-and-responsible-ai
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker blocks the release on missing documentation, lineage, fairness gaps, transparency, or audit controls. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

The [capstone](../../39-agentcore-agent-capstone/docs/en.md) ships this record for its agent. The release is approved only when the checker passes.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [AWS AI Service Cards](https://aws.amazon.com/ai/responsible-ai/resources/)
- [Amazon SageMaker Model Cards](https://docs.aws.amazon.com/sagemaker/latest/dg/model-cards.html)
- [AWS Config rules](https://docs.aws.amazon.com/config/latest/developerguide/evaluate-config.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
