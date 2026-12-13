# CNN และ RNN สำหรับข้อความ (CNNs and RNNs for Text)

> Convolution เรียนรู้ n-gram Recurrence จดจำลำดับ ทั้งสองแบบถูกแทนที่ด้วย attention แต่ยังคงมีความสำคัญบนฮาร์ดแวร์ที่จำกัด

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 3 · 11 (PyTorch Intro), Phase 5 · 03 (Word Embeddings), Phase 4 · 02 (Convolutions from Scratch)
**Time:** ~75 minutes

## ปัญหา (The Problem)

TF-IDF และ Word2Vec สร้างเวกเตอร์แบบแบนที่ไม่สนใจลำดับของคำ classifier ที่สร้างบนเวกเตอร์เหล่านี้ไม่สามารถแยก `dog bites man` ออกจาก `man bites dog` ได้ บางครั้งลำดับของคำเป็นตัวบ่งชี้ที่สำคัญ

มีสถาปัตยกรรมสองกลุ่มที่เติมช่องว่างนี้ก่อนที่ transformer จะมาถึง

**Convolutional net สำหรับข้อความ (TextCNN)** ใช้ 1D convolution กับลำดับของ word embedding filter ความกว้าง 3 คือตัวตรวจจับ trigram ที่เรียนรู้ได้ มันครอบคลุมสามคำและให้คะแนนออกมาหนึ่งค่า ซ้อนความกว้างต่างกัน (2, 3, 4, 5) เพื่อตรวจจับรูปแบบหลายขนาด จากนั้น max-pool ให้เป็นการแทนค่าที่มีขนาดคงที่ แบบแบน ทำงานขนาน และเร็ว

**Recurrent net (RNN, LSTM, GRU)** ประมวลผลทีละโทเคน โดยดูแล hidden state ที่ส่งข้อมูลไปข้างหน้า เป็นลำดับ มีหน่วยความจำ และรองรับความยาว input ที่ยืดหยุ่น มันครองการสร้างแบบจำลองลำดับตั้งแต่ปี 2014 ถึง 2017 ก่อนที่ attention จะเข้ามา

บทเรียนนี้สร้างทั้งสองแบบ จากนั้นระบุความล้มเหลวที่ผลักดันให้เกิด attention

## แนวคิด (The Concept)

**TextCNN** (Kim, 2014) โทเคนถูกแปลงเป็น embedding filter ของ 1D convolution ความกว้าง `k` เลื่อนไปบนกลุ่ม `k`-gram ที่ต่อเนื่องกันของ embedding และสร้าง feature map global max-pooling บน map นั้นเลือกค่า activation ที่แรงที่สุด นำผลลัพธ์ max-pool จากหลาย filter width มาต่อกัน แล้วป้อนเข้า classifier head

ทำไมจึงได้ผล filter คือ n-gram ที่เรียนรู้ได้ max-pooling ไม่ขึ้นกับตำแหน่ง ดังนั้น "not good" จะกระตุ้น feature เดียวกันไม่ว่าจะอยู่ต้นหรือกลางรีวิว filter สามความกว้างโดยมี 100 filter ต่อความกว้างให้ตัวตรวจจับ n-gram ที่เรียนรู้ได้ 300 ตัว การเทรนทำงานขนาน ไม่มีการพึ่งพาตามลำดับ

**RNN** ในแต่ละ time step `t` hidden state คือ `h_t = f(W * x_t + U * h_{t-1} + b)` แชร์ `W`, `U`, `b` ข้ามทุก time step hidden state ที่ time `T` คือสรุปของ prefix ทั้งหมด สำหรับการจำแนก ให้ pool ข้าม `h_1 ... h_T` (max, mean หรือ last)

RNN แบบธรรมดาประสบปัญหา vanishing gradient **LSTM** เพิ่ม gate ที่ตัดสินใจว่าจะลืมอะไร เก็บอะไร และส่งอะไรออก ทำให้ gradient เสถียรตลอดลำดับที่ยาว **GRU** ลด LSTM ให้เหลือสอง gate ผลลัพธ์ใกล้เคียงกันด้วยพารามิเตอร์ที่น้อยกว่า

