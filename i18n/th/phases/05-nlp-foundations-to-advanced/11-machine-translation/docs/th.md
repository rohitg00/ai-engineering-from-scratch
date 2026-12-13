# การแปลด้วยเครื่อง (Machine Translation)

> การแปลคืองานที่จ่ายเงินให้งานวิจัย NLP มาตลอดสามสิบปี และยังคงจ่ายอยู่จนถึงทุกวันนี้

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 5 · 10 (Attention Mechanism), Phase 5 · 04 (GloVe, FastText, Subword)
**Time:** ~75 minutes

## ปัญหา (The Problem)

โมเดลอ่านประโยคในภาษาหนึ่งแล้วสร้างประโยคออกมาในอีกภาษาหนึ่ง ความยาวไม่เท่ากัน ลำดับคำก็ไม่เหมือนกัน คำต้นทางบางคำแปลเป็นหลายคำในภาษาปลายทาง และในทางกลับกันก็เป็นเช่นนั้น สำนวนก็ไม่ยอมจับคู่แบบหนึ่งต่อหนึ่ง เช่น "I miss you" ในภาษาฝรั่งเศสคือ "tu me manques" ซึ่งแปลตรงตัวว่า "you are lacking to me" การจับคู่ระดับคำใดๆ ก็ไม่รอดจากตรงนี้

การแปลด้วยเครื่องคืองานที่บังคับให้ NLP ต้องคิดค้น encoder-decoder, attention, transformer และในที่สุดก็คือทั้งกระบวนทัศน์ LLM ทุกก้าวที่ก้าวหน้าไปข้างหน้าเกิดขึ้นเพราะคุณภาพของการแปลวัดได้ และช่องว่างระหว่างมนุษย์กับเครื่องก็ยังดื้อรั้นอยู่

บทเรียนนี้ข้ามประวัติศาสตร์ไป และสอนไปป์ไลน์การทำงานของปี 2026: pretrained multilingual encoder-decoder (NLLB-200 หรือ mBART), subword tokenization, beam search, การประเมินด้วย BLEU และ chrF และข้อผิดพลาดหลักๆ ไม่กี่แบบที่ยังหลุดไปถึง production โดยไม่ถูกจับได้

## แนวคิด (The Concept)

![MT pipeline: tokenize → encode → decode with attention → detokenize](../assets/mt-pipeline.svg)

MT สมัยใหม่คือ transformer encoder-decoder ที่เทรนบน parallel text encoder อ่านต้นทางตาม tokenization ของภาษานั้น ส่วน decoder สร้างปลายทางทีละ subword โดยใช้ output ของ encoder ผ่าน cross-attention (บทเรียนที่ 10) การ decode ใช้ beam search เพื่อหลีกเลี่ยงกับดักของ greedy decoding จากนั้น output จะถูก detokenize, detruecase และให้คะแนนเทียบกับ reference

มีทางเลือกเชิงปฏิบัติสามอย่างที่กำหนดคุณภาพของ MT ในโลกจริง

- **Tokenizer.** SentencePiece BPE ที่เทรนบนคลังข้อความหลายภาษา การใช้ vocabulary ร่วมข้ามภาษาคือสิ่งที่ทำให้เกิดคู่ภาษาแบบ zero-shot ใน NLLB
- **Model size.** NLLB-200 distilled 600M รันบนแล็ปท็อปได้ NLLB-200 3.3B คือค่าเริ่มต้นสำหรับ production ที่ประกาศไว้ ส่วน 54.5B คือเพดานของงานวิจัย
- **Decoding.** Beam width 4-5 สำหรับเนื้อหาทั่วไป ใช้ length penalty เพื่อกันไม่ให้ output สั้นเกินไป และใช้ constrained decoding เมื่อต้องการความสอดคล้องของคำศัพท์

```figure
seq2seq-alignment
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: การเรียก MT ที่ pretrained แล้ว

```python
from transformers import AutoTokenizer, AutoModelForSeq2SeqLM

model_id = "facebook/nllb-200-distilled-600M"
tok = AutoTokenizer.from_pretrained(model_id, src_lang="eng_Latn")
model = AutoModelForSeq2SeqLM.from_pretrained(model_id)

src = "The cats are running."
inputs = tok(src, return_tensors="pt")

