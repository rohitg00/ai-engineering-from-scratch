# การสรุปข้อความ (Text Summarization)

> ระบบ extractive บอกคุณว่าเอกสารพูดอะไร ส่วนระบบ abstractive บอกคุณว่าผู้เขียนหมายถึงอะไร งานต่างกัน จุดที่พลาดก็ต่างกัน

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 5 · 02 (BoW + TF-IDF), Phase 5 · 11 (Machine Translation)
**Time:** ~75 minutes

## ปัญหา (The Problem)

บทความข่าวยาว 2,000 คำโผล่ขึ้นมาใน feed ของคุณ และคุณต้องการสรุปให้เหลือ 120 คำ คุณมีสองทางเลือก คือเลือกสามประโยคที่สำคัญที่สุดจากบทความ (extractive) หรือเขียนเนื้อหาใหม่ด้วยคำของคุณเอง (abstractive) ทั้งสองแบบเรียกว่าการสรุปข้อความ (summarization) เหมือนกัน แต่เป็นคนละปัญหากันโดยสิ้นเชิง

การสรุปแบบ extractive เป็นปัญหาการจัดอันดับ ให้คะแนนทุกประโยคแล้วคืนค่าประโยคอันดับต้น ๆ จำนวน `k` ประโยค output จะถูกหลักไวยากรณ์เสมอเพราะยกมาทั้งประโยคโดยไม่แก้ไข ความเสี่ยงคือพลาดเนื้อหาที่กระจายอยู่ทั่วบทความ

การสรุปแบบ abstractive เป็นปัญหาการสร้างข้อความ transformer จะสร้างข้อความใหม่โดยอิงจาก input ผลลัพธ์อ่านลื่นและกระชับ แต่อาจ hallucinate ข้อเท็จจริงที่ไม่มีอยู่ในต้นฉบับ ความเสี่ยงคือการแต่งเรื่องขึ้นมาอย่างมั่นใจ

บทเรียนนี้สร้างทั้งสองแบบ พร้อมจุดล้มเหลวที่เป็นของแต่ละแบบ

## แนวคิด (The Concept)

![Extractive TextRank vs abstractive transformer](../assets/summarization.svg)

**Extractive** มองบทความเป็นกราฟ โดยโหนดคือประโยค และเส้นเชื่อม (edge) คือความคล้ายกัน รัน PageRank (หรืออัลกอริทึมที่คล้ายกัน) บนกราฟเพื่อให้คะแนนประโยคตามระดับการเชื่อมโยงกับประโยคอื่น ๆ ทั้งหมด ประโยคที่ได้คะแนนสูงสุดคือบทสรุป การเขียนแบบมาตรฐานคือ **TextRank** (Mihalcea และ Tarau, 2004)

**Abstractive** fine-tune transformer แบบ encoder-decoder (BART, T5, Pegasus) บนคู่เอกสาร-บทสรุป ตอน inference โมเดลจะอ่านเอกสารแล้วสร้างบทสรุปทีละ token ผ่าน cross-attention โดย Pegasus ใช้ pretraining objective แบบ gap-sentence ซึ่งทำให้เก่งเรื่องการสรุปโดยแทบไม่ต้อง fine-tune เพิ่ม

การประเมินด้วย **ROUGE** (Recall-Oriented Understudy for Gisting Evaluation) ROUGE-1 และ ROUGE-2 วัดการซ้อนทับของ unigram และ bigram ส่วน ROUGE-L วัด longest common subsequence ยิ่งสูงยิ่งดี แต่ ROUGE-L ที่ 40 ถือว่า "ดี" และ 50 ถือว่า "ยอดเยี่ยม" ทุกงานวิจัยรายงานทั้งสามค่า ใช้แพ็กเกจ `rouge-score`

```figure
summarize-collapse
```

## เขียนเอง (Build It)

### ขั้นที่ 1: TextRank (extractive)

