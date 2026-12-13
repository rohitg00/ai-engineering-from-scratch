# การประเมิน LLM — RAGAS, DeepEval, G-Eval (LLM Evaluation — RAGAS, DeepEval, G-Eval)

> Exact match และ F1 จับความหมายที่เทียบเท่ากันไม่ได้ การรีวิวโดยมนุษย์ก็สเกลไม่ได้ LLM-as-judge คือคำตอบสำหรับ production — ขอให้มีการ calibration เพียงพอจนเชื่อค่าที่ได้ได้

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 5 · 13 (Question Answering), Phase 5 · 14 (Information Retrieval)
**Time:** ~75 minutes

## ปัญหา (The Problem)

ระบบ RAG ของคุณตอบว่า: "June 29th, 2007."
คำตอบอ้างอิง (gold reference) คือ: "June 29, 2007."
Exact Match ได้ 0 คะแนน F1 ได้ประมาณ 75% ส่วนมนุษย์จะให้ 100%

ลองคูณด้วย test case 10,000 รายการ แล้วคูณอีกครั้งด้วยทุกการเปลี่ยนแปลงของ retriever, chunking, prompt หรือโมเดล คุณต้องการ evaluator ที่เข้าใจความหมาย รันได้ถูกในสเกลใหญ่ ไม่บอกผลถดถอยผิด ๆ และชี้ failure mode ที่ถูกต้องออกมาได้

ปี 2026 มีสามเฟรมเวิร์กที่จัดการปัญหานี้ได้โดยตรง

- **RAGAS.** Retrieval-Augmented Generation ASsessment มี RAG metric สี่ตัว (faithfulness, answer-relevance, context-precision, context-recall) ที่ใช้ backend เป็น NLI + LLM-judge ผ่านการวิจัยมาแล้ว และน้ำหนักเบา
- **DeepEval.** Pytest สำหรับ LLM มี metric ของ G-Eval, task-completion, hallucination และ bias ออกแบบมาให้ทำงานกับ CI/CD ได้ตั้งแต่ต้น
- **G-Eval.** เป็นวิธีการ (และเป็น metric ของ DeepEval) คือ LLM-as-judge ที่ใช้ chain-of-thought, เกณฑ์ที่กำหนดเอง และให้คะแนน 0-1

ทั้งสามตัวพึ่งพา LLM-as-judge เป็นหลัก บทเรียนนี้จะปูพื้นความเข้าใจเกี่ยวกับวิธีการนี้และชั้นความเชื่อถือที่อยู่รอบ ๆ มัน

## แนวคิดหลัก (The Concept)

![Four evaluation dimensions, LLM-as-judge architecture](../assets/llm-evaluation.svg)

**LLM-as-judge.** แทนที่ metric แบบตายตัวด้วย LLM ที่ให้คะแนน output ตามเกณฑ์ (rubric) เมื่อมี `(query, context, answer)` ให้ prompt judge LLM ว่า "ให้คะแนน 0-1 สำหรับ faithfulness" แล้วส่งคะแนนกลับมา

เหตุผลที่ได้ผล: LLM สามารถประมาณการตัดสินของมนุษย์ได้ในต้นทุนเพียงเศษเสี้ยวเดียว GPT-4o-mini อยู่ที่ประมาณ ~$0.003 per scored case enables 1000-sample regression eval runs for under $5

เหตุผลที่มันล้มเหลวแบบเงียบ ๆ:

1. **Judge bias.** judge มักชอบคำตอบที่ยาวกว่า คำตอบจากโมเดลตระกูลเดียวกับตัวเอง และคำตอบที่ตรงกับสไตล์ของ prompt
2. **JSON parsing failures.** JSON ที่ผิดรูปแบบ → คะแนนเป็น NaN → ถูกตัดออกจากค่ารวมโดยไม่มีใครรู้ ผู้ใช้ RAGAS เจอปัญหานี้กันมาแล้ว ให้ป้องกันด้วย try/except และกำหนด failure mode ไว้อย่างชัดเจน
3. **Drift ข้ามเวอร์ชันโมเดล.** การอัปเกรด judge จะเปลี่ยนทุก metric ให้ fix judge model + version ไว้

**RAG สี่ตัว**

