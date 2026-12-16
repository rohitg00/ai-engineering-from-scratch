# SCS-C03 Blueprint and Study Plan

> The exam guide is a map of decisions, so plan your study by domain weight and by the gaps you can name.

**Type:** Learn
**Languages:** Python
**Prerequisites:** None
**Time:** ~30 minutes

## Learning Objectives

- Identify the current Security Specialty exam code and the date the edition changed
- Explain how scored, unscored, and compensatory scoring affect a study plan
- Map a task statement number to its content domain
- Allocate study hours from domain weights and honest confidence ratings
- Record which exam facts must be rechecked before booking

## Build the Decision

Build a study plan from the six SCS-C03 domains using one workload: a multi-account support assistant that retrieves policy documents from S3 and calls Amazon Bedrock. Track missed decisions by blueprint objective, not by the AI service name in the scenario.

A security engineer books the AWS Certified Security - Specialty exam and downloads a popular question bank. The bank is organized around "Threat Detection and Incident Response" and "Security Logging and Monitoring." Those were SCS-C02 domain names. The current edition is SCS-C03, and AWS reorganized those two domains into **Detection** and **Incident Response**. Studying from the old structure is not fatal, but it hides where the current guide puts weight and which new skills it names.

### Read the guide edition first

The [SCS-C03 exam guide](https://docs.aws.amazon.com/aws-certification/latest/security-specialty-03/security-specialty-03.html) lists six content domains. Its comparison appendix states that SCS-C02 was in use until December 1, 2025 and SCS-C03 from December 2, 2025. The weights are:

| Domain | SCS-C03 weight |
|---|---|
| 1 Detection | 16% |
| 2 Incident Response | 14% |
| 3 Infrastructure Security | 18% |
| 4 Identity and Access Management | 20% |
| 5 Data Protection | 18% |
| 6 Security Foundations and Governance | 14% |

Identity and Access Management carries the most weight. Domain 6 was renamed from "Management and Security Governance." SCS-C03 also names skills that are new to many prep materials: guardrails for generative AI applications (with the OWASP Top 10 for LLM Applications as the reference), resource control policies (RCPs), declarative policies, AI service opt-out policies, centralized root access for member accounts, and ingesting data in the Open Cybersecurity Schema Framework (OCSF) format.

### Know what the exam counts

The [credential page](https://aws.amazon.com/certification/certified-security-specialty/) lists 65 questions in 170 minutes for a listed fee of 300 USD, with a three-year validity. The guide adds that 50 questions are scored and 15 are unscored, and the unscored items are not identified. Results are scaled from 100 to 1,000 with a minimum passing score of 750. The model is compensatory: you pass on the overall score, not on each domain. The guide lists multiple choice, multiple response, ordering, and matching question types. This curriculum's practice banks use single and multiple response only, and our raw percentages are not AWS scaled scores.

Two consequences follow. First, because unscored items are hidden, treat every question as real and keep a steady pace: 170 minutes for 65 items is about 2.6 minutes each. Second, compensatory scoring rewards broad coverage. A weak domain worth 20% hurts more than a weak domain worth 14%, so the plan should weigh both importance and confidence.

### Plan by weight and gap

The lab's planner gives each domain a raw score of `weight * (1.5 - confidence)`, where confidence is your self-rating from 0 to 1. It then scales the raw scores to your total hours and distributes rounding remainders so the total is exact. A domain you rate at 1.0 still receives time, because the exam can probe any task statement. A domain you rate at 0.0 receives the most time relative to its weight. The formula is a study heuristic, not an AWS recommendation. Change it if your diagnostic results disagree with your self-rating.

Task numbers carry the domain. Task 4.2 ("Design, implement, and troubleshoot authorization strategies") is Domain 4. The lab maps a task id to its domain so you can tag diagnostic misses by task, then check whether your misses cluster.

### Recheck before booking

The guide is the source for scope; the credential and booking pages are the source for price, delivery, and languages. The credential page notes that the Simplified Chinese, Spanish (Latin America), and Portuguese (Brazil) versions retire after December 31, 2026. Facts like these change, so the shipped worksheet asks you to write down the date you checked them. The guide's target candidate has about 3 to 5 years of experience securing cloud solutions. This track assumes you work offline and can read JSON policy documents.

## Interactive Lab

```figure
aws-240-scs-c03-blueprint-and-study-plan
```

Pick each booking scenario and predict the edition and the study consequence before reading the result. Notice that the edition depends on the test date, not on when you bought study material. The scenarios are synthetic and do not query AWS.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo prints the edition for a December 2026 test date and a 40-hour plan for a learner who is confident in Data Protection and weak in Identity and Access Management. Change the confidence values to match your own and rerun it. Then map three task numbers from the guide, such as `1.3`, `3.2`, and `6.1`, with `domain_for_task` and note which lesson in this track covers each one.

Keep a record of your inputs. Predict which domain gets the most hours before you run the planner. If the result surprises you, explain whether the weight or the confidence rating drove it.

## Shipped Artifact

Copy the [study plan worksheet](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/240-scs-c03-blueprint-and-study-plan/outputs/scs-study-plan.md) to `learning-artifacts/aws/` and fill it in.

- Exam code, guide date, booking language, and delivery choice
- Confidence and planned hours for all six domains
- The lessons in this track that you will study for each domain
- One task statement you cannot yet explain

Do not paste questions from any real exam or from memory of one. Keep the checked-in worksheet unchanged.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The tests check that the weights total 100, that December 2, 2025 is the first SCS-C03 date, that the item count is 65, and that the planner returns exactly the requested hours while giving weaker domains more time. Take the track diagnostic next and compare its misses with your confidence ratings.

## Capstone Connection

The capstone asks for an evidence bundle that covers every domain. Use this plan to make sure each domain has at least one control, one negative test, and one piece of evidence by the time you reach lesson 256. Recheck the guide revision history before the capstone, because AWS can revise task statements within an edition.

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
