# Security Specialty Capstone

> Assemble one evidence bundle that proves a control, a failing test, and an owner for every exam domain.

**Type:** Build
**Languages:** Python
**Prerequisites:** 241 Organization Logging and Log Troubleshooting, 242 Threat Detection and Findings, 243 Incident Response Readiness, 244 Forensics, Containment, and Recovery, 245 Edge Protection and AWS WAF, 246 Compute Hardening and Vulnerability Management, 247 Generative AI Application Guardrails, 248 Network Security Controls, 249 Authentication and Temporary Credentials, 250 Authorization and Policy Evaluation, 251 Data in Transit and Private Access, 252 KMS Keys and Encryption at Rest, 253 Secrets, Integrity, and Retention, 254 Multi-Account Governance, 255 Secure Deployment and Compliance Evidence
**Time:** ~90 minutes

## Learning Objectives

- Combine artifacts from every route lesson into one evidence bundle
- Grade the bundle for domain coverage weighted like the SCS-C03 blueprint
- Reject entries without a negative test, evidence, or owner
- Keep credentials, key material, and exam content out of the bundle
- Choose review lessons from mock results and domain weight

## Build the Decision

A security lead must brief leadership on whether a new AWS organization is ready for a regulated support assistant. The assistant reads approved policies from a corpus in S3, queries a vector index, and sends grounded context to Amazon Bedrock. Staff approve replies. The corpus and model-serving workloads are separated from the log archive and security administration accounts. A slide that says "we enabled GuardDuty, encryption, and SCPs" is not an answer. The lead needs, for each area, a specific control, a test that shows the control blocks what it should, evidence that anyone can check, and a named owner. That is also a good way to review for the exam: SCS-C03 scenarios ask which control meets a requirement, and you have now built and tested one for each domain.

### What the bundle contains

Each entry has a domain, a control, a negative test, evidence, and an owner. A negative test is the request or event that must fail, such as "an HTTP request to the policy-corpus bucket is denied" or "a member account cannot leave the organization." Evidence is something a reviewer can check without trusting you: a configuration export, a test output, a Config evaluation, or a dated report. Use the artifacts you already wrote:

| Domain | Source artifacts |
|---|---|
| Detection | Logging coverage checklist (241), finding routing matrix (242) |
| Incident Response | Runbook (243), containment plan (244) |
| Infrastructure Security | Web ACL review (245), compute baseline (246), guardrail plan (247), network flow review (248) |
| Identity and Access Management | Authentication matrix (249), authorization decision record (250) |
| Data Protection | Transit review (251), key management decision (252), retention and secrets plan (253) |
| Security Foundations and Governance | Guardrail map (254), deployment and evidence checklist (255) |

### How the grader works

The lab's `grade` checks each entry for a known domain and the four required fields and rejects any entry containing forbidden content. It flags strings that look like an access key ID prefix, a PEM header, or the words "exam question," because a bundle must never carry real credentials, private keys, or reconstructed exam items. Only complete entries count toward coverage. The weighted coverage uses the SCS-C03 domain weights, so a bundle missing Identity and Access Management loses 20 points while one missing Incident Response loses 14. A complete bundle covers every domain with no problems.

The grader checks structure, not truth. A reviewer must still read the evidence and confirm it shows what the entry claims. Treat a complete grade as "ready for review," not "secure."

### From bundle to exam plan

Take the full mock after you assemble the bundle. The mock reports raw percentages by domain; they are not AWS scaled scores. The lab's `weakest` returns the two lowest-scoring domains and, on a tie, prefers the domain with more blueprint weight. Revisit the lessons for those domains, then update the study plan from lesson 240. Before booking, recheck the exam code, the guide's revision history, and the credential page; AWS can change details such as languages and price.

## Interactive Lab

```figure
aws-256-security-specialty-capstone
```

Pick each bundle state and predict its weighted coverage and whether it is complete before reading the result. Compare a bundle missing one domain, a bundle with an entry that lacks a negative test, and a complete bundle. The bundles are synthetic.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo grades a two-entry bundle: the detection entry counts, and the data protection entry is rejected for missing evidence, so weighted coverage is 16. Add evidence to the data protection entry and predict the new coverage. Draw the ingest and request paths, including the corpus, index, model endpoint, log archive, and staff review.

For infrastructure evidence, use the demo's synthetic retrieved policy and two mock tool proposals. Confirm that the same document context yields `allow` for `lookup_policy` and `deny` for `delete_policy`. Record the source ID, proposed tool, and decision. The local gate uses a fixed allowlist, independent of the retrieved document; the demo neither runs a model nor executes a tool. This tests the authorization decision, not deployed Bedrock behavior.

For IAM, show that the retrieval role cannot write or delete corpus objects. Then add one entry per remaining domain from your own artifacts and rerun until the result is complete. Finally, pass your mock domain scores to `weakest` and write the two lessons you will revisit.

## Shipped Artifact

Copy the [security evidence bundle](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/256-security-specialty-capstone/outputs/security-evidence-bundle.md) to `learning-artifacts/aws/` and complete it.

- One workload-specific entry per domain with control, negative test, evidence, owner, and source artifact
- Your full mock raw score and the two weakest domains
- The exam code and guide date you rechecked

Do not include real account IDs, access keys, private keys, or any exam content. Keep the checked-in bundle unchanged.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The tests check a full bundle, a missing domain, that incomplete entries do not count, forbidden key material, forbidden exam content, and the tie-break toward heavier domains. Add a test with two entries in one domain and confirm the coverage does not double count.

## Capstone Connection

This lesson is the capstone. Present the bundle to a peer as if you were the security lead in the scenario and ask them to pick any entry and verify its evidence. Any entry they cannot verify goes back to its source lesson.

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