| Metric | คำถาม | Backend |
|--------|----------|---------|
| Faithfulness | ทุก claim ในคำตอบมาจาก context ที่ดึงมาหรือไม่? | NLI-based entailment |
| Answer relevance | คำตอบตอบคำถามจริงหรือไม่? | สร้างคำถามสมมุติจากคำตอบ แล้วเทียบกับคำถามจริง |
| Context precision | ใน chunk ที่ดึงมา มีสัดส่วนที่เกี่ยวข้องเท่าไร? | LLM-judge |
| Context recall | การดึงข้อมูลได้ทุกอย่างที่จำเป็นหรือไม่? | LLM-judge เทียบกับ gold answer |

**G-Eval.** กำหนดเกณฑ์เองได้ เช่น "คำตอบอ้างอิงแหล่งที่มาที่ถูกต้องหรือไม่?" เฟรมเวิร์กจะขยายเกณฑ์เป็นขั้นตอนการประเมินแบบ chain-of-thought โดยอัตโนมัติ แล้วให้คะแนน 0-1 เหมาะกับมิติคุณภาพเฉพาะโดเมนที่ RAGAS ไม่ครอบคลุม

**Calibration.** อย่าเชื่อคะแนนดิบจาก judge จนกว่าคุณจะมี correlation เทียบกับ label ของมนุษย์ ให้รันตัวอย่างที่มนุษย์ label ด้วยมือ 100 รายการ พล็อตกราฟ judge เทียบกับมนุษย์ แล้วคำนวณ Spearman rho ถ้า rho < 0.7 แปลว่า rubric ของ judge ต้องปรับปรุง

```figure
n5-judge-gauge
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: faithfulness ด้วย NLI (แบบ RAGAS)

```python
from typing import Callable
from transformers import pipeline

nli = pipeline("text-classification",
               model="MoritzLaurer/DeBERTa-v3-large-mnli-fever-anli-ling-wanli",
               top_k=None)

# `llm` is any callable: prompt str -> generated str.
# Example: llm = lambda p: client.messages.create(model="claude-haiku-4-5", ...).content[0].text
LLM = Callable[[str], str]


def atomic_claims(answer: str, llm: LLM) -> list[str]:
    prompt = f"""Break this answer into simple factual claims (one per line):
{answer}
"""
    return llm(prompt).splitlines()


def faithfulness(answer: str, context: str, llm: LLM) -> float:
    claims = atomic_claims(answer, llm)
    if not claims:
        return 0.0
    supported = 0
    for claim in claims:
        result = nli({"text": context, "text_pair": claim})[0]
        entail = next((s for s in result if s["label"] == "entailment"), None)
        if entail and entail["score"] > 0.5:
            supported += 1
    return supported / len(claims)
```

แยกคำตอบออกเป็น atomic claim ตรวจ NLI ของแต่ละ claim เทียบกับ context ที่ดึงมา Faithfulness = สัดส่วนของ claim ที่ได้รับการสนับสนุน

### ขั้นที่ 2: answer relevance

```python
import numpy as np
from sentence_transformers import SentenceTransformer

# encoder: any model implementing .encode(texts, normalize_embeddings=True) -> ndarray
# e.g., encoder = SentenceTransformer("BAAI/bge-small-en-v1.5")

def answer_relevance(question: str, answer: str, encoder, llm: LLM, n: int = 3) -> float:
    prompt = f"Write {n} questions this answer could be the answer to:\n{answer}"
    generated = [line for line in llm(prompt).splitlines() if line.strip()][:n]
    if not generated:
        return 0.0
    q_emb = np.asarray(encoder.encode([question], normalize_embeddings=True)[0])
    g_embs = np.asarray(encoder.encode(generated, normalize_embeddings=True))
    sims = [float(q_emb @ g_emb) for g_emb in g_embs]
    return sum(sims) / len(sims)
```

ถ้าคำตอบบ่งถึงคำถามอื่นที่ต่างจากคำถามที่ถาม relevance จะลดลง

### ขั้นที่ 3: G-Eval custom metric

```python
from deepeval.metrics import GEval
from deepeval.test_case import LLMTestCaseParams, LLMTestCase

metric = GEval(
    name="Correctness",
    criteria="The answer should be factually accurate and match the expected output.",
    evaluation_steps=[
        "Read the expected output.",
        "Read the actual output.",
        "List factual claims in the actual output.",
        "For each claim, mark supported or unsupported by the expected output.",
        "Return score = fraction supported.",
    ],
    evaluation_params=[LLMTestCaseParams.INPUT, LLMTestCaseParams.ACTUAL_OUTPUT, LLMTestCaseParams.EXPECTED_OUTPUT],
)

