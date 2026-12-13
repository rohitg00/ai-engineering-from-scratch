# BERT — การสร้างโมเดลภาษาแบบปิดบังคำ (BERT — Masked Language Modeling)

> GPT ทำนายคำถัดไป BERT ทำนายคำที่หายไป ต่างกันแค่ประโยคเดียว และตามมาด้วยอีกครึ่งทศวรรษของทุกอย่างที่เกี่ยวกับ embedding

**Type:** Build
**Languages:** Python, Rust
**Prerequisites:** Phase 7 · 05 (Full Transformer), Phase 5 · 02 (Text Representation)
**Time:** ~45 minutes

## ปัญหา (The Problem)

ในปี 2018 ทุกงาน NLP ไม่ว่าจะเป็น sentiment, NER, QA หรือ entailment ต่างเทรนโมเดลของตัวเองตั้งแต่ศูนย์บนข้อมูลที่มีป้ายกำกับของตัวเอง ไม่มี checkpoint ที่เทรนไว้ล่วงหน้าแบบ "เข้าใจภาษาอังกฤษ" ให้คุณเอาไป fine-tune ได้ ELMo (2018) แสดงให้เห็นว่าคุณสามารถ pre-train contextual embedding ด้วย bidirectional LSTM ได้ มันช่วยได้บ้าง แต่ไม่ generalize

BERT (Devlin et al. 2018) ตั้งคำถามว่า ถ้าเอา transformer encoder มาเทรนบนทุกประโยคในอินเทอร์เน็ต และบังคับให้มันทำนายคำที่หายไปจากบริบททั้งสองด้านล่ะ จากนั้นคุณค่อย fine-tune head เพียงตัวเดียวสำหรับงาน downstream ของคุณ ประสิทธิภาพด้านพารามิเตอร์นี้น่าทึ่งมาก

ผลลัพธ์คือภายใน 18 เดือน BERT และตัวแปรของมัน (RoBERTa, ALBERT, ELECTRA) ครองทุก leaderboard ของ NLP ที่มีอยู่ ภายในปี 2020 ทุก search engine, content moderation pipeline และ semantic-search system ในโลกมี BERT อยู่ข้างใน

ในปี 2026 encoder-only model ยังเป็นเครื่องมือที่เหมาะสมสำหรับ classification, retrieval และ structured extraction มันทำงานเร็วกว่า decoder 5–10 เท่าต่อ token และ embedding ของมันคือแกนหลักของ retrieval stack สมัยใหม่ทุกตัว ModernBERT (ธ.ค. 2024) ผลักดันสถาปัตยกรรมไปถึง context 8K ด้วย Flash Attention + RoPE + GeGLU

## แนวคิด (The Concept)

![Masked language modeling: pick tokens, mask them, predict originals](../assets/bert-mlm.svg)

### สัญญาณการเทรน

หยิบประโยคหนึ่งมา: `the quick brown fox jumps over the lazy dog`.

ปิดบัง 15% ของ token แบบสุ่ม:

```
input:  the [MASK] brown fox jumps [MASK] the lazy dog
target: the  quick brown fox jumps  over  the lazy dog
```

เทรนโมเดลให้ทำนาย token เดิมที่ตำแหน่งที่ถูกปิดบัง เพราะ encoder เป็น bidirectional การทำนาย `[MASK]` ที่ตำแหน่งที่ 1 จึงใช้ `brown fox jumps` จากตำแหน่งที่ 2 ขึ้นไปได้ นี่คือสิ่งที่ GPT ทำไม่ได้

### กฎการปิดบังของ BERT

จาก 15% ของ token ที่ถูกเลือกไว้สำหรับการทำนาย:

- 80% ถูกแทนที่ด้วย `[MASK]`
- 10% ถูกแทนที่ด้วย token แบบสุ่ม
- 10% ไม่ถูกเปลี่ยนแปลง

ทำไมไม่ใช้ `[MASK]` ทุกครั้ง เพราะ `[MASK]` ไม่เคยปรากฏตอน inference ถ้าเทรนให้โมเดลคาดหวัง `[MASK]` ที่ตำแหน่งที่ถูกปิดบังทั้ง 100% จะเกิด distribution shift ระหว่าง pretraining กับ fine-tuning การสุ่ม 10% และคงไว้ 10% ช่วยให้โมเดลไม่ลำเอียงไปทางรูปแบบเดียว

### Next Sentence Prediction (NSP) — และทำไมถึงถูกตัดออก

BERT ดั้งเดิมยังเทรนด้วย NSP คือเมื่อได้ประโยค A และ B ให้ทำนายว่า B ตามหลัง A หรือไม่ RoBERTa (2019) ทำ ablation และแสดงว่า NSP ทำให้ผลแย่ลง ไม่ได้ช่วย encoder สมัยใหม่จึงข้ามมันไป

