# Exam Guides and Versions

> A study plan is only as current as the exam code it was checked against.

**Type:** Build
**Languages:** Python
**Prerequisites:** None
**Time:** ~35 minutes

## Learning Objectives

- Match an exam code to a guide edition
- Compare beta and standard booking details
- Translate public domains into practice
- Record evidence before scheduling

## Build the Decision

Two colleagues both say they are taking the Developer Associate exam. One has a PDF pinned to DVA-C02 and the other has a new appointment. Their credential name is the same, but the guide is not. Start each study plan with the code on the current AWS guide and compare it to the version available in your delivery language. Treat the old material as background reading, not as evidence that the current blueprint still tests the same tasks.

### Version glossary: names versus codes

| Change | What to record |
|---|---|
| Solutions Architect Professional | SAP-C03 delivery started November 17, 2026, after SAP-C02. |
| Developer Associate | DVA-C03 delivery started December 1, 2026, after DVA-C02. |
| Machine Learning Engineer Associate | English MLA-C02 beta delivery started September 29, 2026. AWS announced January 14, 2027 for standard delivery and final MLA-C01 retirement. Check the language listing. |
| SysOps Administrator Associate | SOA-C03 carries the CloudOps Engineer Associate name; older credentials were not retroactively renamed. |
| Machine Learning Specialty | The last day of exam delivery was March 31, 2026. |

These facts were verified on 2026-12-13; see the [verification ledger](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/research/source-verification-ledger.md) for the official sources. A beta announcement is a dated event; general availability is a separate event. A retirement ends delivery of an exam, not necessarily the validity of a qualification already earned. Record these distinctions in your plan instead of replacing an old label with a new one everywhere.

### Exam mechanics

Use the guide for question formats, public task statements, and domain weights. Use the credential or scheduling page for availability, listed fee, and allotted time. For example, the AIF-C01 AI Practitioner page lists 90 minutes and a US fee of $100. The AIP-C01 Generative AI Developer Professional page lists 180 minutes, 75 questions, and a US fee of $300. The questions use multiple choice and multiple response formats; read each item's instructions rather than assuming every item has one answer. Do not convert raw practice scores into official scaled scores or a pass prediction.

A blueprint percentage describes the scored content, not a count of study hours or a promise about individual forms. AIF-C01 allocates 28% to applications of foundation models, while AIP-C01 allocates 31% to the broader domain of foundation model integration, data management, and compliance. The percentages are not interchangeable: the professional outline expects a developer to choose and implement integrations, not merely recognize terms. Read the exact task statement and turn one objective into a small deliverable, such as reviewing a model selection memo. Then use the associated domain to organize the review rather than treating the percentage as a target score.

## Interactive Lab

```figure
aws-00-exam-guides-and-versions
```

Choose a matching code, a previous edition, and a beta booking. Record which decision requires a follow-up and what field you would verify. Make a prediction before changing the selector. The result represents a synthetic case, not a query against an AWS account.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

Change the demo booking code to DVA-C02. Then restore it and change the fixture language list so English is absent. Finally mark the English fixture as beta, and observe which warning wins.

Keep your experiments local. In addition to the examples, design a negative case yourself. Write down the input, the expected result, and the reason for the expectation before modifying anything. Compare the result you see against that note, then decide whether the difference is a mistake in your reasoning or a missing case in the simplified model.

## Shipped Artifact

Copy the [exam-evidence template](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/00-exam-guides-and-versions/outputs/exam-evidence.md) into `learning-artifacts/aws/` and fill it out for a second synthetic scenario, not the demo's default case. Include these fields:

- Credential title, delivery language, and booking code
- Guide URL and edition; credential or booking URL
- Verification date and any mismatch to resolve
- One scored domain, one official task, and one proposed practice artifact

Give it to a teammate without explaining your setup verbally. Ask them to reproduce one result from the written inputs and point out any assumption they had to guess. Add that assumption to the report and preserve evidence of the negative case. Do not include account identifiers, credentials, or private data.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The demo prints `edition and language match`. A previous edition yields `wrong guide edition`; that outcome takes precedence over beta. The language fixture is deliberately not a claim about all live DVA-C03 language options. If the first result differs, restore the original fixture and compare one changed field at a time. Now rerun with your negative case and complete the lesson quiz. Save a short explanation of the most tempting wrong answer as a reminder of the distinction you just practiced.

## Capstone Connection

When your capstone README cites a certification objective, attach the verified edition and the exact objective. A teammate can now tell whether a later guide change requires a different capstone task. The local model is evidence of your reasoning, not proof that the cloud implementation matches it. If you later do optional live work, confirm current AWS documentation, get separate approval, and plan the spend and cleanup first.

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
