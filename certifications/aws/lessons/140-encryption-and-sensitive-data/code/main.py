# AWS Developer Associate (DVA-C03): 140-encryption-and-sensitive-data.
# Lesson: certifications/aws/lessons/140-encryption-and-sensitive-data/docs/en.md
# Reference: https://docs.aws.amazon.com/kms/latest/developerguide/concepts.html
# Synthetic local fixtures only; this demo does not call AWS.

import re

KMS_ENCRYPT_LIMIT_BYTES = 4096
EMAIL = re.compile(r"\b([A-Za-z0-9._%+-])[A-Za-z0-9._%+-]*@([A-Za-z0-9.-]+\.[A-Za-z]{2,})\b")


def encryption_plan(size_bytes):
    if size_bytes <= KMS_ENCRYPT_LIMIT_BYTES:
        return "KMS Encrypt"
    return "GenerateDataKey envelope encryption"


def validate_envelope(record):
    findings = []
    if "plaintext_data_key" in record:
        findings.append("plaintext data key must not be stored")
    for field in ("ciphertext", "encrypted_data_key", "key_id"):
        if not record.get(field):
            findings.append(f"missing {field}")
    return findings


def choose_store(item):
    if item.get("certificate") == "public":
        return "AWS Certificate Manager"
    if item.get("certificate") == "private":
        return "AWS Private CA"
    if item.get("secret") and item.get("rotation"):
        return "AWS Secrets Manager"
    if item.get("secret"):
        return "Parameter Store SecureString"
    return "Parameter Store String"


def mask_emails(text):
    return EMAIL.sub(lambda match: f"{match.group(1)}***@{match.group(2)}", text)


if __name__ == "__main__":
    print(encryption_plan(1024), "|", encryption_plan(2 * 1024 * 1024))
    good = {"ciphertext": "c", "encrypted_data_key": "k", "key_id": "alias/rag-documents"}
    print(validate_envelope(good), validate_envelope(dict(good, plaintext_data_key="p")))
    for item in ({"secret": True, "rotation": True}, {"secret": True}, {"certificate": "public"}, {"certificate": "private"}):
        print(choose_store(item))
    print(mask_emails("prompt: what leave applies to jordan.lee@example.com?"))