test = LLMTestCase(input="When was the first iPhone released?",
                   actual_output="June 29th, 2007.",
                   expected_output="June 29, 2007.")
metric.measure(test)
print(metric.score, metric.reason)
```

ขั้นตอนการประเมินคือ rubric การกำหนดขั้นตอนไว้อย่างชัดเจนจะเสถียรกว่า prompt แบบ "ให้คะแนน 0-1" ที่ไม่ได้ระบุขั้นตอน

### ขั้นที่ 4: CI gate

```python
import deepeval
from deepeval.metrics import FaithfulnessMetric, ContextualRelevancyMetric


def test_rag_system():
    cases = load_regression_cases()
    faith = FaithfulnessMetric(threshold=0.85)
    rel = ContextualRelevancyMetric(threshold=0.7)
    for case in cases:
        faith.measure(case)
        assert faith.score >= 0.85, f"faithfulness regression on {case.id}"
        rel.measure(case)
        assert rel.score >= 0.7, f"relevancy regression on {case.id}"
```

ส่งมอบเป็นไฟล์ pytest รันทุก PR และบล็อกการ merge เมื่อพบ regression

### ขั้นที่ 5: toy eval ตั้งแต่ศูนย์

ดู `code/main.py` เป็นการประมาณ faithfulness และ relevance ด้วยไลบรารีมาตรฐานเท่านั้น โดย faithfulness คือการทับซ้อนระหว่าง claim ในคำตอบกับ context ส่วน relevance คือการทับซ้อนระหว่าง token ของคำตอบกับ token ของคำถาม ไม่ได้ใช้ใน production แค่แสดงโครงสร้างให้เห็น

## ข้อผิดพลาดที่ควรระวัง (Pitfalls)

- **ไม่ทำ calibration.** judge ที่มี correlation กับ label ของมนุษย์แค่ 0.3 ก็เป็นแค่สัญญาณรบกวน ต้องมีการ calibration ก่อนส่งมอบ
- **Self-evaluation.** ใช้ LLM ตัวเดียวกันทั้งสร้างและตัดสิน ทำให้คะแนนสูงเกินจริง 10-20% ให้ใช้ judge ที่เป็นโมเดลต่างตระกูล
- **Positional bias ในการตัดสินแบบคู่.** judge มักชอบตัวเลือกที่ถูกนำเสนอก่อน ให้สุ่มลำดับเสมอและรันทั้งสองลำดับ
- **ค่ารวมดิบซ่อนความล้มเหลว.** คะแนนเฉลี่ย 0.85 มักซ่อนความล้มเหลวร้ายแรง 5% ไว้ ให้ตรวจ quantile ล่างเสมอ
- **Golden dataset เสื่อมสภาพ.** eval set ที่ไม่มี version และค่อย ๆ เปลี่ยนไปตามเวลาจะทำให้การเปรียบเทียบข้ามช่วงเวลาพัง ให้ tag dataset ทุกครั้งที่มีการเปลี่ยนแปลง
- **ต้นทุน LLM.** ในสเกลใหญ่ การเรียก judge จะเป็นต้นทุนหลัก ให้ใช้โมเดลที่ถูกที่สุดที่ยังผ่านเกณฑ์ calibration ได้ เช่น GPT-4o-mini, Claude Haiku, Mistral-small

## การนำไปใช้ (Use It)

สแตกที่ใช้กันในปี 2026:

| กรณีการใช้งาน | Framework |
|---------|-----------|
| การมอนิเตอร์คุณภาพ RAG | RAGAS (4 metrics) |
| ด่าน regression ของ CI/CD | DeepEval + pytest |
| เกณฑ์เฉพาะโดเมน | G-Eval ใน DeepEval |
| การมอนิเตอร์ live-traffic แบบออนไลน์ | RAGAS ในโหมด reference-free |
| การตรวจสอบแบบ human-in-the-loop | LangSmith หรือ Phoenix พร้อม annotation UI |
| Red-teaming / การประเมินความปลอดภัย | Promptfoo + DeepEval |

สแตกทั่วไป: ใช้ RAGAS สำหรับมอนิเตอร์, DeepEval สำหรับ CI, G-Eval สำหรับมิติใหม่ ๆ ให้รันทั้งสามตัว เพราะผลที่ไม่ตรงกันนั้นให้ข้อมูลที่มีประโยชน์

## ส่งมอบ (Ship It)

บันทึกเป็น `outputs/skill-eval-architect.md`:

```markdown
---
name: eval-architect
description: Design an LLM evaluation plan with calibrated judge and CI gates.
version: 1.0.0
phase: 5
lesson: 27
tags: [nlp, evaluation, rag]
---

