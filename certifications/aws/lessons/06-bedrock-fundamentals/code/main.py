# AWS shared core: 06-bedrock-fundamentals.
# Lesson: certifications/aws/lessons/06-bedrock-fundamentals/docs/en.md
# Reference: https://docs.aws.amazon.com/bedrock/latest/userguide/what-is-bedrock.html
# Synthetic local fixtures only; this demo does not call AWS.

def select_interface(task, portable_messages, capabilities):
    needed = {"chat": "messages", "vectorize": "embeddings"}.get(task)
    if needed is None or needed not in capabilities:
        return "review model capabilities"
    if task == "chat" and portable_messages and "converse" in capabilities:
        return "Converse"
    if "invoke-model" in capabilities:
        return "InvokeModel"
    return "review supported interfaces"


if __name__ == "__main__":
    print(select_interface("chat", True, {"messages", "converse", "invoke-model"}))
