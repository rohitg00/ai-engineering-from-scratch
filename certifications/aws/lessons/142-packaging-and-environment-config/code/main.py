# AWS Developer Associate (DVA-C03): 142-packaging-and-environment-config.
# Lesson: certifications/aws/lessons/142-packaging-and-environment-config/docs/en.md
# Reference: https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html
# Synthetic local fixtures only; this demo does not call AWS.

ZIP_UPLOAD_MB = 50
UNZIPPED_MB = 250
IMAGE_GB = 10
MAX_LAYERS = 5


def choose_package(zipped_mb, unzipped_mb, layers=0, needs_os_packages=False):
    if layers > MAX_LAYERS:
        return "invalid: more than 5 layers"
    if needs_os_packages or unzipped_mb > UNZIPPED_MB:
        if unzipped_mb > IMAGE_GB * 1024:
            return "invalid: larger than the 10 GB image limit"
        return "container image"
    upload = "direct upload" if zipped_mb <= ZIP_UPLOAD_MB else "upload through S3"
    kind = ".zip with layers" if layers else ".zip"
    return f"{kind} ({upload})"


def resolve(parameters, app, environment, key):
    for path in (f"/{app}/{environment}/{key}", f"/{app}/shared/{key}"):
        if path in parameters:
            return path, parameters[path]
    raise KeyError(f"no value for {key} in {environment} or shared")


PARAMETERS = {
    "/rag/dev/model_id": "example-small-text-model",
    "/rag/prod/model_id": "example-large-text-model",
    "/rag/shared/max_tokens": "512",
}


if __name__ == "__main__":
    print(choose_package(12, 40))
    print(choose_package(180, 600))
    print(choose_package(20, 70, layers=1))
    for environment in ("dev", "prod"):
        print(environment, resolve(PARAMETERS, "rag", environment, "model_id"), resolve(PARAMETERS, "rag", environment, "max_tokens"))
