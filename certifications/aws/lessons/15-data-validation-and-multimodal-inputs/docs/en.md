# Validate and Prepare Data for FM Consumption

> A model cannot fix bad inputs, so measure data quality before it reaches the prompt and quarantine what fails.

**Type:** Build
**Languages:** Python
**Prerequisites:** [06](../../06-bedrock-fundamentals/docs/en.md), [11](../../11-genai-solution-design/docs/en.md)
**Time:** ~55 minutes

## Learning Objectives

- Define completeness, validity, and freshness rules for data that feeds an FM
- Choose between AWS Glue Data Quality, SageMaker Data Wrangler, and Lambda checks
- Route text, image, audio, and tabular inputs to the right processing step
- Format inputs as Converse API messages and dialog turns
- Publish quality metrics and quarantine failing records with a reason

## The Concept

Task 1.3 covers data validation and processing pipelines for FM consumption. The output of a generative application is bounded by its inputs: a truncated contract, an audio file with no transcript, or a table with shifted columns produces confident nonsense. A validation pipeline measures inputs against explicit rules, passes clean records on, sends failures to quarantine with a reason, and emits metrics so you notice when a source degrades.

## Pick the validation tool by data shape

AWS Glue Data Quality evaluates rules written in Data Quality Definition Language (DQDL) against tables in the Data Catalog or data frames in Glue jobs. Rules such as `Completeness "claim_id" > 0.99` or `ColumnValues "currency" in ["EUR","USD"]` produce a score and per-rule results you can publish to CloudWatch and act on in the job. Use it for batch tabular sources feeding retrieval or prompts.

SageMaker Data Wrangler is an interactive tool for exploring and transforming datasets, with built-in data quality and insights reports. It suits analysts preparing a dataset once, such as an evaluation set, and can export the flow to a processing job.

Custom Lambda functions fit per-request or per-document checks in an event-driven pipeline: an S3 upload triggers Lambda, which checks file type, size, page count, encoding, and required fields before the document enters a Knowledge Base data source. Publish custom CloudWatch metrics for pass rate and failure reasons so alarms can fire when a source starts sending bad files.

## Process each modality

| Input | Processing | Output to the FM |
|---|---|---|
| Text documents | Normalize encoding, strip boilerplate, extract entities with Amazon Comprehend | Clean text with metadata |
| Scanned PDFs and images | Amazon Bedrock Data Automation or a multimodal model for extraction | Text, fields, or image content blocks |
| Audio | Amazon Transcribe, optionally with speaker labels | Transcript text |
| Tables | Validate schema, convert to compact Markdown or JSON | Text block within token budget |

Bedrock multimodal models accept image and document content blocks in the Converse API, so you do not always need a separate extraction step. Large batch transformations, such as reprocessing a year of transcripts, belong in SageMaker Processing or a Glue job rather than Lambda.

### Format for the model

The Converse API expects a `messages` list of alternating `user` and `assistant` roles, each with a `content` list of blocks such as `text`, `image`, or `document`, and an optional `system` list. A dialog application should store turns in that shape (for example in DynamoDB keyed by session) so history can be replayed without reformatting. SageMaker endpoints need whatever JSON the serving container expects, so record the schema with the endpoint.

### Improve input quality

Normalization raises consistency: unify date formats, expand abbreviations, remove duplicate passages, and tag entities. Amazon Comprehend can extract entities and detect language; a small Bedrock model can rewrite messy text into a clean, structured form before the main call. Keep the original alongside the cleaned version for audit.

## Common traps

- Validating only file presence, so empty or truncated documents enter the index.
- Dropping failing records silently instead of quarantining them with a reason.
- Sending audio file references to a text model that cannot read them.

## Interactive Lab

```figure
aws-15-data-validation-and-multimodal-inputs
```

The Input validation gate figure is a scenario selector. Pick each incoming record option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

Add three records of your own to the reference file: a valid audio record, an image over the size limit, and a table missing a required column. Predict the checker's decision for each, run it, and compare.

## Shipped Artifact

Start from [`outputs/input-pipeline.json`](../outputs/input-pipeline.json). It holds the validation rules, modality routes, the quarantine target, metrics, and sample records. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/15-data-validation-and-multimodal-inputs
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker validates the pipeline and prints the decision for each sample record. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

The [capstone](../../39-agentcore-agent-capstone/docs/en.md) agent ingests documents for its tool. Run those documents through a pipeline in this shape and keep the quarantine report as evidence.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [AWS Glue Data Quality](https://docs.aws.amazon.com/glue/latest/dg/glue-data-quality.html)
- [Converse API message format](https://docs.aws.amazon.com/bedrock/latest/userguide/conversation-inference-call.html)
- [Amazon Bedrock Data Automation](https://docs.aws.amazon.com/bedrock/latest/userguide/bda.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
