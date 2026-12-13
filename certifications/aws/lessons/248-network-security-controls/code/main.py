# AWS Security Specialty track: 248-network-security-controls.
# Lesson: certifications/aws/lessons/248-network-security-controls/docs/en.md
# Reference: https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html
# Reference: https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-groups.html
# Synthetic local fixtures only; this demo does not call AWS.


def nacl_decision(entries, port):
    for entry in sorted(entries, key=lambda e: e["number"]):
        low, high = entry["ports"]
        if low <= port <= high:
            return entry["action"]
    return "deny"


def security_group_allows(rules, port, source):
    return any(rule["port"] == port and rule["source"] == source for rule in rules)


def inbound_flow(path, port, source, client_port):
    if nacl_decision(path["nacl_inbound"], port) != "allow":
        return "blocked by inbound network ACL"
    if not security_group_allows(path["security_group"], port, source):
        return "blocked by security group"
    if nacl_decision(path["nacl_outbound"], client_port) != "allow":
        return "response blocked by outbound network ACL"
    return "allowed"


def segment_violations(flows, allowed_pairs):
    return sorted({(src, dst) for src, dst in flows if (src, dst) not in allowed_pairs})


if __name__ == "__main__":
    path = {
        "nacl_inbound": [{"number": 100, "ports": (443, 443), "action": "allow"}],
        "nacl_outbound": [{"number": 100, "ports": (443, 443), "action": "allow"}],
        "security_group": [{"port": 443, "source": "alb-sg"}],
    }
    print(inbound_flow(path, 443, "alb-sg", client_port=50123))
    path["nacl_outbound"].append({"number": 110, "ports": (1024, 65535), "action": "allow"})
    print(inbound_flow(path, 443, "alb-sg", client_port=50123))
    print(segment_violations([("web", "app"), ("web", "db")], {("web", "app"), ("app", "db")}))