```python
import math
import re
from collections import Counter


def sentence_split(text):
    return re.split(r"(?<=[.!?])\s+", text.strip())


def similarity(s1, s2):
    w1 = Counter(s1.lower().split())
    w2 = Counter(s2.lower().split())
    intersection = sum((w1 & w2).values())
    denom = math.log(len(w1) + 1) + math.log(len(w2) + 1)
    if denom == 0:
        return 0.0
    return intersection / denom


def textrank(text, top_k=3, damping=0.85, iterations=50, epsilon=1e-4):
    sentences = sentence_split(text)
    n = len(sentences)
    if n <= top_k:
        return sentences

    sim = [[0.0] * n for _ in range(n)]
    for i in range(n):
        for j in range(n):
            if i != j:
                sim[i][j] = similarity(sentences[i], sentences[j])

    scores = [1.0] * n
    for _ in range(iterations):
        new_scores = [1 - damping] * n
        for i in range(n):
            total_out = sum(sim[i]) or 1e-9
            for j in range(n):
                if sim[i][j] > 0:
                    new_scores[j] += damping * sim[i][j] / total_out * scores[i]
        if max(abs(s - ns) for s, ns in zip(scores, new_scores)) < epsilon:
            scores = new_scores
            break
        scores = new_scores

    ranked = sorted(range(n), key=lambda k: scores[k], reverse=True)[:top_k]
    ranked.sort()
    return [sentences[i] for i in ranked]
```

มีสองเรื่องที่ควรระบุ ฟังก์ชันวัดความคล้ายใช้การซ้อนทับของคำแบบ log-normalized ซึ่งเป็นแบบดั้งเดิมของ TextRank ใช้ cosine ของเวกเตอร์ TF-IDF ก็ได้เช่นกัน ส่วน damping factor 0.85 และจำนวนรอบการวนซ้ำเป็นค่าเริ่มต้นของ PageRank

### ขั้นที่ 2: abstractive ด้วย BART

```python
from transformers import pipeline

summarizer = pipeline("summarization", model="facebook/bart-large-cnn")

article = """(long news article text)"""

summary = summarizer(article, max_length=120, min_length=60, do_sample=False)
print(summary[0]["summary_text"])
```

BART-large-CNN ถูก fine-tune บนคอร์ปัส CNN/DailyMail จึงสร้างบทสรุปสไตล์ข่าวได้ทันทีโดยไม่ต้องปรับแต่ง สำหรับโดเมนอื่น (งานวิทยาศาสตร์ บทสนทนา กฎหมาย) ให้ใช้ checkpoint ของ Pegasus ที่ตรงกัน หรือ fine-tune บนข้อมูลเป้าหมายของคุณ

### ขั้นที่ 3: การประเมินด้วย ROUGE

```python
from rouge_score import rouge_scorer

scorer = rouge_scorer.RougeScorer(["rouge1", "rouge2", "rougeL"], use_stemmer=True)
scores = scorer.score(reference_summary, generated_summary)
print({k: round(v.fmeasure, 3) for k, v in scores.items()})
```

ใช้ stemming เสมอ ถ้าไม่ใช้ "running" กับ "run" จะถูกนับเป็นคนละคำ และ ROUGE จะให้คะแนนต่ำกว่าความจริง

### นอกเหนือจาก ROUGE (การประเมินการสรุปในปี 2026)

ROUGE เป็นเมตริกหลักของงานสรุปข้อความมายี่สิบปี และในปี 2026 เมตริกนี้เพียงอย่างเดียวไม่เพียงพอแล้ว การวิเคราะห์เชิงอภิมาน (meta-analysis) ขนาดใหญ่ของงานวิจัย NLG แสดงให้เห็นว่า:

