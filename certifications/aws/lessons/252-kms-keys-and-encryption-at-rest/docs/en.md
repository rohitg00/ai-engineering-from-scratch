# KMS Keys and Encryption at Rest

> Encryption at rest is mostly a key decision: who controls the key policy decides who can read the data.

**Type:** Build
**Languages:** Python
**Prerequisites:** 250 Authorization and Policy Evaluation
**Time:** ~50 minutes

## Learning Objectives

- Choose between AWS managed keys, customer managed keys, imported key material, CloudHSM, and external key stores
- Explain why every KMS key policy must allow access before IAM policies can
- Describe envelope encryption and what key rotation does and does not change
- Compare scheduled deletion with expiring imported key material
- Choose client-side or server-side encryption for a requirement

## Build the Decision

Separate the KMS administrator from the assistant's ingestion role. Trace which role needs to decrypt the source corpus and which only manages key settings; test the read path using a synthetic document, not a broad KMS grant to the entire account.

A team encrypts a model-artifact S3 bucket with a KMS key and grants an administrator role `kms:*` in an IAM policy. The administrator still cannot decrypt. Meanwhile, a compliance officer asks for keys whose material the company generates itself and can make unavailable quickly. SCS-C03 Task 5.2 asks you to design controls for data at rest, and Task 5.3 includes managing imported key material and external key stores. Both requests turn on how AWS KMS keys work.

### The key policy is the gate

Every KMS key has exactly one [key policy](https://docs.aws.amazon.com/kms/latest/developerguide/key-policies.html), and it is the primary way to control access to the key. An IAM policy can grant access to a key only if the key policy allows the account's IAM policies to do so, which the default key policy does with a statement giving the account principal access. If a custom key policy removed that statement, IAM permissions alone are not enough. That is the administrator's problem. The lab's `key_policy_allows` checks explicit deny, then a direct allow in the key policy, then IAM delegation.

Grants are a second mechanism for temporary, scoped use of a key, often created by AWS services on your behalf.

### Pick the key type

| Requirement | Choice |
|---|---|
| Encryption with no policy control needed | AWS managed key |
| Control the key policy, share across accounts, or audit use separately | Customer managed key |
| Generate the key material yourself | Customer managed key with imported key material |
| Single-tenant HSMs under your control | AWS CloudHSM, directly or as a custom key store |
| Key material must stay outside AWS | External key store |

Cross-account use needs a customer managed key because you cannot edit the key policy of an AWS managed key. The lab's `choose_key` applies this table in a fixed precedence.

### Envelope encryption and rotation

Services such as S3 and EBS use envelope encryption: KMS generates a data key, the service encrypts data with it, and stores the data key encrypted under the KMS key. [Rotation](https://docs.aws.amazon.com/kms/latest/developerguide/rotate-keys.html) replaces the current key material of a KMS key; by default automatic rotation happens yearly, and you can set a custom period or rotate on demand. KMS keeps older material so existing ciphertext still decrypts. Rotation does not re-encrypt data or rotate data keys already generated.

### Imported material and deletion

With [imported key material](https://docs.aws.amazon.com/kms/latest/developerguide/importing-keys.html) you remain responsible for the material while KMS uses a copy. You can set an expiration time and delete the material, then import the same material again later to restore use. Scheduling deletion of a KMS key instead requires a waiting period of 7 to 30 days, after which the key cannot be recovered and KMS can no longer decrypt its ciphertext. The lab's `deletion_window_valid` checks the range and `can_decrypt_after` shows the effect of each event. Symmetric KMS ciphertext cannot be decrypted outside KMS, even when you imported the material. Ciphertext from an asymmetric key with imported material is different: if you kept a copy of the private key, you can still decrypt it outside AWS.

### Client-side or server-side

Server-side encryption lets the service encrypt and decrypt for authorized callers. Client-side encryption means data is encrypted before it reaches the service, so the service never sees plaintext. Choose client-side when the requirement says the storage service must not be able to read the data.

## Interactive Lab

```figure
aws-252-kms-keys-and-encryption-at-rest
```

Pick each requirement and predict the key type before reading the result. Compare a cross-account share, a requirement to generate the material yourself, and a requirement to keep keys outside AWS. The requirements are synthetic.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo chooses a customer managed key for a cross-account share, imported material for the compliance officer, shows the administrator blocked by the key policy, and rejects a five-day deletion window. The lab keys `iam_allowed` by operation, so an IAM grant for `Decrypt` does not grant other key operations. Set `delegate_to_iam` to true and predict the administrator's result. Explain why sharing a model artifact also needs the reader's data permission in addition to permission to use the key. Then call `can_decrypt_after` for expired imported material and explain how you would restore access.

## Shipped Artifact

Copy the [key management decision](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/252-kms-keys-and-encryption-at-rest/outputs/key-management-decision.md) to `learning-artifacts/aws/` and complete it for two synthetic data sets.

- The requirement, key type, policy owners, users, rotation, and deletion plan
- A key policy check with a negative test
- The source copy and expiry alarm if you use imported material

Use synthetic key IDs and ARNs. Keep the checked-in decision unchanged.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The tests check the default choice, cross-account, CloudHSM and external key store precedence, IAM delegation, key policy deny, the deletion window, and decryption after each event. Add a test for a principal that has a direct key policy allow but no IAM policy.

## Capstone Connection

The capstone's data protection section includes this decision. Show one key policy with a negative test and the rotation and deletion plan for each key.

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
