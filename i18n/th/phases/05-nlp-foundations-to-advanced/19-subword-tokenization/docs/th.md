# Subword Tokenization — BPE, WordPiece, Unigram, SentencePiece

> Word tokenizers จัดการคำที่ไม่เคยเห็นได้ไม่ดี Character tokenizers ทำให้ความยาวของลำดับพุ่งสูงมาก Subword tokenizers เป็นทางกลางระหว่างสองแบบนี้ LLM สมัยใหม่ทุกตัวใช้ตัวใดตัวหนึ่งในนี้

**Type:** Learn
**Languages:** Python
**Prerequisites:** Phase 5 · 01 (Text Processing), Phase 5 · 04 (GloVe / FastText / Subword)
**Time:** ~60 minutes

## ปัญหา (The Problem)

Vocabulary ของคุณมี 50,000 คำ แล้วผู้ใช้พิมพ์ "untokenizable" Tokenizer ของคุณคืนค่า `[UNK]` โมเดลจึงไม่มีสัญญาณใดๆ เกี่ยวกับคำนี้ ที่แย่กว่านั้นคือ เอกสารในระดับ 90th percentile ของคอร์ปัสคุณมีคำหายาก 40 คำ หมายความว่าแต่ละเอกสารสูญเสียข้อมูล 40 บิต

Subword tokenization แก้ปัญหานี้ คำทั่วไปยังคงเป็น token เดียว ส่วนคำหายากถูกแยกออกเป็นชิ้นส่วนที่มีความหมาย: `untokenizable` → `un`, `token`, `izable` ข้อมูลการเทรนจึงครอบคลุมทุกอย่าง เพราะทุกสตริงท้ายที่สุดก็คือลำดับของ bytes

LLM ระดับแนวหน้าทุกตัวในปี 2026 ใช้อัลกอริทึมหนึ่งในสามแบบ (BPE, Unigram, WordPiece) และห่อด้วยไลบรารีหนึ่งในสาม (tiktoken, SentencePiece, HF Tokenizers) คุณไม่สามารถส่งมอบ language model ได้โดยไม่เลือกหนึ่งในนี้

## แนวคิด (The Concept)

![BPE vs Unigram vs WordPiece, character-by-character](../assets/subword-tokenization.svg)

**BPE (Byte-Pair Encoding).** เริ่มจาก vocabulary ระดับตัวอักษร นับทุกคู่ที่อยู่ติดกัน รวมคู่ที่พบบ่อยที่สุดเป็น token ใหม่ ทำซ้ำจนได้ขนาด vocabulary ที่ต้องการ อัลกอริทึมที่ครองตลาดคือ GPT-2/3/4, Llama, Gemma, Qwen2, Mistral

**Byte-level BPE.** อัลกอริทึมเดียวกัน แต่ทำงานบน bytes ดิบ (256 base tokens) แทนที่จะเป็นตัวอักษร Unicode จึงรับประกันว่าไม่มี `[UNK]` tokens ไบต์ลำดับใดก็ตามสามารถเข้ารหัสได้ GPT-2 ใช้ 50,257 tokens (256 bytes + 50,000 merges + 1 special)

**Unigram.** เริ่มจาก vocabulary ขนาดใหญ่มาก กำหนดความน่าจะเป็นแบบ unigram ให้แต่ละ token แล้วตัด token ที่การลบออกทำให้ log-likelihood ของคอร์ปัสลดลงน้อยที่สุดออกทีละรอบ ตอน inference เป็นแบบความน่าจะเป็น สามารถสุ่มการ tokenize ได้ (มีประโยชน์สำหรับ data augmentation ผ่าน subword regularization) ใช้โดย T5, mBART, ALBERT, XLNet, Gemma

**WordPiece.** รวมคู่ที่ทำให้ความน่าจะเป็นของคอร์ปัสการเทรนสูงสุด แทนที่จะดูแค่ความถี่ดิบ ใช้โดย BERT, DistilBERT, ELECTRA