- **BERTScore** (ความคล้ายของ contextual embedding) ได้รับความนิยมมากขึ้นตลอดถึงปี 2023 และปัจจุบันถูกรายงานคู่กับ ROUGE ในงานวิจัยด้านการสรุปส่วนใหญ่
- **BARTScore** มองการประเมินเป็นการสร้างข้อความ โดยให้คะแนนบทสรุปตามความน่าจะเป็นที่ BART ซึ่งผ่านการเทรนมาก่อนให้กับบทสรุปนั้น เมื่อกำหนดต้นฉบับ
- **MoverScore** (Earth Mover's Distance บน contextual embedding) ขึ้นอันดับหนึ่งใน benchmark การสรุปข้อความปี 2025 เพราะจับการซ้อนทับเชิงความหมายได้ดีกว่า ROUGE
- **FactCC** และ **QA-based faithfulness** เป็นที่นิยมในช่วงปี 2021-2023 และปัจจุบันมักถูกแทนที่ด้วย **G-Eval** (pipeline ของ prompt บน GPT-4 ที่ให้คะแนนความต่อเนื่อง ความสอดคล้อง ความลื่นไหล และความเกี่ยวข้อง โดยใช้การให้เหตุผลแบบ chain-of-thought)
- **G-Eval** และแนวทาง LLM-judge ที่คล้ายกันตรงกับการตัดสินของมนุษย์ประมาณ 80% ของเวลา เมื่อออกแบบเกณฑ์ให้คะแนนมาอย่างดี

คำแนะนำสำหรับ production: รายงาน ROUGE-L เพื่อเปรียบเทียบกับงานเดิม รายงาน BERTScore สำหรับการซ้อนทับเชิงความหมาย และรายงาน G-Eval สำหรับความต่อเนื่องและความถูกต้องตามข้อเท็จจริง แล้วปรับเทียบ (calibrate) กับบทสรุปที่มนุษย์ติดป้ายกำกับไว้ 50-100 ชิ้น

### ขั้นที่ 4: ปัญหาความถูกต้องตามข้อเท็จจริง

บทสรุปแบบ abstractive มีแนวโน้ม hallucinate ส่วนบทสรุปแบบ extractive มีความเสี่ยงต่อการ hallucinate ต่ำกว่ามาก เพราะ output ถูกยกมาจากต้นฉบับโดยตรง แต่ก็ยังอาจทำให้เข้าใจผิดได้หากประโยคต้นฉบับถูกตัดบริบท ล้าสมัย หรือถูกอ้างโดยสลับลำดับ นี่คือเหตุผลเดียวที่ใหญ่ที่สุดที่ระบบ production ยังคงเลือกวิธี extractive สำหรับเนื้อหาที่เกี่ยวข้องกับการปฏิบัติตามกฎระเบียบ

ประเภทของ hallucination ที่ควรรู้จัก:

- **Entity swap** ต้นฉบับบอกว่า "John Smith" บทสรุปบอกว่า "John Brown"
- **Number drift** ต้นฉบับบอกว่า "25,000" บทสรุปบอกว่า "25 million"
- **Polarity flip** ต้นฉบับบอกว่า "ปฏิเสธข้อเสนอ" บทสรุปบอกว่า "ยอมรับข้อเสนอ"
- **Fact invention** ต้นฉบับไม่ได้กล่าวถึง CEO บทสรุปบอกว่า CEO อนุมัติ

แนวทางการประเมินที่ใช้ได้ผล:

- **FactCC** classifier แบบ binary ที่เทรนบน entailment ระหว่างประโยคต้นฉบับกับประโยคในบทสรุป ทำนายว่าถูกต้องตามข้อเท็จจริงหรือไม่
- **QA-based factuality** ถามโมเดล QA ด้วยคำถามที่มีคำตอบอยู่ในต้นฉบับ ถ้าบทสรุปรองรับคำตอบที่ต่างออกไป ให้ติดธงไว้
- **Entity-level F1** เปรียบเทียบ named entity ในต้นฉบับกับในบทสรุป entity ที่ปรากฏเฉพาะในบทสรุปน่าสงสัย

สำหรับงานที่ผู้ใช้เห็นโดยตรงและความถูกต้องตามข้อเท็จจริงสำคัญ (ข่าว การแพทย์ กฎหมาย การเงิน) extractive เป็นค่าเริ่มต้นที่ปลอดภัยกว่า ส่วน abstractive ต้องมีการตรวจสอบความถูกต้องตามข้อเท็จจริงอยู่ในลูป

## ใช้งาน (Use It)

stack ปี 2026:

| กรณีใช้งาน | สิ่งที่แนะนำ |
|---------|-------------|
| ข่าว สรุป 3-5 ประโยค ภาษาอังกฤษ | `facebook/bart-large-cnn` |
| งานวิทยาศาสตร์ | `google/pegasus-pubmed` หรือ T5 ที่ปรับแต่งแล้ว |
| หลายเอกสาร เนื้อหายาว | LLM ใดก็ได้ที่มี context 32k+ โดยใช้ prompt |
| การสรุปบทสนทนา | `philschmid/bart-large-cnn-samsum` |
| Extractive ที่มีความเสี่ยง hallucination ต่ำโดยโครงสร้าง | TextRank หรือ LSA / LexRank ของ `sumy` |

LLM ที่มี context ยาวมักทำได้ดีกว่าโมเดลเฉพาะทางในปี 2026 เมื่อทรัพยากรการคำนวณไม่ใช่ข้อจำกัด สิ่งที่ต้องแลกคือต้นทุนและความสามารถในการทำซ้ำผลลัพธ์ โมเดลเฉพาะทางให้ output ที่สม่ำเสมอกว่า

## นำไปใช้จริง (Ship It)

บันทึกเป็น `outputs/skill-summary-picker.md`:

```markdown
---
name: summary-picker
description: Pick extractive or abstractive, named library, factuality check.
version: 1.0.0
phase: 5
lesson: 12
tags: [nlp, summarization]
---

Given a task (document type, compliance requirement, length, compute budget), output:

1. Approach. Extractive or abstractive. Explain in one sentence why.
2. Starting model / library. Name it. `sumy.TextRankSummarizer`, `facebook/bart-large-cnn`, `google/pegasus-pubmed`, or an LLM prompt.
3. Evaluation plan. ROUGE-1, ROUGE-2, ROUGE-L (use rouge-score with stemming). Plus factuality check if abstractive.
4. One failure mode to probe. Entity swap is the most common in abstractive news summarization; flag samples where source entities do not appear in summary.

Refuse abstractive summarization for medical, legal, financial, or regulated content without a factuality gate. Flag input over the model's context window as needing chunked map-reduce summarization (not just truncation).
```

## แบบฝึกหัด (Exercises)

1. **ง่าย** รัน TextRank บนบทความข่าว 5 ชิ้น เปรียบเทียบ 3 ประโยคอันดับแรกกับบทสรุปอ้างอิง แล้ววัด ROUGE-L คุณควรได้ ROUGE-L ประมาณ 30-45 บนบทความแบบ CNN/DailyMail
2. **ปานกลาง** เขียนการประเมินความถูกต้องตามข้อเท็จจริงในระดับ entity: ดึง named entity จากต้นฉบับและบทสรุป (spaCy) แล้วคำนวณ recall ของ entity ต้นฉบับในบทสรุป และ precision ของ entity ในบทสรุปเทียบกับต้นฉบับ precision สูงและ recall ต่ำหมายถึงปลอดภัยแต่สั้นเกินไป ส่วน precision ต่ำหมายถึงมี entity ที่ถูก hallucinate
3. **ยาก** เปรียบเทียบ BART-large-CNN กับ LLM (Claude หรือ GPT-4) บนบทความ CNN/DailyMail 50 ชิ้น รายงาน ROUGE-L ความถูกต้องตามข้อเท็จจริง (ด้วย entity F1) และต้นทุนต่อบทสรุป บันทึกว่าแต่ละแบบชนะในกรณีใด

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปพูดว่า | ความหมายจริง ๆ |
|------|-----------------|-----------------------|
| Extractive | เลือกประโยค | คืนประโยคจากต้นฉบับแบบคำต่อคำ ไม่ hallucinate เลย |
| Abstractive | เขียนใหม่ | สร้างข้อความใหม่โดยอิงจากต้นฉบับ อาจ hallucinate ได้ |
| ROUGE | เมตริกการสรุป | การซ้อนทับของ n-gram / LCS ระหว่าง output ของระบบกับบทสรุปอ้างอิง |
| TextRank | extractive แบบอิงกราฟ | PageRank บนกราฟความคล้ายของประโยค |
| Factuality | ถูกต้องไหม | บทสรุปที่อ้างถึงสิ่งต่าง ๆ มีต้นฉบับรองรับหรือไม่ |
| Hallucination | เนื้อหาที่แต่งขึ้น | เนื้อหาในบทสรุปที่ต้นฉบับไม่ได้รองรับ |

## อ่านเพิ่มเติม (Further Reading)

- [Mihalcea and Tarau (2004). TextRank: Bringing Order into Texts](https://aclanthology.org/W04-3252/) — งานวิจัยต้นแบบของ extractive
- [Lewis et al. (2019). BART: Denoising Sequence-to-Sequence Pre-training](https://arxiv.org/abs/1910.13461) — งานวิจัยของ BART
- [Zhang et al. (2019). PEGASUS: Pre-training with Extracted Gap-sentences](https://arxiv.org/abs/1912.08777) — Pegasus และ gap-sentence objective
- [Lin (2004). ROUGE: A Package for Automatic Evaluation of Summaries](https://aclanthology.org/W04-1013/) — งานวิจัยของ ROUGE
- [Maynez et al. (2020). On Faithfulness and Factuality in Abstractive Summarization](https://arxiv.org/abs/2005.00661) — งานวิจัยที่ภาพรวมเรื่อง factuality
