# การประเมิน Long-Context — NIAH, RULER, LongBench, MRCR (Long-Context Evaluation — NIAH, RULER, LongBench, MRCR)

> Gemini 3 Pro โฆษณาว่ารองรับ context 10M tokens เมื่อถึง 1M tokens MRCR แบบ 8-needle ลดลงเหลือ 26.3% สิ่งที่โฆษณาไว้ ≠ สิ่งที่ใช้งานได้จริง การประเมิน long-context บอกความสามารถจริงของโมเดลที่คุณกำลังจะ ship

**Type:** Learn
**Languages:** Python, TypeScript
**Prerequisites:** Phase 5 · 13 (Question Answering), Phase 5 · 23 (Chunking Strategies)
**Time:** ~60 minutes

## ปัญหา (The Problem)

สมมติคุณมีสัญญา 200 หน้า โมเดลอ้างว่ารองรับ context 1M tokens คุณวางสัญญาทั้งฉบับแล้วถามว่า "เงื่อนไขการยกเลิกสัญญาอยู่ตรงไหน" โมเดลตอบได้ แต่ตอบจากหน้าปกเพราะเงื่อนไขการยกเลิกอยู่ลึกถึงประมาณ 120k tokens ซึ่งเกินจุดที่โมเดลให้ attention จริง

นี่คือช่องว่างของความสามารถ context ในปี 2026 สเปกบอกว่า 1M หรือ 10M แต่ความเป็นจริงคือใช้ได้จริงประมาณ 60-70% ของตัวเลขนั้น และ "ใช้ได้จริง" ขึ้นอยู่กับงานที่ทำ

- **Retrieval (single needle in haystack):** แม่นเกือบสมบูรณ์จนถึงค่าสูงสุดที่โฆษณาในโมเดลระดับ frontier
- **Multi-hop / aggregation:** ประสิทธิภาพตกลงอย่างรวดเร็วหลังประมาณ 128k ในโมเดลส่วนใหญ่
- **Reasoning over dispersed facts:** งานแรกที่จะล้มเหลว

การประเมิน long-context วัดแกนเหล่านี้ บทเรียนนี้จะตั้งชื่อ benchmark แต่ละตัว บอกว่ามันวัดอะไรจริง ๆ และวิธีสร้าง needle test แบบกำหนดเองสำหรับโดเมนของคุณ

## แนวคิด (The Concept)

![NIAH baseline, RULER multi-task, LongBench holistic](../assets/long-context-eval.svg)

**Needle-in-a-Haystack (NIAH, 2023).** วางข้อเท็จจริง ("คำวิเศษคือ pineapple") ไว้ที่ความลึกที่กำหนดใน context ยาว แล้วให้โมเดลดึงข้อมูลนั้นออกมา ไล่ทดสอบทั้ง depth × length เป็น benchmark ด้าน long-context ตัวแรก ตอนนี้โมเดลระดับ frontier ทำคะแนนได้เต็มในเกณฑ์นี้แล้ว จึงเป็น baseline ที่จำเป็นแต่ไม่พอ

**RULER (Nvidia, 2024).** มี 13 ประเภทงานใน 4 หมวด ได้แก่ retrieval (single / multi-key / multi-value), multi-hop tracing (variable tracking), aggregation (common word frequency) และ QA ปรับความยาว context ได้ตั้งแต่ 4k ถึง 128k+ ใช้เผยให้เห็นโมเดลที่ทำ NIAH ได้เต็มแต่ล้มเหลวกับ multi-hop ในการเปิดตัวปี 2024 มีเพียงครึ่งหนึ่งของ 17 โมเดลที่อ้างว่ารองรับ 32k+ ที่คุณภาพยังคงอยู่ที่ 32k

**LongBench v2 (2024).** มีคำถามแบบ multiple-choice 503 ข้อ context ขนาด 8k ถึง 2M คำ แบ่งเป็นหกหมวดงาน ได้แก่ single-doc QA, multi-doc QA, long in-context learning, long dialogue, code repo และ long structured data เป็น benchmark มาตรฐานสำหรับพฤติกรรม long-context ในงานจริง

