# OCR และการทำความเข้าใจเอกสาร (OCR & Document Understanding)

> OCR คือ pipeline สามขั้นตอน ได้แก่ ตรวจจับกรอบข้อความ จดจำตัวอักษร แล้วจัดวางผลลัพธ์ ระบบ OCR สมัยใหม่ทุกระบบจะสลับลำดับขั้นตอนเหล่านี้หรือรวมบางขั้นเข้าด้วยกัน

**Type:** Learn + Use
**Languages:** Python
**Prerequisites:** Phase 4 Lesson 06 (Detection), Phase 7 Lesson 02 (Self-Attention)
**Time:** ~45 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ไล่ดู pipeline OCR แบบคลาสสิก (detect -> recognise -> layout) และทางเลือก end-to-end สมัยใหม่ (Donut, Qwen-VL-OCR)
- เขียน CTC (Connectionist Temporal Classification) loss สำหรับการเทรน OCR แบบ sequence-to-sequence
- ใช้ PaddleOCR หรือ EasyOCR สำหรับการแยกข้อมูลเอกสารในระดับ production โดยไม่ต้องเทรนเอง
- แยกแยะ OCR, layout parsing และการทำความเข้าใจเอกสาร และเลือกเครื่องมือที่เหมาะกับแต่ละงาน

## ปัญหา (The Problem)

ภาพที่มีข้อความอยู่ทุกที่ ทั้งใบเสร็จ ใบแจ้งหนี้ บัตรประชาชน หนังสือที่สแกน แบบฟอร์ม กระดานไวท์บอร์ด ป้ายต่าง ๆ และ screenshot การดึงข้อมูลที่มีโครงสร้างออกมาจากภาพเหล่านี้ ไม่ใช่แค่ตัวอักษร แต่รวมถึงความหมายอย่าง "นี่คือยอดรวม" เป็นหนึ่งในปัญหา applied vision ที่มีมูลค่าสูงที่สุด

สาขานี้แบ่งออกเป็นสามชั้นของทักษะ ดังนี้

1. **OCR โดยตรง**: แปลง pixel ให้เป็นข้อความ
2. **Layout parsing**: จัดกลุ่มผลลัพธ์ OCR เป็นส่วนต่าง ๆ (หัวข้อ เนื้อหา ตาราง ส่วนหัวกระดาษ)
3. **การทำความเข้าใจเอกสาร**: ดึงฟิลด์ที่มีโครงสร้างออกจาก layout (เช่น "invoice_total = $42.50")

แต่ละชั้นมีทั้งแนวทางแบบคลาสสิกและแบบสมัยใหม่ และช่องว่างระหว่าง "ต้องการข้อความจากภาพ" กับ "ต้องการยอดรวมจากใบเสร็จนี้" นั้นกว้างกว่าที่ทีมส่วนใหญ่คาดไว้

## แนวคิด (The Concept)

### pipeline แบบคลาสสิก

```mermaid
flowchart LR
    IMG["Image"] --> DET["Text detection<br/>(DB, EAST, CRAFT)"]
    DET --> BOX["Word/line<br/>bounding boxes"]
    BOX --> CROP["Crop each region"]
    CROP --> REC["Recognition<br/>(CRNN + CTC)"]
    REC --> TXT["Text strings"]
    TXT --> LAY["Layout<br/>ordering"]
    LAY --> OUT["Reading-order text"]

    style DET fill:#dbeafe,stroke:#2563eb
    style REC fill:#fef3c7,stroke:#d97706
    style OUT fill:#dcfce7,stroke:#16a34a
```

- **การตรวจจับข้อความ** ให้ผลลัพธ์เป็น quadrilateral ต่อบรรทัดหรือต่อคำ
- **การจดจำ** ตัดแต่ละบริเวณให้มีความสูงคงที่ แล้วรัน CNN + BiLSTM + CTC เพื่อให้ได้ลำดับตัวอักษร
- **Layout** สร้างลำดับการอ่านขึ้นใหม่ (บนลงล่าง ซ้ายไปขวาสำหรับอักษรละติน และต่างออกไปสำหรับภาษาอาหรับหรือญี่ปุ่น)

### CTC ในย่อหน้าเดียว

การจดจำ OCR สร้างลำดับที่มีความยาวไม่คงที่จาก feature map ที่มีขนาดคงที่ CTC (Graves et al., 2006) ช่วยให้เทรนโมเดลนี้ได้โดยไม่ต้องมีการจัดแนวระดับตัวอักษร โมเดลจะให้การแจกแจงความน่าจะเป็นเหนือ (vocab + blank) ในทุก time step และ CTC loss จะรวมผลของทุกการจัดแนวที่เมื่อตัดตัวซ้ำและลบ blank แล้วได้ข้อความเป้าหมาย