**Bidirectional RNN** รัน RNN ไปข้างหน้าและอีกตัวย้อนกลับ แล้วต่อ hidden state เข้าด้วยกัน การแทนค่าของทุกโทเคนเห็นบริบททั้งด้านซ้ายและขวา จำเป็นมากสำหรับงาน tagging

```figure
rnn-unroll
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: TextCNN ใน PyTorch

```python
import torch
import torch.nn as nn
import torch.nn.functional as F


class TextCNN(nn.Module):
    def __init__(self, vocab_size, embed_dim, n_classes, filter_widths=(2, 3, 4), n_filters=64, dropout=0.3):
        super().__init__()
        self.embed = nn.Embedding(vocab_size, embed_dim, padding_idx=0)
        self.convs = nn.ModuleList([
            nn.Conv1d(embed_dim, n_filters, kernel_size=k)
            for k in filter_widths
        ])
        self.dropout = nn.Dropout(dropout)
        self.fc = nn.Linear(n_filters * len(filter_widths), n_classes)

    def forward(self, token_ids):
        x = self.embed(token_ids).transpose(1, 2)
        pooled = []
        for conv in self.convs:
            c = F.relu(conv(x))
            p = F.max_pool1d(c, c.size(2)).squeeze(2)
            pooled.append(p)
        h = torch.cat(pooled, dim=1)
        return self.fc(self.dropout(h))
```

`transpose(1, 2)` reshape `[batch, seq_len, embed_dim]` เป็น `[batch, embed_dim, seq_len]` เพราะ `nn.Conv1d` ถือว่าแกนกลางเป็น channel ผลลัพธ์หลัง pool มีขนาดคงที่ไม่ว่าความยาว input จะเป็นเท่าใด

### ขั้นที่ 2: LSTM classifier

```python
class LSTMClassifier(nn.Module):
    def __init__(self, vocab_size, embed_dim, hidden_dim, n_classes, bidirectional=True, dropout=0.3):
        super().__init__()
        self.embed = nn.Embedding(vocab_size, embed_dim, padding_idx=0)
        self.lstm = nn.LSTM(embed_dim, hidden_dim, batch_first=True, bidirectional=bidirectional)
        factor = 2 if bidirectional else 1
        self.dropout = nn.Dropout(dropout)
        self.fc = nn.Linear(hidden_dim * factor, n_classes)

    def forward(self, token_ids):
        x = self.embed(token_ids)
        out, _ = self.lstm(x)
        pooled = out.max(dim=1).values
        return self.fc(self.dropout(pooled))
```

ใช้ max-pool บนลำดับทั้งหมด ไม่ใช่ last-state pool สำหรับการจำแนก max-pooling มักดีกว่าการใช้ hidden state ตัวสุดท้าย เพราะข้อมูลที่อยู่ท้ายของลำดับยาวมักครอบงำ last state

### ขั้นที่ 3: เดโม vanishing gradient (เชิงสัญชาตญาณ)

RNN แบบธรรมดาที่ไม่มี gating เรียนรู้ dependency ระยะไกลไม่ได้ ลองพิจารณางานของเล่น: ทำนายว่าโทเคน `A` ปรากฏที่ใดก็ได้ในลำดับหรือไม่ ถ้า `A` อยู่ที่ตำแหน่ง 1 และลำดับมี 100 โทเคน gradient จาก loss ต้องไหลย้อนกลับผ่านการคูณ 99 ครั้งด้วยน้ำหนัก recurrent ถ้าน้ำหนักน้อยกว่า 1 gradient จะหายไป ถ้ามากกว่า 1 มันจะระเบิด

```python
def vanishing_gradient_sim(seq_len, recurrent_weight=0.9):
    import math
    return math.pow(recurrent_weight, seq_len)