### อะไรเปลี่ยนไปในปี 2026: ModernBERT

paper ของ ModernBERT ปี 2024 สร้าง block ขึ้นใหม่ด้วย primitive ของปี 2026

| องค์ประกอบ | BERT ดั้งเดิม (2018) | ModernBERT (2024) |
|-----------|----------------------|-------------------|
| ตำแหน่ง | absolute ที่เรียนรู้ได้ | RoPE |
| Activation | GELU | GeGLU |
| Normalization | LayerNorm | Pre-norm RMSNorm |
| Attention | dense เต็มรูปแบบ | local (128) สลับกับ global |
| ความยาว context | 512 | 8192 |
| Tokenizer | WordPiece | BPE |

และต่างจาก stack ปี 2018 ตรงที่มันออกแบบมาให้ใช้ Flash Attention ตั้งแต่แรก inference เร็วกว่า DeBERTa-v3 2–3 เท่าที่ความยาวลำดับ 8K และได้คะแนน GLUE ที่ดีกว่า

### กรณีการใช้งานที่ยังเลือก encoder ในปี 2026

| งาน | ทำไม encoder ชนะ decoder |
|------|---------------------------|
| Retrieval / semantic search embeddings | บริบทแบบ bidirectional ให้คุณภาพ embedding ต่อ token ที่ดีกว่า |
| Classification (sentiment, intent, toxicity) | forward pass เดียว ไม่มีภาระจากการ generate |
| NER / token labeling | output รายตำแหน่ง และ bidirectional อยู่ในตัวอยู่แล้ว |
| Zero-shot entailment (NLI) | classifier head ที่วางบน encoder |
| Reranker for RAG | cross-encoder scoring เร็วกว่า LLM reranker 10 เท่า |

```figure
transformer-residual
```

## สร้างเอง (Build It)

### ขั้นที่ 1: ตรรกะการปิดบัง

ดู `code/main.py` ฟังก์ชัน `create_mlm_batch` รับ list ของ token ID, vocab size และ mask probability แล้วคืนค่า input IDs (ที่ปิดบังแล้ว) และ labels (มีค่าเฉพาะที่ตำแหน่งที่ถูกปิดบัง ส่วนที่เหลือเป็น -100 ตามธรรมเนียม ignore index ของ PyTorch)

```python
def create_mlm_batch(tokens, vocab_size, mask_prob=0.15, rng=None):
    input_ids = list(tokens)
    labels = [-100] * len(tokens)
    for i, t in enumerate(tokens):
        if rng.random() < mask_prob:
            labels[i] = t
            r = rng.random()
            if r < 0.8:
                input_ids[i] = MASK_ID
            elif r < 0.9:
                input_ids[i] = rng.randrange(vocab_size)
            # else: keep original
    return input_ids, labels
```

### ขั้นที่ 2: รันการทำนาย MLM บน corpus เล็ก ๆ

เทรน encoder 2 ชั้นพร้อม MLM head บน vocabulary 20 คำ จาก 200 ประโยค ไม่ใช้ gradient เราทำแค่การตรวจสอบ forward pass การเทรนเต็มรูปแบบต้องใช้ PyTorch

### ขั้นที่ 3: เปรียบเทียบประเภทการปิดบัง

แสดงให้เห็นว่ากฎสามทางช่วยให้โมเดลใช้งานได้โดยไม่ต้องพึ่ง `[MASK]` ทำนายจากประโยคที่ไม่ถูกปิดบังและจากประโยคที่ถูกปิดบัง ทั้งสองควรให้ distribution ของ token ที่สมเหตุสมผล เพราะโมเดลเห็นทั้งสองรูปแบบระหว่างการเทรน

### ขั้นที่ 4: fine-tune head

แทนที่ MLM head ด้วย classification head บน dataset sentiment ขนาดเล็ก เทรนเฉพาะ head ส่วน encoder ถูก freeze นี่คือรูปแบบที่แอปพลิเคชัน BERT ทุกตัวใช้

## การใช้งาน (Use It)

```python
from transformers import AutoModel, AutoTokenizer

tok = AutoTokenizer.from_pretrained("answerdotai/ModernBERT-base")
model = AutoModel.from_pretrained("answerdotai/ModernBERT-base")

text = "Attention is all you need."
inputs = tok(text, return_tensors="pt")
out = model(**inputs).last_hidden_state   # (1, N, 768)
```

**Embedding model เป็น BERT ที่ fine-tune แล้ว** model อย่าง `sentence-transformers` `all-MiniLM-L6-v2` คือ BERT ที่เทรนด้วย contrastive loss encoder เหมือนเดิม เปลี่ยนแค่ loss