```
raw output: "h h h _ _ e e l l _ l l o _ _"
after merge repeats and remove blanks: "hello"
```

CTC คือเหตุผลที่ CRNN ใช้งานได้ดีในปี 2015 และยังคงใช้เทรนโมเดล OCR ส่วนใหญ่ใน production ในปี 2026

### โมเดล end-to-end สมัยใหม่

- **Donut** (Kim et al., 2022) — ใช้ ViT encoder + text decoder อ่านภาพและส่ง JSON ออกมาโดยตรง ไม่มี text detector และไม่มี layout module
- **TrOCR** — ViT + transformer decoder สำหรับ OCR ระดับบรรทัด
- **Qwen-VL-OCR / InternVL** — โมเดล vision-language เต็มรูปแบบที่ fine-tune สำหรับงาน OCR ให้ความแม่นยำสูงที่สุดในปี 2026 กับเอกสารที่ซับซ้อน
- **PaddleOCR** — pipeline DB + CRNN แบบคลาสสิกในแพ็กเกจ production ที่เสถียร ยังเป็นตัวหลักของโอเพนซอร์ส

โมเดล end-to-end ต้องใช้ข้อมูลและ compute มากกว่า แต่ไม่ต้องรับผลสะสมของความผิดพลาดจาก pipeline หลายขั้นตอน

### Layout parsing

สำหรับเอกสารที่มีโครงสร้าง ให้รันโมเดล layout (LayoutLMv3 หรือ detector ที่เทรนบน dataset DocLayNet) เพื่อติดป้ายแต่ละบริเวณ เช่น Title, Paragraph, Figure, Table, Footnote จากนั้นลำดับการอ่านก็กลายเป็น "วนดูทีละบริเวณตามลำดับ layout แล้วต่อข้อความเข้าด้วยกัน"

สำหรับแบบฟอร์ม ให้ใช้โมเดล **Key-Value extraction** (Donut สำหรับเอกสารที่มีองค์ประกอบทางภาพมาก, LayoutLMv3 สำหรับสแกนทั่วไป) โมเดลเหล่านี้รับภาพ + ข้อความที่ตรวจพบ + ตำแหน่ง แล้วทำนายคู่ key-value ที่มีโครงสร้าง

### ตัวชี้วัดการประเมิน

- **Character Error Rate (CER)** — ระยะ Levenshtein หารด้วยความยาวของข้อความอ้างอิง ยิ่งต่ำยิ่งดี เป้าหมายระดับ production คือต่ำกว่า 2% กับสแกนที่สะอาด
- **Word Error Rate (WER)** — วิธีเดียวกันแต่ทำที่ระดับคำ
- **F1 บนฟิลด์ที่มีโครงสร้าง** — สำหรับงาน key-value ใช้วัดว่า `{invoice_total: 42.50}` ปรากฏถูกต้องหรือไม่
- **Edit distance บน JSON** — สำหรับการแยกเอกสารแบบ end-to-end; งานวิจัย Donut เป็นผู้เสนอ normalised tree edit distance

```figure
cv3-ctc-collapse
```

## สร้างเอง (Build It)

### ขั้นที่ 1: CTC loss + greedy decoder

```python
import torch
import torch.nn as nn
import torch.nn.functional as F


def ctc_loss(log_probs, targets, input_lengths, target_lengths, blank=0):
    """
    log_probs:      (T, N, C) log-softmax over vocab including blank at index 0
    targets:        (N, S) int targets (no blanks)
    input_lengths:  (N,) per-sample time steps used
    target_lengths: (N,) per-sample target length
    """
    return F.ctc_loss(log_probs, targets, input_lengths, target_lengths,
                      blank=blank, reduction="mean", zero_infinity=True)


def greedy_ctc_decode(log_probs, blank=0):
    """
    log_probs: (T, N, C) log-softmax
    returns: list of index sequences (blanks removed, repeats merged)
    """
    preds = log_probs.argmax(dim=-1).transpose(0, 1).cpu().tolist()
    out = []
    for seq in preds:
        decoded = []
        prev = None
        for idx in seq:
            if idx != prev and idx != blank:
                decoded.append(idx)
            prev = idx
        out.append(decoded)
    return out
```

`F.ctc_loss` ใช้การเขียนแบบ CuDNN ที่มีประสิทธิภาพเมื่อมีให้ใช้ greedy decoder ง่ายกว่า beam search และมักให้ CER ต่างจาก beam search ไม่เกิน 1%

### ขั้นที่ 2: CRNN recogniser ขนาดเล็ก

CNN + BiLSTM ขั้นต่ำสำหรับ OCR ระดับบรรทัด