**MRCR (Multi-Round Coreference Resolution).** coreference แบบหลายรอบในขนาดใหญ่ มีรูปแบบ 8-needle, 24-needle และ 100-needle แสดงให้เห็นว่าโมเดลจัดการข้อเท็จจริงได้กี่ข้อก่อนที่ attention จะเสื่อม

**NoLiMa.** "Non-lexical needle" needle กับ query ไม่มีคำที่ซ้ำกันตรงตัวเลย การดึงข้อมูลต้องใช้การให้เหตุผลเชิงความหมายหนึ่งขั้น ยากกว่า NIAH

**HELMET.** ต่อเอกสารจำนวนมากเข้าด้วยกันแล้วถามคำถามจากเอกสารใดเอกสารหนึ่ง ทดสอบ selective attention

**BABILong.** ฝังสายการให้เหตุผลของ bAbI ไว้ใน haystack ที่ไม่เกี่ยวข้อง ทดสอบการให้เหตุผลใน haystack ไม่ใช่แค่การดึงข้อมูล

### สิ่งที่ควรรายงานจริง ๆ

- **Advertised context window.** ตัวเลขบนสเปกชีต
- **Effective retrieval length.** ความยาวที่ NIAH ผ่านเกณฑ์ที่กำหนด (เช่น 90%)
- **Effective reasoning length.** ความยาวที่ multi-hop หรือ aggregation ผ่านเกณฑ์เดียวกัน
- **Degradation curve.** ความแม่นยำเทียบกับความยาว context พล็อตแยกตามประเภทงาน

ควรมีสองตัวเลขในสเปกชีตของคุณ คือ retrieval-effective และ reasoning-effective โดยทั่วไป reasoning-effective จะอยู่ที่ 25-50% ของ window ที่โฆษณา

```figure
gx-niah-decay
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: NIAH แบบกำหนดเองสำหรับโดเมนของคุณ

ดู `code/main.py` โครงร่างเป็นดังนี้:

```python
def build_haystack(filler_text, needle, depth_ratio, total_tokens):
    if not (0.0 <= depth_ratio <= 1.0):
        raise ValueError(f"depth_ratio must be in [0, 1], got {depth_ratio}")
    if total_tokens <= 0:
        raise ValueError(f"total_tokens must be positive, got {total_tokens}")

    filler_tokens = tokenize(filler_text)
    needle_tokens = tokenize(needle)
    if not filler_tokens:
        raise ValueError("filler_text produced no tokens")

    # Repeat filler until long enough to fill the haystack body.
    body_len = max(total_tokens - len(needle_tokens), 0)
    while len(filler_tokens) < body_len:
        filler_tokens = filler_tokens + filler_tokens
    filler_tokens = filler_tokens[:body_len]

    insert_at = min(int(body_len * depth_ratio), body_len)
    haystack = filler_tokens[:insert_at] + needle_tokens + filler_tokens[insert_at:]
    return " ".join(haystack)


def score_niah(model, haystack, question, expected):
    answer = model.complete(f"Context: {haystack}\nQ: {question}\nA:", max_tokens=50)
    return 1 if expected.lower() in answer.lower() else 0
```

ไล่ทดสอบ `depth_ratio` ∈ {0, 0.25, 0.5, 0.75, 1.0} × `total_tokens` ∈ {1k, 4k, 16k, 64k} แล้ววาดเป็น heatmap นั่นคือการ์ด NIAH ของโมเดลเป้าหมายของคุณ

### ขั้นที่ 2: รูปแบบ multi-needle

```python
def build_multi_needle(filler, needles, total_tokens):
    depths = [0.1, 0.4, 0.7]
    chunks = [filler[:int(total_tokens * 0.1)]]
    for depth, needle in zip(depths, needles):
        chunks.append(needle)
        next_chunk = filler[int(total_tokens * depth): int(total_tokens * (depth + 0.3))]
        chunks.append(next_chunk)
    return " ".join(chunks)
