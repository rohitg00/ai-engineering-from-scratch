# T5, BART — โมเดลแบบ Encoder-Decoder (T5, BART — Encoder-Decoder Models)

> Encoder เข้าใจ Decoder สร้างผลลัพธ์ เมื่อนำทั้งสองมารวมกันก็จะได้โมเดลที่ออกแบบมาสำหรับงานแบบ input → output: แปลภาษา สรุปความ เขียนใหม่ ถอดเสียงเป็นข้อความ

**Type:** Learn
**Languages:** Python, Rust
**Prerequisites:** Phase 7 · 05 (Full Transformer), Phase 7 · 06 (BERT), Phase 7 · 07 (GPT)
**Time:** ~45 minutes

## ปัญหา (The Problem)

GPT แบบ decoder-only และ BERT แบบ encoder-only ต่างก็ตัดทอนสถาปัตยกรรมปี 2017 ไปเพื่อเป้าหมายที่ต่างกัน แต่งานจำนวนมากมีลักษณะเป็น input-output โดยธรรมชาติ:

- การแปลภาษา: อังกฤษ → ฝรั่งเศส
- การสรุปความ: บทความ 5,000 token → สรุป 200 token
- การรู้จำเสียงพูด: audio token → text token
- การดึงข้อมูลเชิงโครงสร้าง: ข้อความร้อยแก้ว → JSON

สำหรับงานเหล่านี้ encoder-decoder เหมาะที่สุด Encoder สร้างการแทนค่าที่หนาแน่นของต้นฉบับ ส่วน decoder สร้าง output โดยทำ cross-attention กับการแทนค่านั้นในทุกขั้นตอน การเทรนใช้ shift-by-one ฝั่ง output loss ที่ใช้เหมือน GPT ทุกประการ เพียงแต่ถูกกำหนดเงื่อนไขด้วย output ของ encoder

มีสอง paper ที่กำหนดแนวทางสมัยใหม่:

1. **T5** (Raffel et al. 2019) "Text-to-Text Transfer Transformer" ทุกงาน NLP ถูกปรับกรอบให้เป็น text-in, text-out สถาปัตยกรรมเดียว vocabulary เดียว loss เดียว เทรนแบบ pretrain ด้วย masked span prediction (ทำให้ span ใน input เสียหาย แล้วให้ decoder ถอดรหัสออกมาใน output)
2. **BART** (Lewis et al. 2019) "Bidirectional and Auto-Regressive Transformer" เป็น denoising autoencoder: ทำให้ input เสียหายด้วยหลายวิธี (สลับลำดับ mask ลบ หมุน) แล้วให้ decoder สร้างต้นฉบับกลับมา

ในปี 2026 รูปแบบ encoder-decoder ยังคงใช้อยู่ในงานที่โครงสร้างของ input มีความสำคัญ:

- Whisper (เสียงพูด → ข้อความ)
- ระบบแปลภาษาของ Google
- โมเดล code completion / repair บางตัวที่มีโครงสร้างบริบทและการแก้ไขที่แยกจากกัน
- Flan-T5 และรุ่นต่อยอด สำหรับงาน reasoning เชิงโครงสร้าง

Decoder-only ได้รับความสนใจมากที่สุด แต่ encoder-decoder ไม่เคยหายไปไหน

## แนวคิด (The Concept)

![Encoder-decoder with cross-attention](../assets/encoder-decoder.svg)

### ลูปการทำงานแบบ forward

```
source tokens ─▶ encoder ─▶ (N_src, d_model)  ──┐
                                                 │
target tokens ─▶ decoder block                   │
                 ├─▶ masked self-attention       │
                 ├─▶ cross-attention ◀───────────┘
                 └─▶ FFN
                ↓
              next-token logits
```

สิ่งสำคัญคือ encoder ทำงานเพียงหนึ่งครั้งต่อ input หนึ่งชุด ส่วน decoder ทำงานแบบ autoregressive แต่ทำ cross-attention กับ output ของ encoder *ชุดเดียวกัน* ในทุกขั้นตอน การแคช output ของ encoder จึงเป็นการเร่งความเร็วที่ได้มาฟรี สำหรับ input ที่ยาว

### การ pretrain ของ T5 — span corruption

สุ่มเลือก span ของ input (ความยาวเฉลี่ย 3 token รวมกันประมาณ 15%) แล้วแทนที่แต่ละ span ด้วย sentinel ที่ไม่ซ้ำกัน ได้แก่ `<extra_id_0>`, `<extra_id_1>` เป็นต้น decoder จะ output เฉพาะ span ที่ถูกทำให้เสียหาย พร้อม prefix ของ sentinel:

```
source: The quick <extra_id_0> fox jumps <extra_id_1> dog
target: <extra_id_0> brown <extra_id_1> over the lazy
```

สัญญาณที่ได้ถูกกว่าการทำนายทั้งลำดับ และให้ผลเทียบเคียงได้กับ MLM (BERT) และ prefix-LM (UniLM) ในการทดลอง ablation ของ paper T5

