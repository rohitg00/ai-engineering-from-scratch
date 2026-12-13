# The ML Lifecycle on AWS
# Lesson: certifications/aws/lessons/43-ml-lifecycle/docs/en.md
# Scope: AWS Certified AI Practitioner exam guide, domain 1.
# Offline decision model; not an AWS API or service emulator.


def next_stage(data_ready, trained, accepted, deployed, drift):
    return "investigate drift" if deployed and drift else "monitor" if deployed else "prepare data" if not data_ready else "train" if not trained else "evaluate" if not accepted else "deploy"


def main():
    print("Next stage:", next_stage(False, False, False, False, False))


if __name__ == "__main__":
    main()