# At weight=0.9 over 100 steps:
#   0.9 ^ 100 ≈ 2.7e-5
# The gradient from step 100 to step 1 is effectively zero.
```

LSTM แก้ปัญหานี้ด้วย **cell state** ที่ไหลผ่านเครือข่ายโดยมีเพียงการโต้ตอบแบบบวก (forget gate ปรับสเกลแบบคูณ แต่ gradient ยังไหลไปตาม "ทางด่วน") GRU ทำสิ่งที่คล้ายกันด้วยพารามิเตอร์ที่น้อยกว่า ทั้งสองให้การเทรนที่เสถียรผ่านลำดับ 100 step ขึ้นไป

### ขั้นที่ 4: ทำไมยังไม่พอ

มีปัญหาสามข้อที่ยังคงอยู่แม้ใช้ LSTM

1. **คอขวดแบบลำดับ** การเทรน RNN บนลำดับความยาว 1000 ต้องใช้ 1000 step ของ forward/backward ที่ทำต่อกันเป็นอนุกรม ไม่สามารถขนานข้ามเวลาได้
2. **context vector ขนาดคงที่ในโครงสร้าง encoder-decoder** decoder เห็นเพียง hidden state สุดท้ายของ encoder ซึ่งถูกบีบอัดจาก input ทั้งหมด input ที่ยาวจะสูญเสียรายละเอียด บทเรียน 09 ครอบคลุมเรื่องนี้โดยตรง
3. **เพดานความแม่นยำของ dependency ระยะไกล** LSTM ดีกว่า RNN แบบธรรมดา แต่ยังคงลำบากในการส่งต่อข้อมูลเฉพาะเจาะจงข้ามมากกว่า 200 step

Attention แก้ได้ทั้งสามข้อ transformer ตัด recurrence ออกทั้งหมด บทเรียน 10 คือจุดเปลี่ยนสำคัญ

## นำไปใช้ (Use It)

`nn.LSTM`, `nn.GRU` และ `nn.Conv1d` ของ PyTorch พร้อมใช้งานจริงในระบบ production โค้ดการเทรนเป็นมาตรฐาน

Hugging Face มี pretrained embedding ที่คุณเสียบเข้ากับ input layer ได้:

```python
from transformers import AutoModel

encoder = AutoModel.from_pretrained("bert-base-uncased")
for param in encoder.parameters():
    param.requires_grad = False


class BertCNN(nn.Module):
    def __init__(self, n_classes, filter_widths=(2, 3, 4), n_filters=64):
        super().__init__()
        self.encoder = encoder
        self.convs = nn.ModuleList([nn.Conv1d(768, n_filters, kernel_size=k) for k in filter_widths])
        self.fc = nn.Linear(n_filters * len(filter_widths), n_classes)

    def forward(self, input_ids, attention_mask):
        with torch.no_grad():
            out = self.encoder(input_ids=input_ids, attention_mask=attention_mask).last_hidden_state
        x = out.transpose(1, 2)
        pooled = [F.max_pool1d(F.relu(conv(x)), kernel_size=conv(x).size(2)).squeeze(2) for conv in self.convs]
        return self.fc(torch.cat(pooled, dim=1))
```

เช็กลิสต์ว่าควรใช้เมื่อไรให้เข้ากับข้อจำกัด

- **Edge / การ inference บนอุปกรณ์** TextCNN กับ GloVe embedding มีขนาดเล็กกว่า transformer 10-100 เท่า ถ้าเป้าหมายการ deploy คือโทรศัพท์ นี่คือ stack ที่ควรใช้
- **Streaming / การจำแนกแบบออนไลน์** RNN ประมวลผลทีละโทเคน ส่วน transformer ต้องการลำดับทั้งหมด สำหรับข้อความที่เข้ามาแบบเรียลไทม์ LSTM ยังคงได้เปรียบ
- **โมเดลขนาดเล็กสำหรับ baseline** วนรอบการพัฒนาได้เร็วสำหรับงานใหม่ เทรน TextCNN ได้ในห้านาทีบน CPU
- **Sequence labeling ที่มีข้อมูลจำกัด** BiLSTM-CRF (บทเรียน 06) ยังคงเป็นสถาปัตยกรรม NER ระดับ production สำหรับประโยคที่มีป้ายกำกับ 1k-10k ประโยค

สิ่งอื่นทั้งหมดส่งไปยัง transformer

## ส่งมอบ (Ship It)

บันทึกเป็น `outputs/prompt-text-encoder-picker.md`:

```markdown
---
name: text-encoder-picker
description: Pick a text encoder architecture for a given constraint set.
phase: 5
lesson: 08
---

