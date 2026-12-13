# โมเดล Sequence-to-Sequence (Sequence-to-Sequence Models)

> RNN สองตัวที่ทำหน้าที่เป็นนักแปล คอขวดที่พวกมันเจอคือเหตุผลที่ทำให้เกิด attention

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 5 · 08 (CNNs + RNNs for Text), Phase 3 · 11 (PyTorch Intro)
**Time:** ~75 minutes

## ปัญหา (The Problem)

งาน classification แปลง sequence ที่มีความยาวไม่แน่นอนให้เป็น label เดียว ส่วนงานแปลภาษาแปลง sequence ที่มีความยาวไม่แน่นอนให้เป็นอีก sequence หนึ่งที่ความยาวก็ไม่แน่นอนเช่นกัน input กับ output ใช้คลังคำศัพท์คนละชุด อาจเป็นคนละภาษา และไม่มีอะไรรับประกันว่าความยาวจะเท่ากัน

สถาปัตยกรรม seq2seq (Sutskever, Vinyals, Le, 2014) แก้ปัญหานี้ด้วยแนวทางที่ตั้งใจให้เรียบง่าย คือใช้ RNN สองตัว ตัวหนึ่งอ่านประโยคต้นทางแล้วสร้าง context vector ขนาดคงที่ อีกตัวอ่าน vector นั้นแล้วสร้างประโยคปลายทางทีละ token โค้ดเป็นชุดเดียวกับที่คุณเขียนในบทเรียนที่ 08 เพียงแต่นำมาต่อกันคนละแบบ

หัวข้อนี้น่าศึกษาด้วยเหตุผลสองข้อ ข้อแรก คอขวดของ context vector เป็นความล้มเหลวที่ให้ความรู้ได้มากที่สุดใน NLP และเป็นแรงจูงใจให้เกิดทุกอย่างที่ attention กับ transformer ทำได้ดี ข้อสอง วิธีการเทรน (teacher forcing, scheduled sampling, beam search ตอน inference) ยังใช้ได้กับระบบสร้างข้อความสมัยใหม่ทุกระบบ รวมถึง LLM

## แนวคิด (The Concept)

**Encoder** คือ RNN ที่อ่านประโยคต้นทาง hidden state สุดท้ายของมันคือ **context vector** ซึ่งเป็นบทสรุปขนาดคงที่ของ input ทั้งหมด ในทางทฤษฎี ไม่มีอะไรหายไปเลยนอกจากตัวประโยคต้นทางเอง

**Decoder** คือ RNN อีกตัวที่เริ่มต้นจาก context vector ในแต่ละ step มันรับ token ที่เพิ่งสร้างไปเป็น input แล้วให้ distribution บนคลังคำศัพท์ปลายทาง จากนั้น sample หรือใช้ argmax เพื่อเลือก token ถัดไป ป้อนกลับเข้าไป แล้วทำซ้ำจนกว่าจะได้ token `<EOS>` หรือถึงความยาวสูงสุด

**การเทรน:** ใช้ cross-entropy loss ในทุก step ของ decoder แล้วรวมค่าทั้ง sequence ใช้ backprop through time มาตรฐานผ่านทั้งสองเครือข่าย

**Teacher forcing** ระหว่างการเทรน input ของ decoder ที่ step `t` คือ token *ground-truth* ที่ตำแหน่ง `t-1` ไม่ใช่ค่าที่ decoder ทำนายเองในขั้นก่อนหน้า วิธีนี้ทำให้การเทรนเสถียร ถ้าไม่ใช้ ความผิดพลาดช่วงแรกจะส่งต่อกันเป็นทอด ๆ และโมเดลจะไม่เรียนรู้เลย แต่ตอน inference คุณต้องใช้ค่าที่โมเดลทำนายเอง จึงมีช่องว่างระหว่าง distribution ตอนเทรนกับตอน inference อยู่เสมอ ช่องว่างนี้เรียกว่า **exposure bias**

**คอขวด** ทุกอย่างที่ encoder เรียนรู้เกี่ยวกับต้นทางต้องถูกบีบลงใน context vector ตัวเดียว ประโยคยาว ๆ จะสูญเสียรายละเอียด คำที่พบน้อยจะเลือนราง การสลับลำดับคำ (chat noir เทียบกับ black cat) ต้องอาศัยการจำ ไม่ได้เกิดจากการคำนวณ