```python
class TinyCRNN(nn.Module):
    def __init__(self, vocab_size=40, hidden=128, feat=32):
        super().__init__()
        self.cnn = nn.Sequential(
            nn.Conv2d(1, feat, 3, 1, 1), nn.BatchNorm2d(feat), nn.ReLU(inplace=True),
            nn.MaxPool2d(2),
            nn.Conv2d(feat, feat * 2, 3, 1, 1), nn.BatchNorm2d(feat * 2), nn.ReLU(inplace=True),
            nn.MaxPool2d(2),
            nn.Conv2d(feat * 2, feat * 4, 3, 1, 1), nn.BatchNorm2d(feat * 4), nn.ReLU(inplace=True),
            nn.MaxPool2d((2, 1)),
            nn.Conv2d(feat * 4, feat * 4, 3, 1, 1), nn.BatchNorm2d(feat * 4), nn.ReLU(inplace=True),
            nn.MaxPool2d((2, 1)),
        )
        self.rnn = nn.LSTM(feat * 4, hidden, bidirectional=True, batch_first=True)
        self.head = nn.Linear(hidden * 2, vocab_size)

    def forward(self, x):
        # x: (N, 1, H, W)
        f = self.cnn(x)                # (N, C, H', W')
        f = f.mean(dim=2).transpose(1, 2)  # (N, W', C)
        h, _ = self.rnn(f)
        return F.log_softmax(self.head(h).transpose(0, 1), dim=-1)  # (W', N, vocab)
```

input มีความสูงคงที่ (CNN ใช้ max-pool ความสูงจนเหลือ 1) ความกว้างคือมิติเวลาสำหรับ CTC

### ขั้นที่ 3: OCR สังเคราะห์

สร้างสตริงตัวดำบนพื้นขาวเพื่อทดสอบ end-to-end แบบเร็ว แต่ละตัวอักษรจะกลายเป็นคอลัมน์ของแถบหกแถบที่สะกดดัชนีของ vocabulary ในรูปแบบไบนารี ภาพต้องบรรจุตัวตนของตัวอักษรไว้ด้วย ถ้าทุกตัวอักษรเป็นกล่องว่างเปล่าเหมือนกันหมด โมเดลจะแยกไม่ออกว่า `a` กับ `x` ต่างกันอย่างไร และ loss จะหยุดลดลง

```python
import numpy as np

GLYPHS = "0123456789abcdefghijklmnopqrstuvwxyz"

def synthetic_line(text, height=32, char_width=16):
    W = char_width * len(text)
    img = np.ones((height, W), dtype=np.float32)
    for i, c in enumerate(text):
        x = i * char_width
        code = GLYPHS.find(c) + 1
        for bit in range(6):
            if code >> bit & 1:
                y = 4 + 4 * bit
                img[y:y + 3, x + 2:x + char_width - 2] = 0.0
    return img


def build_batch(strings, vocab):
    H = 32
    W = 16 * max(len(s) for s in strings)
    imgs = np.ones((len(strings), 1, H, W), dtype=np.float32)
    target_lengths = []
    targets = []
    for i, s in enumerate(strings):
        imgs[i, 0, :, :16 * len(s)] = synthetic_line(s)
        ids = [vocab.index(c) for c in s]
        targets.extend(ids)
        target_lengths.append(len(ids))
    return torch.from_numpy(imgs), torch.tensor(targets), torch.tensor(target_lengths)


vocab = ["_"] + list("0123456789abcdefghijklmnopqrstuvwxyz")
imgs, targets, lengths = build_batch(["hello", "world"], vocab)
print(f"images: {imgs.shape}   targets: {targets.shape}   lengths: {lengths.tolist()}")
```

dataset OCR จริงจะเพิ่มฟอนต์ noise การหมุน การเบลอ และสี แต่ pipeline ข้างต้นยังเหมือนเดิมทุกอย่าง

### ขั้นที่ 4: โครงร่างการเทรน

```python
model = TinyCRNN(vocab_size=len(vocab))
opt = torch.optim.Adam(model.parameters(), lr=1e-3)

for step in range(400):
    strings = ["abc" + str(step % 10)] * 4 + ["xyz" + str((step + 1) % 10)] * 4
    imgs, targets, target_lens = build_batch(strings, vocab)
    log_probs = model(imgs)  # (W', 8, vocab)
    input_lens = torch.full((8,), log_probs.size(0), dtype=torch.long)
    loss = ctc_loss(log_probs, targets, input_lens, target_lens, blank=0)
    opt.zero_grad(); loss.backward(); opt.step()
```

loss ควรลดลงจากระดับสองหลักมาอยู่ที่ประมาณ 0.3 ภายใน 400 step กับข้อมูลสังเคราะห์ที่ง่ายมากนี้ `code/main.py` รัน loop เดิมบนชุดสตริงของตัวเอง แล้วถอดรหัสสตริงทดสอบสามชุด

## การใช้งาน (Use It)

มีสามเส้นทางสำหรับ production:

- **PaddleOCR** — เสถียร เร็ว และรองรับหลายภาษา ใช้งานได้ในบรรทัดเดียว: `paddleocr.PaddleOCR(lang="en").ocr(image_path)`
- **EasyOCR** — เป็น Python-native รองรับหลายภาษา และใช้ backbone จาก PyTorch
- **Tesseract** — แบบคลาสสิก ยังมีประโยชน์กับเอกสารสแกนเก่า เมื่อโมเดลอื่นทำงานไม่ได้ดี

สำหรับการแยกเอกสารแบบ end-to-end ให้ใช้ Donut หรือ VLM:

```python
from transformers import DonutProcessor, VisionEncoderDecoderModel

processor = DonutProcessor.from_pretrained("naver-clova-ix/donut-base-finetuned-cord-v2")
model = VisionEncoderDecoderModel.from_pretrained("naver-clova-ix/donut-base-finetuned-cord-v2")
```

สำหรับใบเสร็จ ใบแจ้งหนี้ และแบบฟอร์มที่มีโครงสร้างซ้ำ ๆ ให้ fine-tune Donut สำหรับเอกสารทั่วไปหรือ OCR ที่ต้องใช้การให้เหตุผล VLM อย่าง Qwen-VL-OCR คือค่าเริ่มต้นในปัจจุบัน

## นำไปใช้จริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์ดังนี้:

- `outputs/prompt-ocr-stack-picker.md` — prompt ที่เลือก Tesseract / PaddleOCR / Donut / VLM-OCR ตามประเภทเอกสาร ภาษา และโครงสร้าง
- `outputs/skill-ctc-decoder.md` — skill ที่เขียน greedy และ beam-search CTC decoder ตั้งแต่ศูนย์ รวมถึงการทำ length normalisation

## แบบฝึกหัด (Exercises)

1. **(ง่าย)** เทรน TinyCRNN บนสตริงตัวเลข 5 หลักที่สุ่มมา เป็นเวลา 500 step รายงาน CER บนชุดทดสอบที่แยกไว้
2. **(ปานกลาง)** เปลี่ยน greedy decoding เป็น beam search (beam_width=5) รายงานค่าต่างของ CER อินพุตแบบไหนที่ beam search ได้เปรียบ?
3. **(ยาก)** ใช้ PaddleOCR กับใบเสร็จ 20 ใบ ดึงรายการสินค้าออกมา แล้วคำนวณ F1 เทียบกับ ground truth ที่ติดป้ายด้วยมือสำหรับคู่ {item_name, price}

## คำสำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปพูดว่า | ความหมายจริง |
|------|----------------|----------------------|
| OCR | "ข้อความจากพิกเซล" | การแปลงบริเวณในภาพให้เป็นลำดับตัวอักษร |
| CTC | "loss ที่ไม่ต้องจัดแนว" | loss ที่เทรนโมเดล sequence โดยไม่ต้องมี label ในทุก timestep; รวมผลของทุกการจัดแนว |
| CRNN | "โมเดล OCR คลาสสิก" | Conv feature extractor + BiLSTM + CTC; baseline ปี 2015 ที่ยังใช้ใน production |
| Donut | "OCR แบบ end-to-end" | ViT encoder + text decoder; ส่ง JSON ออกมาจากภาพโดยตรง |
| Layout parsing | "หาบริเวณ" | ตรวจจับและติดป้ายบริเวณ Title/Table/Figure/Paragraph ในเอกสาร |
| Reading order | "ลำดับข้อความ" | การเรียงบริเวณที่จดจำได้ให้เป็นประโยค; ง่ายสำหรับอักษรละติน แต่ซับซ้อนสำหรับ layout ผสม |
| CER / WER | "อัตราความผิดพลาด" | ระยะ Levenshtein หารด้วยความยาวข้อความอ้างอิง ในระดับตัวอักษรหรือคำ |
| VLM-OCR | "LLM ที่อ่านได้" | โมเดล vision-language ที่เทรนหรือ prompt สำหรับงาน OCR; SOTA ปัจจุบันกับเอกสารที่ซับซ้อน |

## อ่านเพิ่มเติม (Further Reading)

- [CRNN (Shi et al., 2015)](https://arxiv.org/abs/1507.05717) — สถาปัตยกรรม CNN+RNN+CTC ดั้งเดิม
- [CTC (Graves et al., 2006)](https://www.cs.toronto.edu/~graves/icml_2006.pdf) — เปเปอร์ CTC ฉบับดั้งเดิม เต็มไปด้วยแนวคิดเชิงอัลกอริทึม
- [Donut (Kim et al., 2022)](https://arxiv.org/abs/2111.15664) — transformer สำหรับการทำความเข้าใจเอกสารแบบไม่ใช้ OCR
- [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) — stack OCR โอเพนซอร์สสำหรับ production