**SentencePiece กับ tiktoken.** SentencePiece คือไลบรารีที่ *เทรน* vocabulary (BPE หรือ Unigram) จากข้อความ Unicode ดิบโดยตรง และเข้ารหัส whitespace เป็น `▁` tiktoken เป็น *encoder* ที่รวดเร็วของ OpenAI สำหรับ vocabulary ที่สร้างไว้แล้ว มันไม่ได้เทรน

กฎคร่าวๆ:

- **เทรน vocabulary ใหม่:** SentencePiece (หลายภาษา, ไม่ต้อง pre-tokenization) หรือ HF Tokenizers
- **Inference แบบเร็วกับ GPT vocab:** tiktoken (cl100k_base, o200k_base)
- **ทั้งสองอย่าง:** HF Tokenizers — ไลบรารีเดียวสำหรับทั้งการเทรนและการให้บริการ

```figure
bpe-merge
```

## เขียนเอง (Build It)

### ขั้นที่ 1: BPE ตั้งแต่ศูนย์

ดู `code/main.py` ลูปหลักคือ:

```python
def train_bpe(corpus, num_merges):
    vocab = {tuple(word) + ("</w>",): count for word, count in corpus.items()}
    merges = []
    for _ in range(num_merges):
        pairs = Counter()
        for symbols, freq in vocab.items():
            for a, b in zip(symbols, symbols[1:]):
                pairs[(a, b)] += freq
        if not pairs:
            break
        best = pairs.most_common(1)[0][0]
        merges.append(best)
        vocab = apply_merge(vocab, best)
    return merges
```

มีสามข้อเท็จจริงที่อัลกอริทึมนี้เข้ารหัสไว้ `</w>` ทำเครื่องหมายจุดจบของคำ เพื่อให้ "low" (ส่วนท้ายของคำ) และ "lower" (ส่วนต้นของคำ) ยังแยกจากกัน การถ่วงน้ำหนักตามความถี่ทำให้คู่ที่ความถี่สูงชนะตั้งแต่ต้น ลิสต์ของ merges มีลำดับ ตอน inference จะใช้ merges ตามลำดับที่เทรนมา

### ขั้นที่ 2: เข้ารหัสด้วย merges ที่เรียนรู้มา

```python
def encode_bpe(word, merges):
    symbols = list(word) + ["</w>"]
    for a, b in merges:
        i = 0
        while i < len(symbols) - 1:
            if symbols[i] == a and symbols[i + 1] == b:
                symbols = symbols[:i] + [a + b] + symbols[i + 2:]
            else:
                i += 1
    return symbols
```

การทำแบบตรงไปตรงมาคือ $O(n \cdot \lvert \text{merges} \rvert)$ การ implement ระดับ production (tiktoken, HF Tokenizers) ใช้การค้นหาตาม merge-rank ด้วย priority queue และทำงานในเวลาที่เกือบเป็นเชิงเส้น

### ขั้นที่ 3: SentencePiece ในทางปฏิบัติ

```python
import sentencepiece as spm

spm.SentencePieceTrainer.train(
    input="corpus.txt",
    model_prefix="my_tokenizer",
    vocab_size=8000,
    model_type="bpe",          # or "unigram"
    character_coverage=0.9995, # lower for CJK (e.g. 0.9995 for English, 0.995 for Japanese)
    normalization_rule_name="nmt_nfkc",
)

sp = spm.SentencePieceProcessor(model_file="my_tokenizer.model")
print(sp.encode("untokenizable", out_type=str))
# ['▁un', 'token', 'izable']
```

สังเกตว่า: ไม่ต้องทำ pre-tokenization เลย whitespace ถูกเข้ารหัสเป็น `▁` ส่วน `character_coverage` ควบคุมว่าตัวอักษรหายากจะถูกเก็บไว้มากน้อยแค่ไหน หรือจะถูกแมปไปเป็น `<unk>`