```

คำถามอย่าง "คำวิเศษทั้งสามคืออะไร" ต้องดึงข้อมูลออกมาครบทั้งสามคำ ความสำเร็จของ single-needle ไม่ได้บอกว่าจะสำเร็จกับ multi-needle

### ขั้นที่ 3: multi-hop variable tracing (แบบ RULER)

```python
haystack = """X1 = 42. ... (filler) ... X2 = X1 + 10. ... (filler) ... X3 = X2 * 2."""
question = "What is X3?"
```

คำตอบต้องไล่ตามการ assign สามทอด โมเดลระดับ frontier ที่ 128k มักตกลงเหลือความแม่นยำ 50-70% ในงานนี้

### ขั้นที่ 4: LongBench v2 บน stack ของคุณ

```python
from datasets import load_dataset
longbench = load_dataset("THUDM/LongBench-v2")

def eval_model_on_longbench(model, subset="single-doc-qa"):
    tasks = [x for x in longbench["test"] if x["task"] == subset]
    correct = 0
    for x in tasks:
        answer = model.complete(x["context"] + "\n\nQ: " + x["question"], max_tokens=20)
        if normalize(answer) == normalize(x["answer"]):
            correct += 1
    return correct / len(tasks)
```

รายงานความแม่นยำแยกตามหมวด คะแนนรวมซ่อนความต่างของแต่ละประเภทงานไว้มาก

## ข้อควรระวัง (Pitfalls)

- **ประเมินด้วย NIAH อย่างเดียว.** การผ่าน NIAH ที่ 1M tokens ไม่ได้บอกอะไรเกี่ยวกับ multi-hop ให้รัน RULER หรือ multi-hop test ของคุณเองเสมอ
- **การสุ่มความลึกแบบสม่ำเสมอ.** หลายการใช้งานทดสอบแค่ depth=0.5 ให้ทดสอบ depth=0, 0.25, 0.5, 0.75, 1.0 เพราะปรากฏการณ์ "lost in the middle" มีอยู่จริง
- **การซ้ำของคำศัพท์กับ filler.** ถ้า needle มีคำสำคัญที่ซ้ำกับ filler การดึงข้อมูลจะกลายเป็นเรื่องง่ายเกินไป ให้ใช้ needle ที่ไม่ซ้ำคำแบบ NoLiMa
- **ไม่สนใจ latency.** prompt 1M tokens ใช้เวลา 30-120 วินาทีในการ prefill ให้วัด time-to-first-token ควบคู่ไปกับความแม่นยำ
- **ตัวเลขที่ผู้ให้บริการรายงานเอง.** OpenAI, Google, Anthropic ต่างเผยแพร่คะแนนของตัวเอง ให้รันทดสอบซ้ำแบบอิสระกับกรณีใช้งานของคุณเสมอ

## นำไปใช้ (Use It)

stack ปี 2026:

| สถานการณ์ | Benchmark |
|-----------|-----------|
| การตรวจสอบเบื้องต้นอย่างรวดเร็ว | NIAH แบบกำหนดเองที่ 3 depths × 3 lengths |
| การเลือกโมเดลสำหรับ production | RULER (13 tasks) ที่ความยาวเป้าหมายของคุณ |
| คุณภาพ QA ในงานจริง | ชุดย่อย single-doc-QA ของ LongBench v2 |
| การให้เหตุผลแบบ multi-hop | BABILong หรือ variable-tracing แบบกำหนดเอง |
| การสนทนา / dialogue | MRCR 8-needle ที่ความยาวเป้าหมายของคุณ |
| การถดถอยเมื่ออัปเกรดโมเดล | ชุด harness NIAH + RULER ภายในที่ตายตัว รันทุกครั้งที่มีโมเดลใหม่ |

กฎง่าย ๆ สำหรับ production: อย่าเชื่อ context window จนกว่าคุณจะได้ผลจาก NIAH บวกกับงานให้เหตุผลอีกหนึ่งงาน ที่ความยาวที่คุณตั้งใจใช้

## ส่งมอบ (Ship It)

บันทึกเป็น `outputs/skill-long-context-eval.md`:

```markdown
---
name: long-context-eval
description: Design a long-context evaluation battery for a given model and use case.
version: 1.0.0
phase: 5
lesson: 28
tags: [nlp, long-context, evaluation]
---