out = model.generate(
    **inputs,
    forced_bos_token_id=tok.convert_tokens_to_ids("fra_Latn"),
    num_beams=5,
    length_penalty=1.0,
    max_new_tokens=64,
)
print(tok.batch_decode(out, skip_special_tokens=True)[0])
```

```text
Les chats courent.
```

มีสามสิ่งที่สำคัญตรงนี้ `src_lang` บอก tokenizer ว่าจะใช้ script และการแบ่งส่วนแบบไหน `forced_bos_token_id` บอก decoder ว่าจะสร้างภาษาไหน ทั้งสองอย่างเป็นเทคนิคเฉพาะของ NLLB mBART และ M2M-100 ใช้ convention ของตัวเอง และไม่สามารถใช้แทนกันได้

### ขั้นที่ 2: BLEU และ chrF

BLEU วัดการทับซ้อนของ n-gram ระหว่าง output กับ reference ใช้ขนาด n-gram ของ reference 4 ขนาด (1-4) ค่าเฉลี่ยเชิงเรขาคณิตของ precision และ brevity penalty สำหรับ output ที่สั้นเกินไป คะแนนอยู่ในช่วง [0, 100] ใช้กันอย่างแพร่หลาย แต่ตีความยาก: 30 BLEU คือ "ใช้ได้" 40 คือ "ดี" 50 คือ "ยอดเยี่ยม" และความต่างต่ำกว่า 1 BLEU ถือเป็นสัญญาณรบกวน

chrF วัด character-level F-score ไวต่อภาษาที่มีการผันรูปคำมาก ซึ่ง BLEU มักนับการจับคู่ได้น้อยเกินไป มักถูกรายงานควบคู่กับ BLEU

```python
import sacrebleu

hypotheses = ["Les chats courent."]
references = [["Les chats courent."]]

bleu = sacrebleu.corpus_bleu(hypotheses, references)
chrf = sacrebleu.corpus_chrf(hypotheses, references)
print(f"BLEU: {bleu.score:.1f}  chrF: {chrf.score:.1f}")
```

ให้ใช้ `sacrebleu` เสมอ มันทำ normalize การ tokenize ทำให้คะแนนเทียบกันข้ามงานวิจัยได้ การเขียนการคำนวณ BLEU ขึ้นมาเองคือวิธีที่ทำให้ benchmark ผิดพลาดเกิดขึ้น

### ลำดับชั้นการประเมินสามระดับ (2026)

การประเมิน MT สมัยใหม่ใช้ metric สามกลุ่มที่เสริมกัน ควรใช้อย่างน้อยสองกลุ่มเมื่อส่งงานขึ้น production

- **Heuristic** (BLEU, chrF). เร็ว อ้างอิง reference ตีความได้ และไม่ไวต่อการเรียบเรียงใหม่ ใช้สำหรับเทียบกับระบบเดิมและตรวจ regression
- **Learned** (COMET, BLEURT, BERTScore). neural model ที่เทรนจากการตัดสินของมนุษย์ เปรียบเทียบความคล้ายเชิงความหมายของการแปลกับต้นทางและ reference COMET มีความสัมพันธ์กับงานวิจัย MT สูงที่สุดตั้งแต่ปี 2023 และเป็นค่าเริ่มต้นของ production ในปี 2026 เมื่อคุณภาพสำคัญ
- **LLM-as-judge** (reference-free). ให้โมเดลขนาดใหญ่ประเมินการแปลด้วย prompt ในด้าน fluency, adequacy, tone และความเหมาะสมทางวัฒนธรรม GPT-4-as-judge ให้ผลตรงกับมนุษย์ประมาณ 80% ของเวลา เมื่อ rubric ถูกออกแบบมาดี ใช้กับเนื้อหาปลายเปิดที่ไม่มี reference

stack ที่ใช้ได้จริงในปี 2026 คือ `sacrebleu` สำหรับ BLEU และ chrF, `unbabel-comet` สำหรับ COMET และ LLM ที่ใช้ prompt สำหรับสัญญาณสุดท้ายที่มนุษย์เห็น ก่อนจะเชื่อ metric ใดกับข้อมูล production ให้ calibrate ด้วยตัวอย่างที่มนุษย์ติด label 50-100 ตัวอย่างก่อน

metric แบบไม่ใช้ reference (COMET-QE, BLEURT-QE, LLM-as-judge) ช่วยให้คุณประเมินการแปลได้โดยไม่ต้องมี reference ซึ่งสำคัญกับคู่ภาษาที่ไม่ค่อยมีคนใช้ ที่ไม่มีคู่แปลอ้างอิงอยู่

### ขั้นที่ 3: อะไรพังใน production

ไปป์ไลน์ที่ทำงานได้ข้างต้นจะแปลได้ลื่นไหลประมาณ 80% ของเวลา และจะล้มเหลวอย่างเงียบๆ ในอีก 20% ที่เหลือ โหมดความล้มเหลวที่มีชื่อเรียกได้แก่:

- **Hallucination.** โมเดลสร้างเนื้อหาที่ไม่มีในต้นทางขึ้นมาเอง มักเกิดกับคำศัพท์เฉพาะโดเมนที่ไม่คุ้น สัญญาณคือ output อ่านลื่นแต่อ้างข้อเท็จจริงที่ต้นทางไม่ได้ระบุ วิธีรับมือคือ constrained decoding กับคำศัพท์เฉพาะโดเมน ให้มนุษย์ตรวจเนื้อหาที่อยู่ภายใต้กฎระเบียบ และมอนิเตอร์ output ที่ยาวกว่า input มาก
- **Off-target generation.** โมเดลแปลออกเป็นภาษาที่ผิด NLLB มีแนวโน้มเกิดอาการนี้บ่อยกว่าที่คิดในคู่ภาษาที่หายาก วิธีรับมือคือตรวจ `forced_bos_token_id` และตรวจ output ด้วยโมเดล language-ID ทุกครั้งหลัง decode
- **Terminology drift.** "Sign up" กลายเป็น "s'inscrire" ในเอกสาร 1 และ "créer un compte" ในเอกสาร 2 สำหรับข้อความ UI และสตริงที่ผู้ใช้เห็น ความสม่ำเสมอสำคัญกว่าคุณภาพดิบ วิธีรับมือคือ glossary-constrained decoding หรือพจนานุกรมสำหรับแก้หลังการแปล
- **Formality mismatch.** ความไม่ตรงระดับความเป็นทางการ เช่น "tu" กับ "vous" ในภาษาฝรั่งเศส หรือระดับความสุภาพในภาษาญี่ปุ่น โมเดลจะเลือกรูปแบบที่พบบ่อยกว่าในการเทรน สำหรับเนื้อหาที่ลูกค้าเห็นมักผิดเสมอ วิธีรับมือคือใส่ formality token ไว้หน้า prompt หากโมเดลรองรับ หรือ fine-tune โมเดลขนาดเล็กด้วยคลังข้อความที่เป็นทางการล้วน
- **Length explosion on short input.** ประโยคต้นทางที่สั้นมากมักได้การแปลที่ยาวเกินไป เพราะ length penalty ลดลงอย่างรวดเร็วเมื่อต่ำกว่าราว 5 source token วิธีรับมือคือกำหนดเพดานความยาวสูงสุดที่แน่นอนตามสัดส่วนของความยาวต้นทาง

### ขั้นที่ 4: fine-tuning สำหรับโดเมน

โมเดลที่ pretrained แล้วเป็นโมเดลอเนกประสงค์ การแปลด้านกฎหมาย การแพทย์ หรือบทสนทนาในเกม ได้ประโยชน์อย่างวัดได้จาก fine-tuning ด้วย parallel data ของโดเมนนั้น ขั้นตอนไม่ได้ซับซ้อนอะไร:

```python
from transformers import Trainer, TrainingArguments
from datasets import Dataset