Attention (บทเรียนที่ 10) แก้ปัญหานี้โดยให้ decoder มองดู hidden state ของ encoder *ทุกตัว* ไม่ใช่แค่ตัวสุดท้าย นั่นคือจุดขายทั้งหมดของมัน

```figure
lstm-gates
```

## เขียนเอง (Build It)

### ขั้นที่ 1: encoder

```python
import torch
import torch.nn as nn


class Encoder(nn.Module):
    def __init__(self, src_vocab_size, embed_dim, hidden_dim):
        super().__init__()
        self.embed = nn.Embedding(src_vocab_size, embed_dim, padding_idx=0)
        self.gru = nn.GRU(embed_dim, hidden_dim, batch_first=True)

    def forward(self, src):
        e = self.embed(src)
        outputs, hidden = self.gru(e)
        return outputs, hidden
```

`outputs` มี shape `[batch, seq_len, hidden_dim]` คือมี hidden state หนึ่งตัวต่อหนึ่งตำแหน่งของ input ส่วน `hidden` มี shape `[1, batch, hidden_dim]` คือ step สุดท้าย ในบทเรียนที่ 08 บอกว่า "ทำ pooling บน output สำหรับ classification" แต่ที่นี่เราเก็บ hidden state สุดท้ายไว้เป็น context vector และไม่สนใจ output ของแต่ละ step

### ขั้นที่ 2: decoder

```python
class Decoder(nn.Module):
    def __init__(self, tgt_vocab_size, embed_dim, hidden_dim):
        super().__init__()
        self.embed = nn.Embedding(tgt_vocab_size, embed_dim, padding_idx=0)
        self.gru = nn.GRU(embed_dim, hidden_dim, batch_first=True)
        self.fc = nn.Linear(hidden_dim, tgt_vocab_size)

    def forward(self, token, hidden):
        e = self.embed(token)
        out, hidden = self.gru(e, hidden)
        logits = self.fc(out)
        return logits, hidden
```

Decoder ถูกเรียกทีละ step Input คือ batch ของ token เดี่ยว ๆ และ hidden state ปัจจุบัน Output คือ logits บนคลังคำศัพท์สำหรับ token ถัดไป และ hidden state ที่อัปเดตแล้ว

### ขั้นที่ 3: ลูปการเทรนด้วย teacher forcing

```python
def train_batch(encoder, decoder, src, tgt, bos_id, optimizer, teacher_forcing_ratio=0.9):
    optimizer.zero_grad()
    _, hidden = encoder(src)
    batch_size, tgt_len = tgt.shape
    input_token = torch.full((batch_size, 1), bos_id, dtype=torch.long)
    loss = 0.0
    loss_fn = nn.CrossEntropyLoss(ignore_index=0)

    for t in range(tgt_len):
        logits, hidden = decoder(input_token, hidden)
        step_loss = loss_fn(logits.squeeze(1), tgt[:, t])
        loss += step_loss
        use_teacher = torch.rand(1).item() < teacher_forcing_ratio
        if use_teacher:
            input_token = tgt[:, t].unsqueeze(1)
        else:
            input_token = logits.argmax(dim=-1)

    loss.backward()
    optimizer.step()
    return loss.item() / tgt_len
```

มีสองตัวปรับที่ควรกล่าวถึง `ignore_index=0` ข้ามการคำนวณ loss บน padding token ส่วน `teacher_forcing_ratio` คือความน่าจะเป็นที่จะใช้ token จริงแทน token ที่โมเดลทำนายในแต่ละ step เริ่มที่ 1.0 (teacher forcing เต็มรูปแบบ) แล้วค่อย ๆ ลดลงเหลือประมาณ 0.5 ระหว่างการเทรน เพื่อลดช่องว่างของ exposure bias

### ขั้นที่ 4: ลูป inference (greedy)

```python
@torch.no_grad()
def greedy_decode(encoder, decoder, src, bos_id, eos_id, max_len=50):
    _, hidden = encoder(src)
    batch_size = src.shape[0]
    input_token = torch.full((batch_size, 1), bos_id, dtype=torch.long)
    output_ids = []
    for _ in range(max_len):
        logits, hidden = decoder(input_token, hidden)
        next_token = logits.argmax(dim=-1)
        output_ids.append(next_token)
        input_token = next_token
        if (next_token == eos_id).all():
            break
    return torch.cat(output_ids, dim=1)
```