### การ pretrain ของ BART — denoising หลาย noise

BART ทดลองใช้ noising function ห้าแบบ:

1. Token masking
2. Token deletion
3. Text infilling (mask span แล้วให้ decoder เติมให้ได้ความยาวที่ถูกต้อง)
4. Sentence permutation
5. Document rotation

การรวม text infilling กับ sentence permutation ให้ตัวเลขปลายทางที่ดีที่สุด decoder ต้องสร้างต้นฉบับกลับมาเสมอ output ของ BART คือลำดับเต็ม ไม่ใช่เฉพาะ span ที่เสียหาย ดังนั้นการคำนวณตอน pretrain จึงสูงกว่า T5

### Inference

ใช้การสร้างแบบ autoregressive เหมือน GPT ใช้ได้ทั้ง greedy / beam / top-p sampling การใช้ beam search (width 4–5) เป็นมาตรฐานสำหรับการแปลและการสรุปความ เพราะ distribution ของ output แคบกว่าการแชท

### เลือก variant ไหนในปี 2026

| งาน | Encoder-decoder? | เหตุผล |
|------|------------------|-----|
| การแปลภาษา | ใช่ ส่วนใหญ่ | ลำดับต้นทางชัดเจน distribution ของ output คงที่ beam search ใช้ได้ดี |
| Speech-to-text | ใช่ (Whisper) | modality ของ input ต่างจาก output encoder ปรับ feature เสียงให้เหมาะสม |
| แชท / reasoning | ไม่ใช้ decoder-only | ไม่มี "input" ถาวร บทสนทนาคือลำดับทั้งหมด |
| Code completion | ส่วนใหญ่ไม่ใช้ | decoder-only ที่มีบริบทยาวชนะ โมเดลโค้ดอย่าง Qwen 2.5 Coder เป็น decoder-only |
| การสรุปความ | ใช้ได้ทั้งคู่ | BART, PEGASUS เหนือกว่า baseline decoder-only รุ่นก่อน LLM decoder-only สมัยใหม่ก็ทำได้เทียบเท่า |
| การดึงข้อมูลเชิงโครงสร้าง | ได้ทั้งคู่ | T5 เรียบง่ายเพราะ "text → text" รองรับรูปแบบ output ได้ทุกแบบ |

แนวโน้มตั้งแต่ประมาณปี 2022 คือ decoder-only เข้ามาแทนงานที่ encoder-decoder เคยครองอยู่ เพราะ (a) LLM decoder-only ที่ผ่าน instruction tuning สรุปไปใช้กับงานใดก็ได้ผ่าน prompting (b) สถาปัตยกรรมเดียวขยายขนาดได้ง่ายกว่าสองสถาปัตยกรรม (c) RLHF ออกแบบมาสำหรับ decoder encoder-decoder ยังคงอยู่ในงานที่ modality ของ input ต่างกัน (เช่น เสียง ภาพ) หรืองานที่คุณภาพของ beam search สำคัญ

```figure
encoder-decoder
```

## ลงมือสร้าง (Build It)

ดู `code/main.py` เราจะเขียน span corruption แบบ T5 สำหรับคอร์ปัสของเล่น นี่คือชิ้นส่วนที่มีประโยชน์ที่สุดชิ้นเดียวของบทเรียนนี้ เพราะปรากฏอยู่ในสูตร pretrain ของ encoder-decoder ทุกสูตรตั้งแต่นั้นมา

### ขั้นที่ 1: span corruption

```python
def corrupt_spans(tokens, mask_rate=0.15, mean_span=3.0, rng=None):
    """Pick spans summing to ~mask_rate of tokens. Return (corrupted_input, target)."""
    n = len(tokens)
    n_mask = max(1, int(n * mask_rate))
    n_spans = max(1, int(round(n_mask / mean_span)))
    ...
```

รูปแบบเป้าหมายเป็นไปตามธรรมเนียมของ T5: `<sent0> span0 <sent1> span1 ...` input ที่ถูกทำให้เสียหายจะสลับ token ที่ไม่เปลี่ยนแปลงกับ sentinel token ที่ตำแหน่งของ span

### ขั้นที่ 2: ตรวจสอบการย้อนกลับ

จาก input ที่ถูกทำให้เสียหายและเป้าหมาย สร้างประโยคต้นฉบับกลับมา หาก corruption ของคุณย้อนกลับได้ forward pass ก็มีนิยามที่ชัดเจน นี่เป็นการตรวจสอบความถูกต้องเบื้องต้น การเทรนจริงไม่ได้ทำแบบนี้ แต่การทดสอบนี้ทำได้ง่ายและจับ bug แบบ off-by-one ในการคำนวณ span ได้

### ขั้นที่ 3: BART noising

มีห้า function ได้แก่ `token_mask`, `token_delete`, `text_infill`, `sentence_permute`, `document_rotate` นำสองแบบมาประกอบกันแล้วแสดงผลลัพธ์

## ใช้งานจริง (Use It)

