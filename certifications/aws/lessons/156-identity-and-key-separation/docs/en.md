# Identity and Key Separation

> A valid training role session still needs object and KMS authorization.

**Type:** Build
**Languages:** Python
**Prerequisites:** 03-iam-and-temporary-credentials, 09-shared-responsibility
**Time:** ~45 minutes

## Learning Objectives

- Enumerate independent authorization decisions
- Prove that an observed read does not imply decrypt authority
- Quantify temporary session duration in minutes for the cross-account training data access scenario
- Validate both normal and adverse evidence before proposing a change

## Case Study: Aspen Claims

Aspen Claims trains a model in one account against encrypted labels in another. An auditor can see lineage metadata but must never decrypt training examples. Model promotion must still work with rotated keys.

## Design the Decision

Draw all principals, trust relationships and resources. Short-lived sessions from a narrowly trusted IAM role remove the need to ship credentials. The role trust policy determines which principals may assume it; the session permissions determine what it can do once assumed. In a cross-account resource pattern check both the caller permissions and the resource policy where required. A permissions boundary limits the maximum permissions available to its principal but does not grant access, and an explicit deny can block an otherwise allowed request.

An S3 read and a KMS decrypt are different authorizations. For a cross-account KMS use case consider permissions on both sides; identify the key owner and the authorized actions. Key rotation is not equivalent to re-encrypting every object or retroactively removing permission. TLS addresses transport protection; SSE-KMS protects at rest and gives key-policy controls. Use encryption context or service conditions where applicable, and ensure a disaster recovery account can use the planned recovery keys without broadening production decrypt rights. Separate auditors, administrators, and key users.

The design review checks 2.1 Design identity security architectures; 2.2 Design solutions to implement encryption and key management strategies. The task descriptions are from the public AWS guide; the cases, exercises and practice questions in this course are original. Use the [SAP-C03 domain guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain2.html) to trace the decision to the current blueprint. The question in this case is not which service name sounds closest; it is which option preserves the workload’s stated contract when an assumption stops holding.

### Review the boundary

Before comparing services, write down the decision owner and the event that starts the measurement. Define the evidence the owner actually trusts. The fixture measures **session age in minutes** against a **20-minute credential lifetime**. Ages 19 and 0 pass when object and key access are both allowed; age 20 fails. These are synthetic observations, not AWS prices, defaults, or measured guarantees. A valid training role session still needs object and KMS authorization. Capture the raw observation, the time of collection and the validation used to decide whether it was reliable.

Review one steady case and one failure case separately. Test a legitimate training read, an expired assumed-role session and a metadata-only auditor; record denials without logging dataset contents. Make an explicit decision about what is allowed to proceed while evidence is missing. A reviewer should be able to reconstruct your decision without treating the figure’s passing state as authorization to provision anything.

## Interactive Lab

```figure
aws-156-identity-and-key-separation
```

Read the fields in the order shown above the selector. Predict the verdict before selecting “training session expired”. What still appears healthy in that case, and what actual requirement stops approval? Compare the alternate fixture with the baseline and identify which field changed the decision margin. In the capstone, a gate should tell an operator which evidence to obtain next, rather than simply labeling the system unhealthy.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

The function receives `session_age`, `session_ttl`, `object_allow`, `key_allow`, `explicit_deny`. Each 0/1 authorization field represents a previously evaluated policy result; this does not interpret IAM JSON. Keep each input in its stated unit; none refers to a live account. The demo compares three cross-account training data access cases: training role can decrypt approved data; fresh training session; training session expired. In a copy of the fixture, change one field at a time so you can attribute the verdict to a specific decision rule. Test the additional adverse record `(1, 20, 1, 0, 0)`; explain what it reveals beyond the supplied boundary failure.

Then draft a test in business terms that this function cannot settle. For Aspen Claims, test a legitimate training read, an expired assumed-role session and a metadata-only auditor; record denials without logging dataset contents. Separate the outcome you can model in a tuple from the end-to-end evidence needed to verify the architecture. Save both kinds of evidence; do not claim the local simulation proves actual AWS behavior.

## Shipped Artifact

Copy the [Training principal and key access matrix](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/156-identity-and-key-separation/outputs/review-sheet.md) into `learning-artifacts/aws/`. Complete the fields for **Training role trust and dataset policy**, **Auditor denial and recovery dataset read**, and **Auditor denial and recovery read**. Include observation times and the expected result for the extra adverse case. Have another reviewer repeat a decision from the logged inputs and identify an assumption that would change their choice.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

Expect the first two fixtures to report `PASS` and the third `BLOCK`. The tests confirm the expected decisions and reject negative or non-integer measurements. Compare your additional result with the original tests and record why it belongs in the decision sheet. Complete the six-question quiz and keep the explanation of a plausible alternative that failed.

## Capstone Connection

Name the trust path, resource policy, key policy and isolation of audit roles. Include the recovery identity's encrypted read as separate evidence. Keep the work offline by default; any optional AWS exercise starts with explicit approval, region and budget limits, and a verified teardown inventory. This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