Given constraints (task, data volume, latency budget, deploy target, compute budget), output:

1. Encoder architecture: TextCNN, BiLSTM, BiLSTM-CRF, transformer fine-tune, or "use a pretrained transformer as a frozen encoder + small head".
2. Embedding input: random init, GloVe / fastText frozen, or contextualized transformer embeddings.
3. Training recipe in 5 lines: optimizer, learning rate, batch size, epochs, regularization.
4. One monitoring signal. For RNN/CNN models: attention mechanism absence means they miss long-range deps; check per-length accuracy. For transformers: fine-tuning collapse if LR too high; check train loss.

Refuse to recommend fine-tuning a transformer when data is under ~500 labeled examples without showing that a TextCNN / BiLSTM baseline has plateaued. Flag edge deployment as needing architecture-before-everything.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย** เทรน TextCNN บนชุดข้อมูลของเล่นสามคลาส (คุณสร้างข้อมูลเอง) ตรวจสอบว่า filter width (2, 3, 4) ให้ F1 เฉลี่ยดีกว่า width เดียว (3)
2. **ปานกลาง** เขียน max-pool, mean-pool และ last-state pooling สำหรับ LSTM classifier เปรียบเทียบบนชุดข้อมูลขนาดเล็ก บันทึกว่าวิธี pooling ใดชนะ และตั้งสมมติฐานว่าทำไม
3. **ยาก** สร้าง BiLSTM-CRF NER tagger (รวมบทเรียน 06 กับบทนี้) เทรนบน CoNLL-2003 เปรียบเทียบกับ baseline CRF อย่างเดียวจากบทเรียน 06 และกับการ fine-tune BERT รายงานเวลาการเทรน หน่วยความจำ และ F1

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปพูดว่า | ความหมายจริง |
|------|-----------------|-----------------------|
| TextCNN | CNN สำหรับข้อความ | สแต็กของ 1D convolution บน word embedding พร้อม global max-pool Kim (2014) |
| RNN | Recurrent net | hidden state ที่อัปเดตในแต่ละ time step: `h_t = f(W x_t + U h_{t-1})` |
| LSTM | RNN แบบมี gate | เพิ่ม input / forget / output gate + cell state เทรนอย่างเสถียรผ่านลำดับยาว |
| GRU | LSTM ที่ง่ายกว่า | มีสอง gate แทนสาม ความแม่นยำใกล้เคียงกัน พารามิเตอร์น้อยกว่า |
| Bidirectional | ทั้งสองทิศทาง | RNN ไปข้างหน้าและย้อนกลับ ต่อกัน ทุกโทเคนเห็นทั้งสองด้านของบริบท |
| Vanishing gradient | สัญญาณการเทรนหายไป | การคูณซ้ำด้วยน้ำหนักที่น้อยกว่า 1 ใน RNN แบบธรรมดาทำให้ gradient ของ step ต้นๆ เป็นศูนย์โดยพฤตินัย |

## อ่านเพิ่มเติม (Further Reading)

- [Kim, Y. (2014). Convolutional Neural Networks for Sentence Classification](https://arxiv.org/abs/1408.5882) — เปเปอร์ TextCNN แปดหน้า อ่านเข้าใจง่าย
- [Hochreiter, S. and Schmidhuber, J. (1997). Long Short-Term Memory](https://www.bioinf.jku.at/publications/older/2604.pdf) — เปเปอร์ LSTM ชัดเจนเกินคาด
- [Olah, C. (2015). Understanding LSTM Networks](https://colah.github.io/posts/2015-08-Understanding-LSTMs/) — ไดอะแกรมที่ทำให้ LSTM เข้าถึงได้สำหรับทุกคน
