# AI Practitioner Pilot Review
# Lesson: certifications/aws/lessons/54-ai-practitioner-capstone/docs/en.md
# Scope: AWS Certified AI Practitioner exam guide, domain 3.
# Offline decision model; not an AWS API or service emulator.


def decision(authorized, critical_misses, objective_met, owner_signed):
    return "stop" if not authorized or critical_misses else "ship pilot" if objective_met and owner_signed else "review"


def main():
    print("Pilot decision:", decision(True, 0, True, True))


if __name__ == "__main__":
    main()
