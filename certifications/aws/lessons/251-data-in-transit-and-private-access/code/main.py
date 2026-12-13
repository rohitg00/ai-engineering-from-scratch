# AWS Security Specialty track: 251-data-in-transit-and-private-access.
# Lesson: certifications/aws/lessons/251-data-in-transit-and-private-access/docs/en.md
# Reference: https://docs.aws.amazon.com/AmazonS3/latest/userguide/security-best-practices.html
# Reference: https://docs.aws.amazon.com/vpc/latest/privatelink/vpc-endpoints-access.html
# Synthetic local fixtures only; this demo does not call AWS.

TLS_ORDER = {"TLSv1.0": 0, "TLSv1.1": 1, "TLSv1.2": 2, "TLSv1.3": 3}


def bucket_request(policy, request):
    if policy.get("deny_insecure_transport") and not request["secure_transport"]:
        return "denied: aws:SecureTransport is false"
    required = policy.get("required_vpce")
    if required and request.get("source_vpce") != required:
        return "denied: request did not come through the required VPC endpoint"
    return "allowed by bucket policy"


def endpoint_policy_allows(endpoint_policy, bucket):
    return bucket in endpoint_policy["allowed_buckets"]


def listener_gaps(listener, minimum="TLSv1.2"):
    gaps = []
    if listener["protocol"] != "HTTPS":
        gaps.append("listener does not use HTTPS")
    elif TLS_ORDER[listener["min_tls"]] < TLS_ORDER[minimum]:
        gaps.append(f"security policy allows {listener['min_tls']}")
    if listener.get("target_protocol") == "HTTP" and listener.get("end_to_end_required"):
        gaps.append("traffic to targets is not encrypted")
    return gaps


if __name__ == "__main__":
    policy = {"deny_insecure_transport": True, "required_vpce": "vpce-0a1b"}
    print(bucket_request(policy, {"secure_transport": True, "source_vpce": None}))
    print(bucket_request(policy, {"secure_transport": True, "source_vpce": "vpce-0a1b"}))
    print(endpoint_policy_allows({"allowed_buckets": {"corp-reports"}}, "personal-uploads"))
    print(listener_gaps({"protocol": "HTTPS", "min_tls": "TLSv1.0", "target_protocol": "HTTP", "end_to_end_required": True}))