### ขั้นที่ 4: tiktoken สำหรับ vocab ที่เข้ากันได้กับ OpenAI

```python
import tiktoken
enc = tiktoken.get_encoding("o200k_base")
print(enc.encode("untokenizable"))        # [127340, 101028]
print(len(enc.encode("Hello, world!")))   # 4
```

ทำหน้าที่เข้ารหัสอย่างเดียว เร็ว (backend เป็น Rust) ให้ผลตรงกับการ tokenize ของ GPT-4/5 สำหรับการนับ bytes, การประมาณค่าใช้จ่าย และการจัดงบ context-window

## กับดักที่ยังหลุดไปถึง production ในปี 2026 (Pitfalls that still ship in 2026)

- **Tokenizer drift.** เทรนด้วย vocab A แต่ deploy กับ vocab B Token IDs ไม่ตรงกัน และโมเดลให้ output ที่ใช้ไม่ได้ ตรวจ hash ของ `tokenizer.json` ใน CI
- **ความกำกวมของ whitespace.** BPE "hello" กับ " hello" ให้ tokens ต่างกัน ให้ระบุ `add_special_tokens` และ `add_prefix_space` อย่างชัดเจนเสมอ
- **การเทรนหลายภาษาไม่เพียงพอ.** คอร์ปัสที่เน้นภาษาอังกฤษทำให้ vocabulary แยกอักษรที่ไม่ใช่ละตินออกเป็น tokens มากขึ้น 5-10 เท่า prompt เดียวกันจึงมีค่าใช้จ่ายมากขึ้น 5-10 เท่าในภาษาญี่ปุ่นหรืออาหรับบน GPT-3.5 o200k_base แก้ปัญหานี้ได้บางส่วน
- **Emoji ถูกแยก.** emoji ตัวเดียวอาจกินเป็น 5 tokens ตรวจสอบการจัดการ emoji ก่อนจัดงบ context

## วิธีใช้ (Use It)

สแตคปี 2026:

| สถานการณ์ | เลือก |
|-----------|------|
| เทรนโมเดลภาษาเดียวตั้งแต่ศูนย์ | HF Tokenizers (BPE) |
| เทรนโมเดลหลายภาษา | SentencePiece (Unigram, `character_coverage=0.9995`) |
| ให้บริการ API ที่เข้ากันได้กับ OpenAI | tiktoken (`o200k_base` สำหรับ GPT-4+) |
| vocab เฉพาะโดเมน (code, math, protein) | เทรน BPE แบบกำหนดเองบนคอร์ปัสของโดเมน แล้ว merge กับ vocab พื้นฐาน |
| Edge inference, โมเดลขนาดเล็ก | Unigram (vocabulary ขนาดเล็กทำงานได้ดีกว่า) |

ขนาด vocabulary เป็นการตัดสินใจเรื่องการ scale ไม่ใช่ค่าคงที่ heuristic คร่าวๆ: 32k สำหรับโมเดลน้อยกว่า 1B params, 50-100k สำหรับ 1-10B, 200k+ สำหรับหลายภาษา/ระดับแนวหน้า

## ส่งมอบ (Ship It)

บันทึกเป็น `outputs/skill-bpe-vs-wordpiece.md`:

```markdown
---
name: tokenizer-picker
description: Pick tokenizer algorithm, vocab size, library for a given corpus and deployment target.
version: 1.0.0
phase: 5
lesson: 19
tags: [nlp, tokenization]
---

Given a corpus (size, languages, domain) and deployment target (training from scratch / fine-tuning / API-compatible inference), output:

1. Algorithm. BPE, Unigram, or WordPiece. One-sentence reason.
2. Library. SentencePiece, HF Tokenizers, or tiktoken. Reason.
3. Vocab size. Rounded to nearest 1k. Reason tied to model size and language coverage.
4. Coverage settings. `character_coverage`, `byte_fallback`, special-token list.
5. Validation plan. Average tokens-per-word on held-out set, OOV rate, compression ratio, round-trip decode equality.

Refuse to train a character-coverage <0.995 tokenizer on corpora with rare-script content. Refuse to ship a vocab without a frozen `tokenizer.json` hash check in CI. Flag any monolingual tokenizer under 16k vocab as likely under-spec.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย.** เทรน BPE 500 merges บนคอร์ปัสขนาดเล็กของ `code/main.py` เข้ารหัสคำที่ไม่เคยใช้เทรน 3 คำ มีกี่คำที่ได้ token เดียวพอดี และกี่คำที่ได้มากกว่า 1 token
2. **ปานกลาง.** เปรียบเทียบจำนวน tokens บนประโยคภาษาอังกฤษจาก Wikipedia 100 ประโยคระหว่าง `cl100k_base`, `o200k_base` และ SentencePiece BPE ที่คุณเทรนเองด้วย vocab=32k รายงานอัตราการบีบอัดของแต่ละตัว
3. **ยาก.** เทรนคอร์ปัสเดียวกันด้วย BPE, Unigram และ WordPiece วัดความแม่นยำของ downstream task เมื่อใช้แต่ละตัวกับ sentiment classifier ขนาดเล็ก การเลือกแบบนี้เปลี่ยนผลลัพธ์มากกว่า 1 จุด F1 หรือไม่

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริงคือ |
|------|-----------------|-----------------------|
| BPE | Byte-Pair Encoding | การ merge แบบ greedy ของคู่ตัวอักษรที่พบบ่อยที่สุด จนได้ขนาด vocabulary ที่ต้องการ |
| Byte-level BPE | ไม่มี unknown tokens เลย | BPE บน bytes ดิบ 256 ตัว; GPT-2 / Llama ใช้วิธีนี้ |
| Unigram | Tokenizer แบบความน่าจะเป็น | ตัดทอนจากชุดตัวเลือกขนาดใหญ่โดยใช้ log-likelihood; ใช้โดย T5, Gemma |
| SentencePiece | ตัวที่จัดการ whitespace | ไลบรารีที่เทรน BPE/Unigram จากข้อความดิบ; space ถูกเข้ารหัสเป็น `▁` |
| tiktoken | ตัวที่เร็ว | ตัวเข้ารหัส BPE ของ OpenAI ที่เขียนด้วย Rust สำหรับ vocab ที่สร้างไว้แล้ว ไม่มีการเทรน |
| Merge list | ตัวเลขวิเศษ | ลิสต์เรียงลำดับของการ merge `(a, b) → ab` รายการ; inference ใช้ตามลำดับ |
| Character coverage | หายากแค่ไหนถึงจะเรียกว่าหายากเกินไป? | สัดส่วนของตัวอักษรในคอร์ปัสการเทรนที่ tokenizer ต้องครอบคลุม; โดยทั่วไปประมาณ ~0.9995 |

## อ่านเพิ่มเติม (Further Reading)

- [Sennrich, Haddow, Birch (2015). Neural Machine Translation of Rare Words with Subword Units](https://arxiv.org/abs/1508.07909) — เปเปอร์ BPE
- [Kudo (2018). Subword Regularization with Unigram Language Model](https://arxiv.org/abs/1804.10959) — เปเปอร์ Unigram
- [Kudo, Richardson (2018). SentencePiece: A simple and language independent subword tokenizer](https://arxiv.org/abs/1808.06226) — ไลบรารี
- [Hugging Face — Summary of the tokenizers](https://huggingface.co/docs/transformers/tokenizer_summary) — เอกสารอ้างอิงแบบกระชับ
- [OpenAI tiktoken repo](https://github.com/openai/tiktoken) — cookbook และรายการ encoding
