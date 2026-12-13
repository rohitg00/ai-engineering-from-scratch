# Encrypt Data and Keep Secrets and PII Out of Reach

> Encryption protects data you chose to keep; masking and secret stores keep the rest from leaking.

**Type:** Build
**Languages:** Python
**Prerequisites:** 139 Authenticate Users and Authorize Calls to AWS
**Time:** ~45 minutes

## Learning Objectives

- Choose direct KMS encryption or envelope encryption by payload size
- Select client-side or server-side encryption for a requirement
- Pick Secrets Manager, Parameter Store, ACM, or AWS Private CA
- Mask PII before it reaches logs or non-privileged users

## Build the Decision

A RAG assistant for a benefits team indexes uploaded policy documents, some with employee PII. It stores the source files in S3 and their embeddings in a vector store, keeps the vector store password and a third-party reranker API key, serves an HTTPS `/ask` API, and logs every prompt and answer. Each part needs a different protection: encryption at rest for the documents and the embeddings, a secret store for the password and the key, a certificate for the API, and masking for the prompt logs. Treat embeddings and retrieved chunks as sensitive as the documents they came from: chunks are copies of the text, and embeddings can leak information about it.

### Envelope encryption

AWS KMS keys never leave KMS unencrypted. The `Encrypt` API accepts up to 4 KB of plaintext, which suits small values such as a token. For larger data, such as a 2 MB policy PDF or a batch of chunks, call `GenerateDataKey`: KMS returns a plaintext data key and the same key encrypted under your KMS key. Encrypt the data locally with the plaintext key, store the ciphertext next to the encrypted data key, and discard the plaintext key. To decrypt, send the encrypted data key to KMS `Decrypt` and use the result locally. A record that stores the plaintext data key has defeated the scheme. See [AWS KMS concepts](https://docs.aws.amazon.com/kms/latest/developerguide/concepts.html).

### Client-side or server-side

Server-side encryption lets the service encrypt at rest: SSE-S3 with S3-managed keys, SSE-KMS with a KMS key whose key policy and CloudTrail logs you control, or DSSE-KMS for two layers. Client-side encryption encrypts before data leaves your application, so the storage service only ever sees ciphertext. Choose client-side when the requirement says the provider or storage layer must never hold plaintext. For data in transit, use TLS, and enforce it on buckets with a policy condition on `aws:SecureTransport`.

### Secrets, parameters, and certificates

| Item | Service |
|---|---|
| Vector store credentials or a model provider API key that need rotation | AWS Secrets Manager |
| Encrypted value without managed rotation | Systems Manager Parameter Store SecureString |
| Plain configuration such as a model ID or a table name | Parameter Store String or an environment variable |
| Public TLS certificate for a load balancer, CloudFront, or API Gateway | AWS Certificate Manager (ACM) |
| Private certificates for internal services | AWS Private CA, issued through ACM |

For local development, a self-signed certificate from `openssl` or an SSH key pair from `ssh-keygen` is fine. Never reuse development keys in production and never commit them.

### Sensitive data

Identify fields that hold PII or PHI, limit who can read them with IAM, and mask them where full values are not needed. In an AI application, prompts and model answers are fields too: a user can paste an email address or an account number into a question, and the model can repeat it in the answer. CloudWatch Logs data protection policies can detect and mask sensitive data such as email addresses in log events, with unmasking restricted to principals who hold a specific permission. The cheapest protection is still not logging the value, or redacting it before it reaches the prompt at all.

### Limits of the model

The fixture inspects record shapes and value patterns; it does not perform cryptography. Never write your own encryption algorithm. Use the AWS Encryption SDK or the service's built-in encryption.

## Interactive Lab

```figure
aws-140-encryption-and-sensitive-data
```

For each item in the RAG assistant, predict the service or technique, then state the one requirement word that ruled out the closest alternative.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo plans encryption for a 1 KB chunk and a 2 MB policy document, validates two envelope records, picks stores for four items, and masks a prompt log line. Add a record that keeps `plaintext_data_key` and confirm the validator rejects it. Then add a phone number to the prompt and extend the masking rule.

Keep every experiment local. Before you change an input, write down the input, the result you expect, and the reason you expect it. Run the demo, compare the observed result with your note, and decide whether the difference is a gap in your reasoning or a case the simplified model does not represent. The fixture is deterministic, so a second run with the same input must print the same result.

## Shipped Artifact

Copy the [data protection register template](../outputs/data-protection-register.md) into `learning-artifacts/aws/dva/` and fill it out for a second synthetic scenario, not the demo's default case. Include these fields:

- Each data item, its classification, and where it is stored
- Encryption at rest and in transit, with the key owner
- Secret or certificate store and the rotation or renewal plan
- Where the value is masked and who may see it unmasked

Hand the filled file to a teammate without explaining your setup aloud. Ask them to reproduce one result from the written inputs and to name any assumption they had to guess. Add that assumption to the file. Do not include account identifiers, credentials, customer data, or anything copied from a real exam.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The default run prints direct KMS encryption for 1 KB and envelope encryption for 2 MB, accepts one envelope record and rejects one that stores its plaintext key, maps the four items to Secrets Manager, SecureString, ACM, and Private CA, and masks the email address. The tests cover the 4,096-byte boundary.

If a result differs, restore the original fixture and change one field at a time until you find the input that moved the outcome. Then complete the lesson quiz and save one sentence about the most tempting wrong answer next to your artifact.

## Capstone Connection

The capstone stores conversation turns encrypted with a KMS key, keeps the vector store password in Secrets Manager, and masks emails in prompt logs. Record the key policy owner and the masking rule.

The local model is evidence of your reasoning, not proof that a cloud deployment behaves the same way. If you later try an optional live exercise, confirm the current AWS documentation, get separate approval, set a spending ceiling, and plan teardown before you create anything.

## Exam Mapping

Public DVA-C03 skills this lesson practices, from the [official exam guide](https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html):

- Skill 2.2.1 and 2.2.3: apply encryption at rest and in transit, client-side or server-side
- Skill 2.2.2 and 2.2.5: manage certificates with ACM and AWS Private CA; generate development certificates and keys
- Skill 2.2.4: use encryption keys to encrypt and decrypt data
- Skill 2.2.6 and 2.2.7: identify, mask, and limit access to sensitive data; use secret management services

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
