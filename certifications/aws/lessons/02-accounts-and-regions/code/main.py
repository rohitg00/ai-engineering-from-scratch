# AWS shared core: 02-accounts-and-regions.
# Lesson: certifications/aws/lessons/02-accounts-and-regions/docs/en.md
# Reference: https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-regions.html
# Synthetic local fixtures only; this demo does not call AWS.

def check_location(account, region, zone, inventory):
    if account not in inventory:
        return "unapproved account"
    regions = inventory[account]
    if region not in regions:
        return "unapproved region"
    if zone not in regions[region]:
        return "unapproved zone"
    return "approved fixture location"


if __name__ == "__main__":
    inventory = {"lab": {"east": ["east-a", "east-b"]}, "prod": {"west": ["west-a"]}}
    print(check_location("lab", "east", "east-b", inventory))