pairs = [
    {"src": "The defendant pleaded guilty.", "tgt": "L'accusé a plaidé coupable."},
]

ds = Dataset.from_list(pairs)


def preprocess(ex):
    return tok(
        ex["src"],
        text_target=ex["tgt"],
        truncation=True,
        max_length=128,
        padding="max_length",
    )


ds = ds.map(preprocess, remove_columns=["src", "tgt"])

args = TrainingArguments(output_dir="out", per_device_train_batch_size=4, num_train_epochs=3, learning_rate=3e-5)
Trainer(model=model, args=args, train_dataset=ds).train()
```

ตัวอย่างคู่ขนานคุณภาพสูงไม่กี่พันตัวชนะตัวอย่างหลายแสนตัวที่ดึงจากเว็บแบบมีสัญญาณรบกวน คุณภาพของข้อมูลเทรนคือปัจจัยเดียวที่ส่งผลต่อ production มากที่สุด

## การนำไปใช้ (Use It)

stack สำหรับ production ของ MT ในปี 2026:

| กรณีการใช้งาน | จุดเริ่มต้นที่แนะนำ |
|---------|---------------------------|
| แปลได้ทุกคู่ 200 ภาษา | `facebook/nllb-200-distilled-600M` (แล็ปท็อป) หรือ `nllb-200-3.3B` (production) |
| เน้นภาษาอังกฤษเป็นหลัก คุณภาพสูง 50 ภาษา | `facebook/mbart-large-50-many-to-many-mmt` |
| รันสั้นๆ inference ราคาถูก อังกฤษ-ฝรั่งเศส/เยอรมัน/สเปน | Helsinki-NLP / Marian models |
| ต้องการความหน่วงต่ำฝั่งเบราว์เซอร์ | ONNX-quantized Marian (~50 MB) |
| ต้องการคุณภาพสูงสุด ยอมจ่ายได้ | GPT-4 / Claude / Gemini พร้อม translation prompts |

ปัจจุบัน LLM ทำได้ดีกว่าโมเดล MT เฉพาะทางในหลายคู่ภาษาในปี 2026 โดยเฉพาะกับเนื้อหาที่มีสำนวนและบริบทยาว การแลกมาคือต้นทุนต่อ token และความหน่วง เลือก LLM เมื่อความยาวของบริบท ความสม่ำเสมอของสไตล์ หรือการปรับโดเมนด้วย prompting สำคัญกว่าปริมาณงาน

## การส่งมอบ (Ship It)

บันทึกเป็น `outputs/skill-mt-evaluator.md`:

```markdown
---
name: mt-evaluator
description: Evaluate a machine translation output for shipping.
version: 1.0.0
phase: 5
lesson: 11
tags: [nlp, translation, evaluation]
---