อ้างอิง HuggingFace:

```python
from transformers import T5ForConditionalGeneration, T5Tokenizer
tok = T5Tokenizer.from_pretrained("google/flan-t5-base")
model = T5ForConditionalGeneration.from_pretrained("google/flan-t5-base")

inputs = tok("translate English to French: Attention is all you need.", return_tensors="pt")
out = model.generate(**inputs, max_new_tokens=32)
print(tok.decode(out[0], skip_special_tokens=True))
```

เคล็ดลับของ T5: ชื่อ task ถูกใส่ไว้ในข้อความ input โมเดลเดียวจัดการได้หลายสิบงาน เพราะทุกงานเป็น text-in, text-out ในปี 2026 รูปแบบนี้ถูกทำให้เป็นภาพรวมโดยโมเดล decoder-only ที่ผ่าน instruction tuning แต่ T5 เป็นรายแรกที่ทำให้เป็นระบบ

## นำไปใช้งาน (Ship It)

ดู `outputs/skill-seq2seq-picker.md` skill นี้เลือกระหว่าง encoder-decoder กับ decoder-only สำหรับงานใหม่ จากโครงสร้าง input-output, latency และเป้าหมายคุณภาพ

## แบบฝึกหัด (Exercises)

1. **ง่าย** รัน `code/main.py` ใช้ span corruption กับประโยค 30 token ตรวจสอบว่าการนำ source token ที่ไม่ใช่ sentinel มาต่อกับ target span ที่ถอดรหัสแล้ว ได้ประโยคต้นฉบับกลับมา
2. **ปานกลาง** เขียน noise ของ `text_infill` ของ BART: แทนที่ span สุ่มด้วย token `<mask>` เพียงตัวเดียว แล้วให้ decoder ต้องอนุมานความยาว span ที่ถูกต้องพร้อมเนื้อหา แสดงตัวอย่างหนึ่งชุด
3. **ยาก** fine-tune `flan-t5-small` บนคอร์ปัสเล็กๆ จากภาษาอังกฤษ → pig Latin (200 คู่) วัด BLEU บนชุดทดสอบที่แยกไว้ 50 คู่ แล้วเปรียบเทียบกับการ fine-tune `Llama-3.2-1B` บนข้อมูลชุดเดียวกันโดยใช้ compute เท่ากัน

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปพูดว่า | หมายถึงจริงๆ ว่า |
|------|-----------------|-----------------------|
| Encoder-decoder | "Seq2seq transformer" | สอง stack ได้แก่ encoder แบบ bidirectional สำหรับ input และ decoder แบบ causal ที่มี cross-attention สำหรับ output |
| Cross-attention | "จุดที่ต้นทางคุยกับปลายทาง" | Q ของ decoder × K/V ของ encoder เป็นจุดเดียวที่ข้อมูลจาก encoder เข้าสู่ decoder |
| Span corruption | "เทคนิค pretrain ของ T5" | แทนที่ span สุ่มด้วย sentinel token decoder output span เหล่านั้น |
| Denoising objective | "เกมของ BART" | ใส่ noise function ให้ input แล้วเทรน decoder ให้สร้างลำดับที่สะอาดกลับมา |
| Sentinel token | "ตัวยึดตำแหน่ง `<extra_id_N>`" | token พิเศษที่ระบุ span ที่เสียหายใน source และระบุซ้ำใน target |
| Flan | "T5 ที่ผ่าน instruction tuning" | T5 ที่ fine-tune บมากกว่า 1,800 task ทำให้ encoder-decoder แข่งขันได้ในการทำตามคำสั่ง |
| Beam search | "วิธี decoding" | เก็บลำดับบางส่วนที่ดีที่สุด k ลำดับในแต่ละขั้นตอน เป็นมาตรฐานสำหรับการแปลและการสรุปความ |
| Teacher forcing | "input ตอนเทรน" | ระหว่างเทรน ป้อน output token ก่อนหน้าที่ถูกต้องให้ decoder แทนที่จะเป็น token ที่สุ่มได้ |

## อ่านเพิ่มเติม (Further Reading)

- [Raffel et al. (2019). Exploring the Limits of Transfer Learning with a Unified Text-to-Text Transformer](https://arxiv.org/abs/1910.10683) — T5
- [Lewis et al. (2019). BART: Denoising Sequence-to-Sequence Pre-training for Natural Language Generation, Translation, and Comprehension](https://arxiv.org/abs/1910.13461) — BART
- [Chung et al. (2022). Scaling Instruction-Finetuned Language Models](https://arxiv.org/abs/2210.11416) — Flan-T5
- [Radford et al. (2022). Robust Speech Recognition via Large-Scale Weak Supervision](https://arxiv.org/abs/2212.04356) — Whisper โมเดล encoder-decoder มาตรฐานของปี 2026
- [HuggingFace `modeling_t5.py`](https://github.com/huggingface/transformers/blob/main/src/transformers/models/t5/modeling_t5.py) — implementation อ้างอิง