Given a target model, target context length, and use case, output:

1. Tests. NIAH depth × length grid; RULER multi-hop; custom domain task.
2. Sampling. Depths 0, 0.25, 0.5, 0.75, 1.0 at each length.
3. Metrics. Retrieval pass rate; reasoning pass rate; time-to-first-token; cost-per-query.
4. Cutoff. Effective retrieval length (90% pass) and effective reasoning length (70% pass). Report both.
5. Regression. Fixed harness, rerun on every model upgrade, surface deltas.

Refuse to trust a context window from the model card alone. Refuse NIAH-only evaluation for any multi-hop workload. Refuse vendor self-reported long-context scores as independent evidence.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย.** สร้าง NIAH ที่มี 3 depths (0.25, 0.5, 0.75) × 3 lengths (1k, 4k, 16k) รันกับโมเดลใดก็ได้ แล้วพล็อต pass rate เป็น heatmap ขนาด 3×3
2. **ปานกลาง.** เพิ่มรูปแบบ 3-needle วัดการดึงข้อมูลครบทั้ง 3 ข้อที่แต่ละความยาว แล้วเปรียบเทียบกับ pass rate ของ single-needle ที่ความยาวเดียวกัน
3. **ยาก.** สร้างงาน variable-tracing (X1 → X2 → X3 ที่มี 3 hops) ฝังอยู่ใน filler 64k วัดความแม่นยำบนโมเดล frontier 3 ตัว แล้วรายงาน effective reasoning length ของแต่ละโมเดล

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|-----------------|-----------------------|
| NIAH | Needle in haystack | วางข้อเท็จจริงใน filler แล้วให้โมเดลดึงข้อมูลนั้นออกมา |
| RULER | NIAH ระดับเทพ | 13 ประเภทงานใน retrieval / multi-hop / aggregation / QA |
| Effective context | ความจุที่แท้จริง | ความยาวที่ความแม่นยำยังคงอยู่เหนือเกณฑ์ |
| Lost in the middle | อคติเรื่องความลึก | โมเดลให้ attention กับเนื้อหาตรงกลางของ input ยาว ๆ น้อยเกินไป |
| Multi-needle | หลายข้อเท็จจริงพร้อมกัน | วางหลาย needle; ทดสอบการจัดการ attention ไม่ใช่แค่การดึงข้อมูล |
| MRCR | Multi-round coref | coreference แบบ 8, 24 หรือ 100 needle; เผยให้เห็น attention ที่อิ่มตัว |
| NoLiMa | Non-lexical needle | needle กับ query ไม่มี token ที่ซ้ำกันตรงตัว ต้องใช้การให้เหตุผล |

## อ่านเพิ่มเติม (Further Reading)

- [Kamradt (2023). Needle in a Haystack analysis](https://github.com/gkamradt/LLMTest_NeedleInAHaystack) — repo ต้นฉบับของ NIAH
- [Hsieh et al. (2024). RULER: What's the Real Context Size of Your Long-Context LMs?](https://arxiv.org/abs/2404.06654) — benchmark หลายงาน
- [Bai et al. (2024). LongBench v2](https://arxiv.org/abs/2412.15204) — การประเมิน long-context ในงานจริง
- [Modarressi et al. (2024). NoLiMa: Non-lexical needles](https://arxiv.org/abs/2404.06666) — needle ที่ยากขึ้น
- [Kuratov et al. (2024). BABILong](https://arxiv.org/abs/2406.10149) — การให้เหตุผลใน haystack
- [Liu et al. (2024). Lost in the Middle: How Language Models Use Long Contexts](https://arxiv.org/abs/2307.03172) — งานวิจัยเรื่องอคติความลึก