Greedy decoding เลือก token ที่มีความน่าจะเป็นสูงสุดในทุก step วิธีนี้อาจหลงทางได้ เพราะเมื่อเลือก token ไปแล้วก็ย้อนกลับไม่ได้ ส่วน **beam search** เก็บ sequence ที่ยังไม่สมบูรณ์ไว้ top-`k` ตัว แล้วเลือกตัวที่สมบูรณ์และได้คะแนนสูงสุดตอนจบ beam width 3-5 เป็นค่ามาตรฐาน

### ขั้นที่ 5: แสดงให้เห็นคอขวด

เทรนโมเดลบน toy copy task โดยมี source เป็น `[a, b, c, d, e]` และ target เป็น `[a, b, c, d, e]` เพิ่มความยาวของ sequence แล้วสังเกต accuracy

```
seq_len=5   copy accuracy: 98%
seq_len=10  copy accuracy: 91%
seq_len=20  copy accuracy: 62%
seq_len=40  copy accuracy: 23%
```

GRU hidden state เพียงตัวเดียวไม่สามารถจำ input ยาว 40 token ได้โดยไม่สูญเสียข้อมูล ข้อมูลมีอยู่ในทุก step ของ encoder แต่ decoder เห็นแค่ state สุดท้าย Attention แก้ปัญหานี้ได้ตรงจุด

## ใช้งานจริง (Use It)

PyTorch มี template seq2seq ที่ใช้ `nn.Transformer` และ `nn.LSTM` ส่วน library `transformers` ของ Hugging Face มาพร้อมโมเดล encoder-decoder ครบชุด (BART, T5, mBART, NLLB) ที่เทรนบน token นับพันล้าน

```python
from transformers import AutoTokenizer, AutoModelForSeq2SeqLM

tok = AutoTokenizer.from_pretrained("facebook/bart-base")
model = AutoModelForSeq2SeqLM.from_pretrained("facebook/bart-base")

src = tok("Translate this to French: Hello, how are you?", return_tensors="pt")
out = model.generate(**src, max_new_tokens=50, num_beams=4)
print(tok.decode(out[0], skip_special_tokens=True))
```

encoder-decoder สมัยใหม่เลิกใช้ RNN แล้วหันมาใช้ transformer แทน โครงสร้างระดับสูง (encoder, decoder, สร้างทีละ token) เหมือนกับ paper seq2seq ปี 2014 ทุกประการ ต่างกันที่กลไกภายในแต่ละ block

### เมื่อไรที่ยังควรใช้ seq2seq แบบ RNN

แทบไม่มีเลยสำหรับโปรเจกต์ใหม่ ข้อยกเว้นเฉพาะกรณี:

- การแปลแบบ streaming ที่คุณรับ input ทีละ token โดยใช้หน่วยความจำจำกัด
- การสร้างข้อความบนอุปกรณ์ ที่ต้นทุนหน่วยความจำของ transformer สูงเกินไป
- การเรียนรู้ การเข้าใจคอขวดของ encoder-decoder เป็นทางที่เร็วที่สุดในการเข้าใจว่าทำไม transformer ถึงชนะ

### Exposure bias และวิธีลดผลกระทบ

- **Scheduled sampling** ค่อย ๆ ลดสัดส่วนของ teacher forcing ระหว่างการเทรน เพื่อให้โมเดลเรียนรู้ที่จะกู้ตัวเองจากความผิดพลาดของตัวเอง
- **Minimum risk training** เทรนด้วยคะแนน BLEU ระดับประโยคแทน cross-entropy ระดับ token ซึ่งใกล้เคียงกับสิ่งที่คุณต้องการจริง ๆ มากกว่า
- **Reinforcement learning fine-tuning** ให้รางวัลแก่ตัวสร้าง sequence ด้วย metric ที่กำหนด ใช้ใน RLHF ของ LLM สมัยใหม่

ทั้งสามวิธียังใช้ได้กับการสร้างข้อความด้วย transformer

## นำไปใช้งาน (Ship It)

บันทึกเป็น `outputs/prompt-seq2seq-design.md`:

```markdown
---
name: seq2seq-design
description: Design a sequence-to-sequence pipeline for a given task.
phase: 5
lesson: 09
---

Given a task (translation, summarization, paraphrase, question rewrite), output:

1. Architecture. Pretrained transformer encoder-decoder (BART, T5, mBART, NLLB) is the default. RNN-based seq2seq only for specific constraints.
2. Starting checkpoint. Name it (`facebook/bart-base`, `google/flan-t5-base`, `facebook/nllb-200-distilled-600M`). Match the checkpoint to task and language coverage.
3. Decoding strategy. Greedy for deterministic output, beam search (width 4-5) for quality, sampling with temperature for diversity. One sentence justification.
4. One failure mode to verify before shipping. Exposure bias manifests as generation drift on longer outputs; sample 20 outputs at the 90th-percentile length and eyeball.

Refuse to recommend training a seq2seq from scratch for under a million parallel examples. Flag any pipeline that uses greedy decoding for user-facing content as fragile (greedy repeats and loops).
```

## แบบฝึกหัด (Exercises)

1. **ง่าย** เขียน toy copy task เทรน GRU seq2seq บนคู่ input-output ที่ target เท่ากับ source วัด accuracy ที่ความยาว 5, 10, 20 และทำให้เห็นคอขวดซ้ำอีกครั้ง
2. **ปานกลาง** เพิ่ม beam search decoding ที่ beam width เท่ากับ 3 วัด BLEU บน parallel corpus ขนาดเล็กเทียบกับ greedy บันทึกว่า beam search ชนะตรงไหน (มักเป็น token ท้าย ๆ) และตรงไหนที่ไม่ต่างกันเลย
3. **ยาก** Fine-tune `facebook/bart-base` บน dataset paraphrase ขนาด 10k คู่ เปรียบเทียบ output แบบ beam-4 ของโมเดลที่ fine-tune แล้วกับโมเดลฐานบน input ที่กันไว้ไม่ใช้เทรน รายงานค่า BLEU และเลือกตัวอย่างเชิงคุณภาพ 10 ตัวอย่าง

## ศัพท์สำคัญ (Key Terms)

| ศัพท์ | คนมักพูดว่า | ความหมายจริง ๆ |
|------|-----------------|-----------------------|
| Encoder | RNN ฝั่ง input | อ่านต้นทาง สร้าง hidden state ของแต่ละ step และ context vector สุดท้าย |
| Decoder | RNN ฝั่ง output | เริ่มต้นจาก context vector สร้าง token ปลายทางทีละตัว |
| Context vector | บทสรุป | hidden state สุดท้ายของ encoder ขนาดคงที่ เป็นคอขวดที่ attention เข้ามาแก้ |
| Teacher forcing | ใช้ token จริง | ป้อน token ก่อนหน้าที่เป็น ground-truth ตอนเทรน ช่วยให้การเรียนรู้เสถียร |
| Exposure bias | ช่องว่างระหว่างเทรนกับทดสอบ | โมเดลที่เทรนด้วย token จริงไม่เคยได้ฝึกกู้ตัวเองจากความผิดพลาดของตัวเอง |
| Beam search | การ decode ที่ดีกว่า | เก็บ sequence ที่ยังไม่สมบูรณ์ไว้ top-k ตัวในทุก step แทนการเลือกแบบ greedy |

## อ่านเพิ่มเติม (Further Reading)

- [Sutskever, Vinyals, Le (2014). Sequence to Sequence Learning with Neural Networks](https://arxiv.org/abs/1409.3215) — paper seq2seq ต้นฉบับ ยาวสี่หน้า
- [Cho et al. (2014). Learning Phrase Representations using RNN Encoder-Decoder for Statistical Machine Translation](https://arxiv.org/abs/1406.1078) — เสนอ GRU และกรอบแนวคิด encoder-decoder
- [Bahdanau, Cho, Bengio (2014). Neural Machine Translation by Jointly Learning to Align and Translate](https://arxiv.org/abs/1409.0473) — paper เรื่อง attention ควรอ่านต่อทันทีหลังจบบทเรียนนี้
- [PyTorch NLP from Scratch tutorial](https://pytorch.org/tutorials/intermediate/seq2seq_translation_tutorial.html) — โค้ด seq2seq + attention ที่ลงมือเขียนตามได้
