# AWS Security Specialty track: 241-organization-logging-and-log-troubleshooting.
# Lesson: certifications/aws/lessons/241-organization-logging-and-log-troubleshooting/docs/en.md
# Reference: https://docs.aws.amazon.com/awscloudtrail/latest/userguide/creating-trail-organization.html
# Synthetic local fixtures only; this demo does not call AWS.

REQUIRED_TRAIL = {
    "organization_trail": "trail does not cover every member account",
    "multi_region": "trail misses events from other Regions",
    "log_file_validation": "digest files cannot prove the logs were not changed",
}
CMK_GAP = "log objects are not encrypted with a customer managed key"


def trail_gaps(trail, separate_decrypt_control=True):
    gaps = [message for key, message in REQUIRED_TRAIL.items() if not trail.get(key)]
    if separate_decrypt_control and not trail.get("kms_encrypted"):
        gaps.append(CMK_GAP)
    return gaps


def data_event_gaps(sensitive_buckets, data_event_buckets):
    return sorted(set(sensitive_buckets) - set(data_event_buckets))


def diagnose_missing_logs(state):
    if not state.get("logging_enabled", False):
        return "logging is stopped on the trail"
    if not state.get("bucket_policy_allows_service", False):
        return "bucket policy does not allow the CloudTrail service principal to write"
    if state.get("kms_encrypted") and not state.get("key_policy_allows_service", False):
        return "KMS key policy does not allow CloudTrail to use the key"
    if state.get("event_type") == "data" and not state.get("data_events_selected", False):
        return "data events are not selected on this trail"
    return "delivery path is healthy; check the event time window and Region"


def retention_days_short(log_sources, minimum_days):
    return sorted(name for name, days in log_sources.items() if days < minimum_days)


if __name__ == "__main__":
    trail = {"organization_trail": True, "multi_region": True, "log_file_validation": False, "kms_encrypted": True}
    print("trail gaps:", trail_gaps(trail))
    print("data event gaps:", data_event_gaps(["policy-corpus", "evidence"], ["evidence"]))
    print(diagnose_missing_logs({"logging_enabled": True, "bucket_policy_allows_service": True,
                                 "kms_encrypted": True, "key_policy_allows_service": False}))