Given a source text and a candidate translation, output:

1. Automatic score estimate. BLEU and chrF ranges you would expect. State whether a reference is available.
2. Five-point human-verifiable check list: (a) content preservation (no hallucinations), (b) correct language, (c) register / formality match, (d) terminology consistency with glossary if provided, (e) no truncation or length explosion.
3. One domain-specific issue to probe. E.g., for legal: named entities and statute citations. For medical: drug names and dosages. For UI: placeholder variables `{name}`.
4. Confidence flag. "Ship" / "Ship with review" / "Do not ship". Tie to the severity of issues found in step 2.

Refuse to ship a translation without a language-ID check on output. Refuse to evaluate without a reference unless the user explicitly opts in to reference-free scoring (COMET-QE, BLEURT-QE). Flag any content over 1000 tokens as likely needing chunked translation.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย.** แปลย่อหน้าภาษาอังกฤษ 5 ประโยคเป็นภาษาฝรั่งเศส แล้วแปลกลับเป็นภาษาอังกฤษด้วย `nllb-200-distilled-600M` วัดว่าผลการแปลไปกลับใกล้เคียงกับต้นฉบับแค่ไหน คุณควรเห็นความหมายที่ยังคงอยู่ แต่การเลือกคำเปลี่ยนไป
2. **ปานกลาง.** เขียนการตรวจ language-ID กับ output ของการแปลด้วย `fasttext lid.176` หรือ `langdetect` แล้วรวมเข้ากับการเรียก MT เพื่อให้จับ off-target generation ได้ก่อนส่งผลลัพธ์กลับ
3. **ยาก.** fine-tune `nllb-200-distilled-600M` ด้วยคลังข้อมูลคู่ขนานของโดเมนที่คุณเลือก 5,000 คู่ วัด BLEU บนชุด held-out ก่อนและหลัง fine-tuning รายงานว่าประโยคประเภทไหนดีขึ้นและประเภทไหนแย่ลง

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักเรียก | ความหมายจริง |
|------|-----------------|-----------------------|
| BLEU | คะแนนการแปล | N-gram precision พร้อม brevity penalty ช่วง [0, 100] |
| chrF | Character F-score | F-score ระดับตัวอักษร ไวต่อภาษาที่มีการผันรูปคำมาก |
| NMT | Neural MT | transformer encoder-decoder ที่เทรนบน parallel text เป็นค่าเริ่มต้นตั้งแต่ปี 2017 เป็นต้นมา |
| NLLB | No Language Left Behind | ตระกูลโมเดล MT 200 ภาษาของ Meta |
| Constrained decoding | output ที่ควบคุมได้ | บังคับให้ token หรือ n-gram เฉพาะปรากฏ หรือไม่ปรากฏใน output |
| Hallucination | เนื้อหาที่สร้างขึ้นเอง | output ของโมเดลที่ไม่มีหลักฐานรองรับจากต้นทาง |

## การอ่านเพิ่มเติม (Further Reading)

- [Costa-jussà et al. (2022). No Language Left Behind: Scaling Human-Centered Machine Translation](https://arxiv.org/abs/2207.04672) — เปเปอร์ของ NLLB
- [Post (2018). A Call for Clarity in Reporting BLEU Scores](https://aclanthology.org/W18-6319/) — เหตุใด `sacrebleu` จึงเป็นวิธีเดียวที่ถูกต้องในการรายงาน BLEU
- [Popović (2015). chrF: character n-gram F-score for automatic MT evaluation](https://aclanthology.org/W15-3049/) — เปเปอร์ของ chrF
- [Hugging Face MT guide](https://huggingface.co/docs/transformers/tasks/translation) — คู่มือ MT ของ Hugging Face ที่อธิบาย fine-tuning แบบลงมือทำ