**Cross-encoder reranker ก็เป็น BERT ที่ fine-tune แล้วเช่นกัน** ทำ pair-classification บน `[CLS] query [SEP] doc [SEP]` attention แบบ bidirectional ระหว่าง query กับ doc คือสิ่งที่ทำให้ cross-encoder มีคุณภาพเหนือ biencoder อย่างแท้จริง

**เมื่อไม่ควรเลือก BERT ในปี 2026** งานที่เป็น generative encoder ไม่มีวิธีที่สมเหตุสมผลในการ generate token แบบ autoregressive และสำหรับงานที่มีพารามิเตอร์น้อยกว่า 1B decoder ขนาดเล็กอาจให้คุณภาพเทียบเท่าพร้อมความยืดหยุ่นมากกว่า (Phi-3-Mini, Qwen2-1.5B)

## นำไปใช้จริง (Ship It)

ดู `outputs/skill-bert-finetuner.md` skill นี้กำหนดขอบเขตการ fine-tune BERT (การเลือก backbone, spec ของ head, ข้อมูล, การประเมินผล, การหยุดการเทรน) สำหรับงาน classification หรือ extraction ใหม่

## แบบฝึกหัด (Exercises)

1. **ง่าย.** รัน `code/main.py` และพิมพ์การกระจายของ mask ข้าม 10,000 token ยืนยันว่าประมาณ 15% ถูกเลือก และในจำนวนนั้นประมาณ 80% กลายเป็น `[MASK]`
2. **ปานกลาง.** เขียน whole-word masking: ถ้าคำหนึ่งถูก tokenize เป็น subword ให้ปิดบัง subword ทั้งหมดพร้อมกัน หรือไม่ปิดเลย วัดว่าวิธีนี้ช่วยเพิ่ม MLM accuracy บน corpus 500 ประโยคหรือไม่
3. **ยาก.** เทรน BERT ขนาดเล็ก (2 ชั้น, d=64) บน 10,000 ประโยคจาก dataset สาธารณะ แล้ว fine-tune token `[CLS]` สำหรับ sentiment ของ SST-2 เปรียบเทียบกับ baseline แบบ decoder-only ที่พารามิเตอร์เท่ากัน ฝ่ายไหนชนะ?

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|-----------------------|
| MLM | "Masked language modeling" | การเทรนที่สุ่มแทนที่ 15% ของ token ด้วย `[MASK]` แล้วทำนาย token เดิม |
| Bidirectional | "ดูได้สองทาง" | attention ของ encoder ไม่มี causal mask ทุกตำแหน่งเห็นทุกตำแหน่งอื่น |
| `[CLS]` | "The pooler token" | token พิเศษที่เติมไว้ด้านหน้าทุก sequence โดย embedding สุดท้ายของมันถูกใช้เป็นตัวแทนระดับประโยค |
| `[SEP]` | "Segment separator" | แยก sequence คู่ (เช่น query/doc, ประโยค A/B) |
| NSP | "Next sentence prediction" | งาน pretraining ตัวที่สองของ BERT แสดงให้เห็นว่าไร้ประโยชน์ใน RoBERTa และถูกตัดออกหลังปี 2019 |
| Fine-tuning | "Adapt to a task" | คง encoder ไว้โดยส่วนใหญ่ไม่เปลี่ยน แล้วเทรน head ขนาดเล็กที่วางไว้ด้านบนสำหรับงาน downstream |
| Cross-encoder | "A reranker" | BERT ที่รับทั้ง query และ doc เป็น input แล้ว output คะแนนความเกี่ยวข้อง |
| ModernBERT | "2024 refresh" | encoder ที่สร้างใหม่ด้วย RoPE, RMSNorm, GeGLU, attention แบบ local/global สลับกัน และ context 8K |

## อ่านเพิ่มเติม (Further Reading)

- [Devlin et al. (2018). BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding](https://arxiv.org/abs/1810.04805) — paper ต้นฉบับ
- [Liu et al. (2019). RoBERTa: A Robustly Optimized BERT Pretraining Approach](https://arxiv.org/abs/1907.11692) — วิธีเทรน BERT ให้ถูกต้อง และตัด NSP ทิ้ง
- [Clark et al. (2020). ELECTRA: Pre-training Text Encoders as Discriminators Rather Than Generators](https://arxiv.org/abs/2003.10555) — replaced-token detection ชนะ MLM ที่ compute เท่ากัน
- [Warner et al. (2024). Smarter, Better, Faster, Longer: A Modern Bidirectional Encoder](https://arxiv.org/abs/2412.13663) — paper ของ ModernBERT
- [HuggingFace `modeling_bert.py`](https://github.com/huggingface/transformers/blob/main/src/transformers/models/bert/modeling_bert.py) — เอกสารอ้างอิง encoder มาตรฐาน