Given a use case (RAG / agent / generative task), output:

1. Metrics. Faithfulness / relevance / context-precision / context-recall + any custom G-Eval metrics with criteria.
2. Judge model. Named model + version, rationale for cost vs accuracy.
3. Calibration. Hand-labeled set size, target Spearman rho vs human > 0.7.
4. Dataset versioning. Tag strategy, change log, stratification.
5. CI gate. Thresholds per metric, regression-window logic, bottom-quantile alert.

Refuse to rely on a judge untested against ≥50 human-labeled examples. Refuse self-evaluation (same model generates + judges). Refuse aggregate-only reporting without bottom-10% surfacing. Flag any pipeline where judge upgrade lands without parallel baseline eval.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย.** ใช้ RAGAS กับตัวอย่าง RAG 10 รายการที่รู้ว่ามี hallucination อยู่ แล้วตรวจว่า metric faithfulness จับได้ครบทุกรายการ
2. **ปานกลาง.** label คำตอบ QA 50 รายการด้วยมือ ให้คะแนน 0-1 ตามความถูกต้อง ให้คะแนนด้วย G-Eval แล้ววัด Spearman rho ระหว่าง judge กับมนุษย์
3. **ยาก.** เขียน pytest CI gate ด้วย DeepEval ทำให้ retriever ถดถอยโดยตั้งใจ แล้วตรวจว่า gate ล้มเหลว เพิ่มการแจ้งเตือนสำหรับ bottom quantile ด้วยการเช็ค threshold กับ 10% ที่ต่ำที่สุด

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปพูดว่า | จริง ๆ แล้วหมายถึง |
|------|-----------------|-----------------------|
| LLM-as-judge | การให้คะแนนด้วย LLM | ใช้ prompt สั่งให้ judge model ให้คะแนน output 0-1 ตาม rubric |
| RAGAS | ไลบรารี metric ของ RAG | eval framework โอเพนซอร์สที่มี RAG metric แบบ reference-free 4 ตัว |
| Faithfulness | คำตอบมีหลักฐานรองรับหรือไม่? | สัดส่วนของ claim ในคำตอบที่ context ที่ดึงมาให้ entailment รองรับ |
| Context precision | chunk ที่ดึงมาเกี่ยวข้องหรือไม่? | สัดส่วนของ top-K chunk ที่มีผลจริง |
| Context recall | การดึงข้อมูลหาทุกอย่างเจอหรือไม่? | สัดส่วนของ claim ใน gold answer ที่ chunk ที่ดึงมารองรับ |
| G-Eval | LLM judge แบบกำหนดเอง | rubric + ขั้นตอนการประเมินแบบ chain-of-thought + คะแนน 0-1 |
| Calibration | เชื่อแต่ต้องตรวจสอบ | Spearman correlation ระหว่างคะแนนของ judge กับคะแนนของมนุษย์ |

## อ่านเพิ่มเติม (Further Reading)

- [Es et al. (2023). RAGAS: Automated Evaluation of Retrieval Augmented Generation](https://arxiv.org/abs/2309.15217) — เปเปอร์ของ RAGAS
- [Liu et al. (2023). G-Eval: NLG Evaluation using GPT-4 with Better Human Alignment](https://arxiv.org/abs/2303.16634) — เปเปอร์ของ G-Eval
- [DeepEval docs](https://deepeval.com/docs/metrics-introduction) — สแตก production แบบโอเพนซอร์ส
- [Zheng et al. (2023). Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena](https://arxiv.org/abs/2306.05685) — อคติ, calibration, และข้อจำกัด
- [MLflow GenAI Scorer](https://mlflow.org/blog/third-party-scorers) — เฟรมเวิร์กที่รวม RAGAS, DeepEval, Phoenix เข้าด้วยกัน
